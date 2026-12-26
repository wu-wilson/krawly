import { Agent, fetch } from 'undici';

import { REQUEST_TIMEOUT_MS, MAX_BODY_SIZE_BYTES, USER_AGENT, MAX_REDIRECTS } from '../constants';
import { assertSafeUrl, BlockedUrlError, guardedLookup } from './urlGuard';

import type { Response } from 'undici';

interface RedirectHop {
  url: string;
  status: number;
}

export interface ProxyFetchResult {
  status: number;
  headers: Record<string, string>;
  responseTime: number;
  body: string | null;
  finalUrl: string | null;
  redirects: RedirectHop[];
  error?: string;
}

export interface ProxyFetchOptions {
  headOnly: boolean;
  signal: AbortSignal;
}

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

const createDispatcher = () => new Agent({ connect: { lookup: guardedLookup, timeout: REQUEST_TIMEOUT_MS } });

// An Agent keeps a pool for every origin it has reached and never drops one, so it's replaced after this many.
const MAX_POOLED_ORIGINS = 500;
let dispatcher = createDispatcher();
let pooledOrigins = new Set<string>();

const dispatcherFor = (url: URL): Agent => {
  if (!pooledOrigins.has(url.origin) && pooledOrigins.size >= MAX_POOLED_ORIGINS) {
    dispatcher.close().catch(() => {});
    dispatcher = createDispatcher();
    pooledOrigins = new Set();
  }
  pooledOrigins.add(url.origin);
  return dispatcher;
};

export const proxyFetch = async (target: URL, { headOnly, signal }: ProxyFetchOptions): Promise<ProxyFetchResult> => {
  let start = Date.now();
  const redirects: RedirectHop[] = [];

  const giveUp = AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);

  const request = (url: URL, method: 'GET' | 'HEAD'): Promise<Response> =>
    fetch(url, {
      method,
      headers: { 'User-Agent': USER_AGENT },
      signal: giveUp,
      redirect: 'manual',
      dispatcher: dispatcherFor(url),
    });

  const errorResult = (message: string): ProxyFetchResult => ({
    status: 0,
    headers: {},
    responseTime: Date.now() - start,
    body: null,
    finalUrl: null,
    redirects,
    error: message,
  });

  try {
    let current = target;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      assertSafeUrl(current);
      const sent = Date.now();
      let response = await request(current, headOnly ? 'HEAD' : 'GET');
      if (headOnly && response.status >= 400 && response.status !== 429) {
        await discardBody(response);
        start += Date.now() - sent;
        response = await request(current, 'GET');
      }

      const location = response.headers.get('location');
      if (REDIRECT_CODES.has(response.status) && location) {
        await discardBody(response);
        redirects.push({ url: current.toString(), status: response.status });
        if (hop === MAX_REDIRECTS) break;
        const next = URL.parse(escapeLocation(location), current);
        if (next?.protocol !== 'http:' && next?.protocol !== 'https:') return errorResult('Invalid redirect target');
        current = next;
        continue;
      }

      // `get` joins the values of a repeated header such as Set-Cookie, which iterating would list apart.
      const headers = Object.fromEntries(Array.from(response.headers.keys(), (key) => [key, response.headers.get(key) ?? '']));

      const html = (headers['content-type'] ?? '').toLowerCase().includes('text/html');
      let body: string | null = null;
      if (headOnly || !response.ok || !html) await discardBody(response);
      else body = await readCappedBody(response);

      return {
        status: response.status,
        headers,
        responseTime: Date.now() - start,
        body,
        finalUrl: current.toString(),
        redirects,
      };
    }

    return errorResult('Too many redirects');
  } catch (err: unknown) {
    return errorResult(describeError(err));
  }
};

const describeError = (err: unknown): string => {
  const wrapped = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  const cause = wrapped instanceof AggregateError && wrapped.errors[0] instanceof Error ? wrapped.errors[0] : wrapped;
  if (cause instanceof BlockedUrlError) return cause.message;
  if (cause instanceof Error && 'code' in cause && cause.code === 'ENOTFOUND') return 'Hostname could not be resolved';
  if (cause instanceof Error && 'code' in cause && cause.code === 'EAI_AGAIN') return 'Hostname lookup failed';
  if (cause instanceof Error && cause.name === 'TimeoutError') return 'Request timed out';
  // Node ends some certificate errors with a tip for whoever runs the server.
  return cause instanceof Error ? cause.message.split('; ')[0] : 'Unknown error';
};

const discardBody = async (response: Response): Promise<void> => {
  await response.body?.cancel().catch(() => {});
};

const readCappedBody = async (response: Response): Promise<string> => {
  const reader = response.body?.getReader();
  if (!reader) return '';

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = MAX_BODY_SIZE_BYTES - size;
    if (value.byteLength >= room) {
      chunks.push(value.subarray(0, room));
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }

  const bytes = Buffer.concat(chunks);
  return decoderFor(response.headers.get('content-type'), bytes).decode(bytes);
};

const bomCharset = (bytes: Uint8Array): string | undefined => {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  return undefined;
};

const decoderFor = (contentType: string | null, bytes: Buffer) => {
  const inHeader = /charset\s*=\s*"?([^",;\s]+)/i.exec(contentType ?? '')?.[1];
  // Browsers look for a <meta> charset in the first 1024 bytes only, and never take UTF-16 from one:
  // https://html.spec.whatwg.org/multipage/parsing.html#prescan-a-byte-stream-to-determine-its-encoding
  const inPage = /<meta[^>]*charset\s*=\s*["']?(?!utf-16)([^"';\s/>]+)/i.exec(bytes.toString('latin1', 0, 1024))?.[1];
  try {
    return new TextDecoder(bomCharset(bytes) ?? inHeader ?? inPage);
  } catch {
    return new TextDecoder();
  }
};

const escapeLocation = (location: string): string =>
  location.replace(/[\u0080-\u00ff]/g, (byte) => `%${byte.charCodeAt(0).toString(16).toUpperCase()}`);
