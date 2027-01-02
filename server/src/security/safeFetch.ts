import { Agent, errors, fetch } from 'undici';

import { REQUEST_TIMEOUT_MS, MAX_BODY_SIZE_BYTES, USER_AGENT, MAX_REDIRECTS } from '../constants';
import { assertIpLiteralIsPublic, assertNoCredentials, lookupPublicAddressesOnly, lookupSignal, SiteError } from './urlGuard';

import type { Dispatcher, Response } from 'undici';

interface RedirectHop {
  url: string;
  status: number;
}

interface ProxyFetchResult {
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
const META_PRESCAN_BYTES = 1024;
const CHUNKS_PER_BLOCK = 1024;
const MAX_RESPONSE_HEADERS_BYTES = 64 * 1024;
const MAX_BODY_JSON_BYTES = 2 * MAX_BODY_SIZE_BYTES;
const MAX_JSON_BYTES_PER_CHARACTER = 6;
const MAX_IDLE_CONNECTION_MS = 4000;
const TRY_NEXT_ADDRESS_AFTER_MS = 2000;
const NO_DATA = Buffer.alloc(0);
const UNUSABLE_REPLY_ERRORS = [errors.SocketError, errors.HTTPParserError, errors.ResponseContentLengthMismatchError];
const JAVASCRIPT_ERRORS = [TypeError, ReferenceError, RangeError, SyntaxError];
const META_CHARSETS = /<meta[^>]*charset\s*=\s*["']?([^"';\s/>]+)/gi;

const isCompressedMoreThanOnce = (contentEncoding: string | string[] | undefined): boolean =>
  [contentEncoding].flat().join().includes(',');

const dropBodiesCompressedMoreThanOnce: Dispatcher.DispatcherComposeInterceptor = (dispatch) => (options, handler) => {
  let dropBody = false;
  return dispatch(options, {
    onRequestStart: (controller, context) => handler.onRequestStart?.(controller, context),
    onRequestUpgrade: (controller, status, headers, socket) => handler.onRequestUpgrade?.(controller, status, headers, socket),
    onBodySent: (chunk) => handler.onBodySent?.(chunk),
    onRequestSent: () => handler.onRequestSent?.(),
    onResponseStarted: () => handler.onResponseStarted?.(),
    onResponseStart: (controller, status, headers, statusText) => {
      dropBody = isCompressedMoreThanOnce(headers['content-encoding']);
      handler.onResponseStart?.(controller, status, headers, statusText);
    },
    onResponseData: (controller, chunk) => handler.onResponseData?.(controller, dropBody ? NO_DATA : chunk),
    onResponseEnd: (controller, trailers) => handler.onResponseEnd?.(controller, trailers),
    onResponseError: (controller, error) => handler.onResponseError?.(controller, error),
  });
};

const joinChunksReadTogether: Dispatcher.DispatcherComposeInterceptor = (dispatch) => (options, handler) => {
  let chunks: Buffer[] = [];
  const passOnJoined = (controller: Dispatcher.DispatchController) => {
    if (chunks.length === 0) return;
    const joined = Buffer.concat(chunks);
    chunks = [];
    handler.onResponseData?.(controller, joined);
  };
  return dispatch(options, {
    onRequestStart: (controller, context) => handler.onRequestStart?.(controller, context),
    onResponseStarted: () => handler.onResponseStarted?.(),
    onResponseStart: (controller, status, headers, statusText) => handler.onResponseStart?.(controller, status, headers, statusText),
    onResponseData: (controller, chunk) => {
      if (chunks.push(chunk) > 1) return;
      Promise.resolve(controller).then(passOnJoined).catch((err: Error) => controller.abort(err));
    },
    onResponseEnd: (controller, trailers) => {
      passOnJoined(controller);
      handler.onResponseEnd?.(controller, trailers);
    },
    onResponseError: (controller, error) => {
      chunks = [];
      handler.onResponseError?.(controller, error);
    },
  });
};

const dispatcher = new Agent({
  allowH2: false,
  maxHeaderSize: MAX_RESPONSE_HEADERS_BYTES,
  keepAliveMaxTimeout: MAX_IDLE_CONNECTION_MS,
  connect: {
    lookup: lookupPublicAddressesOnly,
    timeout: REQUEST_TIMEOUT_MS,
    autoSelectFamilyAttemptTimeout: TRY_NEXT_ADDRESS_AFTER_MS,
  },
}).compose(dropBodiesCompressedMoreThanOnce, joinChunksReadTogether);

export const proxyFetch = async (target: URL, { headOnly, signal }: ProxyFetchOptions): Promise<ProxyFetchResult> => {
  const startedAt = Date.now();
  let repeatedHeadMs = 0;
  const elapsed = () => Date.now() - startedAt - repeatedHeadMs;
  const redirects: RedirectHop[] = [];

  const deadlineForAllHops = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const clientGoneOrDeadline = AbortSignal.any([signal, deadlineForAllHops]);

  const request = (url: URL, method: 'GET' | 'HEAD'): Promise<Response> =>
    lookupSignal.run(clientGoneOrDeadline, () =>
      fetch(url, {
        method,
        headers: { 'User-Agent': USER_AGENT },
        signal: clientGoneOrDeadline,
        redirect: 'manual',
        dispatcher,
      }).catch(throwSiteError),
    );

  const requestHead = async (url: URL): Promise<Response> => {
    const sent = Date.now();
    try {
      const response = await request(url, 'HEAD');
      if (response.status < 400 || response.status === 429) return response;
      await discardBody(response);
    } catch (err: unknown) {
      if (!(err instanceof SiteError) || !mayBeDownToHead(err.cause)) throw err;
    }
    repeatedHeadMs += Date.now() - sent;
    return request(url, 'GET');
  };

  const errorResult = (message: string): ProxyFetchResult => ({
    status: 0,
    headers: {},
    responseTime: elapsed(),
    body: null,
    finalUrl: null,
    redirects,
    error: message,
  });

  try {
    let current = target;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      assertNoCredentials(current);
      assertIpLiteralIsPublic(current);
      const response = await (headOnly ? requestHead(current) : request(current, 'GET'));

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
      if (headOnly || !response.ok || !html || isCompressedMoreThanOnce(headers['content-encoding'])) await discardBody(response);
      else body = await readCappedBody(response);

      return {
        status: response.status,
        headers,
        responseTime: elapsed(),
        body,
        finalUrl: current.toString(),
        redirects,
      };
    }

    return errorResult('Too many redirects');
  } catch (err: unknown) {
    if (err instanceof SiteError) return errorResult(err.message);
    throw err;
  }
};

const unwrapFetchFailed = (err: unknown): unknown => (err instanceof Error && err.cause instanceof Error ? err.cause : err);

const firstAddressError = (err: unknown): unknown =>
  err instanceof AggregateError && err.errors[0] instanceof Error ? err.errors[0] : err;

const isProxyBug = (err: unknown): boolean =>
  err instanceof Error && !('code' in err) && JAVASCRIPT_ERRORS.some((kind) => err instanceof kind);

const throwSiteError = (err: unknown): never => {
  const cause = firstAddressError(unwrapFetchFailed(err));
  if (isProxyBug(cause)) throw err;
  throw new SiteError(describeError(cause), { cause });
};

const isResetAfterConnecting = (cause: unknown): boolean =>
  cause instanceof Error &&
  'code' in cause &&
  (cause.code === 'ECONNRESET' || cause.code === 'EPIPE') &&
  'syscall' in cause &&
  cause.syscall !== 'connect';

const mayBeDownToHead = (cause: unknown): boolean =>
  UNUSABLE_REPLY_ERRORS.some((kind) => cause instanceof kind) || isResetAfterConnecting(cause);

const describeError = (cause: unknown): string => {
  if (cause instanceof errors.ConnectTimeoutError && !(cause.cause instanceof AggregateError)) return 'Request timed out';
  if (cause instanceof Error && cause.name === 'TimeoutError') return 'Request timed out';
  if (cause instanceof Error && 'code' in cause && cause.code === 'ETIMEOUT') return 'Request timed out';
  if (cause instanceof Error && 'syscall' in cause && String(cause.syscall).startsWith('query')) return 'Hostname lookup failed';
  // Node ends some certificate errors with a tip for whoever runs the server.
  return cause instanceof Error ? cause.message.split('; ')[0] : 'Unknown error';
};

const discardBody = async (response: Response): Promise<void> => {
  await response.body?.cancel().catch(() => {});
};

const readCappedBody = async (response: Response): Promise<string> => {
  const reader = response.body?.getReader();
  if (!reader) return '';

  const blocks: Uint8Array[] = [];
  let chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read().catch(throwSiteError);
    if (done) break;
    const room = MAX_BODY_SIZE_BYTES - size;
    if (value.byteLength >= room) {
      chunks.push(value.subarray(0, room));
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
    size += value.byteLength;
    if (chunks.length === CHUNKS_PER_BLOCK) {
      blocks.push(Buffer.concat(chunks));
      chunks = [];
    }
  }

  const bytes = Buffer.concat([...blocks, ...chunks]);
  return capJsonSize(decoderFor(response.headers.get('content-type'), bytes).decode(bytes));
};

const capJsonSize = (text: string): string => {
  if (Buffer.byteLength(JSON.stringify(text)) <= MAX_BODY_JSON_BYTES) return text;
  return text.slice(0, MAX_BODY_JSON_BYTES / MAX_JSON_BYTES_PER_CHARACTER);
};

const bomCharset = (bytes: Uint8Array): string | undefined => {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  return undefined;
};

const knownCharset = (name: string): string | undefined => {
  try {
    return new TextDecoder(name).encoding;
  } catch {
    return undefined;
  }
};

const decoderFor = (contentType: string | null, bytes: Buffer) => {
  const inHeader = /charset\s*=\s*"?([^",;\s]+)/i.exec(contentType ?? '')?.[1] ?? '';
  const metas = bytes.toString('latin1', 0, META_PRESCAN_BYTES).matchAll(META_CHARSETS);
  const inPage = Array.from(metas, (meta) => knownCharset(meta[1])).find(Boolean);
  return new TextDecoder(bomCharset(bytes) ?? knownCharset(inHeader) ?? inPage?.replace(/^utf-16.*/, 'utf-8'));
};

const escapeLocation = (location: string): string =>
  location.replace(/[\u0080-\u00ff]/g, (byte) => `%${byte.charCodeAt(0).toString(16).toUpperCase()}`);
