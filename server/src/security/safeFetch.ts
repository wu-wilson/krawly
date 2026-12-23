import { Agent, fetch } from 'undici';

import { REQUEST_TIMEOUT_MS, MAX_BODY_SIZE_BYTES, USER_AGENT, MAX_REDIRECTS } from '../constants';
import { assertSafeUrl, BlockedUrlError, guardedLookup } from './urlGuard';

import type { Response } from 'undici';

/** One redirect followed on the way to the final response */
interface RedirectHop {
  /** URL that answered with the redirect */
  url: string;
  /** Its 3xx status code */
  status: number;
}

/** What `/fetch` and `/head` respond with */
export interface ProxyFetchResult {
  /** Final HTTP status, or 0 when no response was received */
  status: number;
  /** Final response headers */
  headers: Record<string, string>;
  /** Time across every hop, in ms, without any HEAD that a GET then repeated */
  responseTime: number;
  /** Decoded body of a 2xx HTML page, capped at MAX_BODY_SIZE_BYTES; null for everything else */
  body: string | null;
  /** URL that gave the final response, or null on failure */
  finalUrl: string | null;
  /** Redirects received, in order; when the cap is hit, the last one isn't followed */
  redirects: RedirectHop[];
  /** Why no response was received */
  error?: string;
}

/** How `proxyFetch` makes its request */
export interface ProxyFetchOptions {
  /** Check status only, without reading the body */
  headOnly: boolean;
  /** Abandons the request early, such as when the client goes away */
  signal: AbortSignal;
}

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

// Every hostname resolves through the guard at connect time, so the address checked is the address dialed. IP literals
// skip the lookup and are checked by `assertSafeUrl` instead. Connecting gets the whole request timeout rather than
// undici's own 10 seconds.
const createDispatcher = () => new Agent({ connect: { lookup: guardedLookup, timeout: REQUEST_TIMEOUT_MS } });

// An Agent keeps a pool for every origin it has reached and never drops one, so it's replaced after this many.
const MAX_POOLED_ORIGINS = 500;
let dispatcher = createDispatcher();
let pooledOrigins = new Set<string>();

/**
 * Get the Agent for a request, starting a fresh one once the current one has pooled MAX_POOLED_ORIGINS origins.
 * @param url - URL about to be requested
 * @returns The Agent to send it through
 */
const dispatcherFor = (url: URL): Agent => {
  if (!pooledOrigins.has(url.origin) && pooledOrigins.size >= MAX_POOLED_ORIGINS) {
    // Closing lets the old Agent's requests finish first; a failed close has nothing left to release.
    dispatcher.close().catch(() => {});
    dispatcher = createDispatcher();
    pooledOrigins = new Set();
  }
  pooledOrigins.add(url.origin);
  return dispatcher;
};

/**
 * Fetch a URL with the SSRF guard applied at every hop, following up to MAX_REDIRECTS manually.
 * @param target - An http(s) URL
 * @param options - Whether to skip the body, and a signal to abandon the request
 * @returns The final response, or a result with status 0 and an error when no response was received
 */
