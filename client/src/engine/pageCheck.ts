import { CRAWL_LIMITS } from './limits';
import { followsLinks } from './scope';

import type { CrawlNode, NodeStatus, ProxyResponse } from './types';

type PageResult = Pick<
  CrawlNode,
  'status' | 'httpStatus' | 'responseTime' | 'headers' | 'contentType' | 'error' | 'redirects' | 'finalUrl'
>;

interface ProxyReply {
  response: ProxyResponse;
  proxyFailed: boolean;
}

interface PageCheck extends ProxyReply {
  result: PageResult;
  crawlReadsLinks: boolean;
}

const PROXY_REPLY_HEAD_START_MS = 2000;
const CLIENT_TIMEOUT_MS = CRAWL_LIMITS.requestTimeoutMs + PROXY_REPLY_HEAD_START_MS;
const PROXY_REFUSED_ADDRESS = 400;

const classifyStatus = (httpStatus: number, redirected: boolean): NodeStatus => {
  if (httpStatus >= 200 && httpStatus < 300) return redirected ? 'redirect' : 'healthy';
  if (httpStatus >= 300 && httpStatus < 400) return 'redirect';
  return 'broken';
};

const isBotCheck = ({ status, headers }: ProxyResponse): boolean =>
  headers['cf-mitigated'] === 'challenge' ||
  headers['x-amzn-waf-action'] === 'challenge' ||
  headers['x-amzn-waf-action'] === 'captcha' ||
  (headers['x-datadome'] === 'protected' && (status === 401 || status === 403));

const isProxyResponse = (data: unknown): data is ProxyResponse =>
  typeof data === 'object' &&
  data !== null &&
  'status' in data &&
  typeof data.status === 'number' &&
  'responseTime' in data &&
  typeof data.responseTime === 'number' &&
  'headers' in data &&
  typeof data.headers === 'object' &&
  data.headers !== null &&
  'redirects' in data &&
  Array.isArray(data.redirects);

const noResponse = (error: string): ProxyResponse => ({
  status: 0,
  headers: {},
  responseTime: 0,
  body: null,
  finalUrl: null,
  redirects: [],
  error,
});

const proxyFailure = (message: string): ProxyReply => ({ proxyFailed: true, response: noResponse(message) });

const fetchViaProxy = async (proxyBaseUrl: string, url: string, headOnly: boolean, signal: AbortSignal): Promise<ProxyReply> => {
  const proxyUrl = `${proxyBaseUrl}/${headOnly ? 'head' : 'fetch'}?url=${encodeURIComponent(url)}`;
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), CLIENT_TIMEOUT_MS);
  const onAbort = () => timeoutController.abort();
  signal.addEventListener('abort', onAbort);

  try {
    const response = await fetch(proxyUrl, { cache: 'no-store', signal: timeoutController.signal });
    const data: unknown = await response.json().catch((err: unknown) => {
      // Safari reports a reply that isn't JSON as a DOMException, not an instance of SyntaxError.
      if (err instanceof Error && err.name === 'SyntaxError') return null;
      throw err;
    });
    // Safari can finish reading a reply after its request is aborted.
    signal.throwIfAborted();
    if (response.ok && isProxyResponse(data)) return { response: data, proxyFailed: false };
    if (response.status === PROXY_REFUSED_ADDRESS) return { response: noResponse('Invalid address'), proxyFailed: false };
    return proxyFailure(response.status === 429 ? 'Proxy rate limit' : `Proxy error ${response.status}`);
  } catch (err: unknown) {
    signal.throwIfAborted();
    const clientTimedOut = err instanceof Error && err.name === 'AbortError';
    return proxyFailure(clientTimedOut ? 'Proxy did not respond' : 'Proxy unreachable');
  } finally {
    clearTimeout(timeoutId);
    signal.removeEventListener('abort', onAbort);
  }
};

export const checkPage = async (
  proxyBaseUrl: string,
  page: Pick<CrawlNode, 'url' | 'depth' | 'resourceType'>,
  scopeUrl: string,
  signal: AbortSignal,
): Promise<PageCheck> => {
  const crawlReadsLinks = followsLinks(page, scopeUrl);
  const { response, proxyFailed } = await fetchViaProxy(proxyBaseUrl, page.url, !crawlReadsLinks, signal);
  const redirected = response.redirects.length > 0;
  const blocked = isBotCheck(response);

  return {
    response,
    proxyFailed,
    crawlReadsLinks,
    result: {
      status: blocked ? 'blocked' : classifyStatus(response.status, redirected),
      httpStatus: response.status,
      responseTime: blocked ? null : response.responseTime,
      headers: response.headers,
      contentType: response.headers['content-type'] ?? null,
      error: response.error ?? null,
      redirects: response.redirects,
      finalUrl: redirected ? response.finalUrl : null,
    },
  };
};