export const proxyFetch = async (target: URL, { headOnly, signal }: ProxyFetchOptions): Promise<ProxyFetchResult> => {
  let start = Date.now();
  const redirects: RedirectHop[] = [];

  // Either the caller's signal or the timeout ends the request. One timeout covers all hops, so chained redirects can't
  // extend it.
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
      // Some servers answer HEAD with an error though the page loads, so an error only counts once a GET repeats it. A
      // 429 is asking for fewer requests, so it stands.
      if (headOnly && response.status >= 400 && response.status !== 429) {
        await discardBody(response);
        // Only the GET's time counts, since adding the HEAD's would make a broken link look twice as slow as it is.
        start += Date.now() - sent;
        response = await request(current, 'GET');
      }

      const location = response.headers.get('location');
      if (REDIRECT_CODES.has(response.status) && location) {
        await discardBody(response);
        redirects.push({ url: current.toString(), status: response.status });
        // Past the last allowed hop, where the redirect points no longer matters.
        if (hop === MAX_REDIRECTS) break;
        const next = URL.parse(escapeLocation(location), current);
        if (next?.protocol !== 'http:' && next?.protocol !== 'https:') return errorResult('Invalid redirect target');
        current = next;
        continue;
      }

      // `get` joins the values of a repeated header such as Set-Cookie, which iterating would list apart.
      const headers = Object.fromEntries(Array.from(response.headers.keys(), (key) => [key, response.headers.get(key) ?? '']));

      // Only a successful HTML page's body is returned, since that's all the crawler reads for links; an error page's
      // body could only slow the reply down.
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

/**
 * Turn a thrown error into the message reported to the client, unwrapping fetch's generic "fetch failed".
 * @param err - Thrown value
 * @returns Error message
 */
const describeError = (err: unknown): string => {
  const wrapped = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  // When every address for a host fails, Node reports one AggregateError with an empty message; use the first.
  const cause = wrapped instanceof AggregateError && wrapped.errors[0] instanceof Error ? wrapped.errors[0] : wrapped;
  if (cause instanceof BlockedUrlError) return cause.message;
  // A host that doesn't exist is told apart from a lookup that failed for now, so a resolver hiccup isn't
  // reported as a missing site.
  if (cause instanceof Error && 'code' in cause && cause.code === 'ENOTFOUND') return 'Hostname could not be resolved';
  if (cause instanceof Error && 'code' in cause && cause.code === 'EAI_AGAIN') return 'Hostname lookup failed';
  if (cause instanceof Error && cause.name === 'TimeoutError') return 'Request timed out';
  // Node ends some certificate errors with a tip for whoever runs the server.
  return cause instanceof Error ? cause.message.split('; ')[0] : 'Unknown error';
};

/**
 * Release a response's connection without reading its body.
 * @param response - Response to discard
 */
const discardBody = async (response: Response): Promise<void> => {
  // Cancelling a body that already closed or errored has nothing left to release.
  await response.body?.cancel().catch(() => {});
};

/**
 * Read a body, stopping at MAX_BODY_SIZE_BYTES, and decode it.
 * @param response - Response to read
 * @returns Decoded body
 */
const readCappedBody = async (response: Response): Promise<string> => {
  const reader = response.body?.getReader();
  if (!reader) return '';

  const chunks: Uint8Array[] = [];
  let size = 0;
  // The request's abort signal stays armed, so a stalled read still hits the timeout.
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = MAX_BODY_SIZE_BYTES - size;
    if (value.byteLength >= room) {
      chunks.push(value.subarray(0, room));
      // The capped bytes are already read; a failed cancel leaves nothing to release.
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }

  const bytes = Buffer.concat(chunks);
  // Decoded in the page's own encoding, so its links resolve as in a browser.
  return decoderFor(response.headers.get('content-type'), bytes).decode(bytes);
};

/**
 * Name the encoding a byte-order mark announces, which browsers trust over any declared charset.
 * @param bytes - Start of the body
 * @returns The encoding, or undefined when the body has no byte-order mark
 */
const bomCharset = (bytes: Uint8Array): string | undefined => {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  return undefined;
};

/**
 * Pick a decoder for a body by its byte-order mark, else the charset its Content-Type or a `<meta>` declares.
 * @param contentType - The response's Content-Type header
 * @param bytes - The body
 * @returns Text decoder, for UTF-8 when the charset is missing or unknown
 */
const decoderFor = (contentType: string | null, bytes: Buffer) => {
  // Reads the whole label, which can contain dots (`ANSI_X3.4-1968`), up to the comma joining a repeated header.
  const inHeader = /charset\s*=\s*"?([^",;\s]+)/i.exec(contentType ?? '')?.[1];
  // Browsers look this far into the page, and skip a UTF-16 label, since a page in UTF-16 couldn't be read this way.
  const inPage = /<meta[^>]*charset\s*=\s*["']?(?!utf-16)([^"';\s/>]+)/i.exec(bytes.toString('latin1', 0, 1024))?.[1];
  try {
    return new TextDecoder(bomCharset(bytes) ?? inHeader ?? inPage);
  } catch {
    return new TextDecoder();
  }
};

/**
 * Escape the raw non-ASCII bytes in a Location header, as browsers do.
 * @param location - The response's Location header, one character per byte
 * @returns The destination in ASCII
 */
const escapeLocation = (location: string): string =>
  // Byte by byte, so a destination such as `/café` is requested as the server sent it, whatever its encoding.
  location.replace(/[\u0080-\u00ff]/g, (byte) => `%${byte.charCodeAt(0).toString(16).toUpperCase()}`);
