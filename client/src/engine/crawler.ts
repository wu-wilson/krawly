import { CRAWL_LIMITS, followsLinks, isHtml } from './limits';
import { parseLinks } from './parser';
import { isSameHost, normalizeUrl } from './urlUtils';

import type { CrawlEdge, CrawlNode, CrawlStatus, NodeStatus, ProxyResponse, ResourceType } from './types';

interface CrawlerCallbacks {
  onNodeDiscovered: (node: CrawlNode) => void;
  onNodeUpdated: (id: string, updates: Partial<CrawlNode>) => void;
  onEdgeDiscovered: (edge: CrawlEdge) => void;
  onStartPageAnswered: () => void;
  onLimitReached: () => void;
  onComplete: () => void;
}

interface Crawler {
  start: (url: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

interface QueueItem {
  url: string;
  id: string;
  depth: number;
  resourceType: ResourceType;
}

const SKIPPED: Partial<CrawlNode> = { status: 'skipped' };

const PROXY_REPLY_HEAD_START_MS = 2000;
const CLIENT_TIMEOUT_MS = CRAWL_LIMITS.requestTimeoutMs + PROXY_REPLY_HEAD_START_MS;

const classifyStatus = (httpStatus: number, redirected: boolean): NodeStatus => {
  if (httpStatus >= 200 && httpStatus < 300) return redirected ? 'redirect' : 'healthy';
  if (httpStatus >= 300 && httpStatus < 400) return 'redirect';
  return 'broken';
};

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

const createNode = (id: string, url: string, resourceType: ResourceType, depth: number, parentId: string | null): CrawlNode => ({
  id,
  url,
  status: 'queued',
  httpStatus: null,
  responseTime: null,
  contentType: null,
  resourceType,
  depth,
  inbound: [],
  outbound: [],
  redirects: [],
  finalUrl: null,
  error: null,
  headers: null,
  parentId,
});

export const createCrawler = (proxyBaseUrl: string, callbacks: CrawlerCallbacks): Crawler => {
  let status: CrawlStatus = 'idle';
  const visited = new Set<string>();
  const nodeIdByAlias = new Map<string, string>();
  const queue: QueueItem[] = [];
  const abortController = new AbortController();
  let limitReached = false;
  let wakeQueue: (() => void) | null = null;
  let scopeUrl = '';

  const isStopped = () => status === 'complete';
  const resolveId = (id: string) => nodeIdByAlias.get(id) ?? id;

  const failure = (message: string): ProxyResponse => ({
    status: 0,
    headers: {},
    responseTime: 0,
    body: null,
    finalUrl: null,
    redirects: [],
    error: message,
  });

  const fetchViaProxy = async (url: string, headOnly: boolean): Promise<ProxyResponse> => {
    const proxyUrl = `${proxyBaseUrl}/${headOnly ? 'head' : 'fetch'}?url=${encodeURIComponent(url)}`;
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), CLIENT_TIMEOUT_MS);
    const onCrawlAbort = () => timeoutController.abort();
    abortController.signal.addEventListener('abort', onCrawlAbort);

    try {
      const response = await fetch(proxyUrl, { signal: timeoutController.signal });
      const data: unknown = await response.json().catch((err: unknown) => {
        // Safari reports a reply that isn't JSON as a DOMException, not an instance of SyntaxError.
        if (err instanceof Error && err.name === 'SyntaxError') return null;
        throw err;
      });
      // Safari can finish reading a reply after its request is aborted.
      abortController.signal.throwIfAborted();
      if (response.ok && isProxyResponse(data)) return data;
      return failure(response.status === 429 ? 'Proxy rate limit' : `Proxy error ${response.status}`);
    } catch (err: unknown) {
      abortController.signal.throwIfAborted();
      const clientTimedOut = err instanceof Error && err.name === 'AbortError';
      return failure(clientTimedOut ? 'Proxy did not respond' : 'Proxy unreachable');
    } finally {
      clearTimeout(timeoutId);
      abortController.signal.removeEventListener('abort', onCrawlAbort);
    }
  };

  const discoverLinks = (sourceId: string, depth: number, html: string, pageUrl: string): void => {
    const links = parseLinks(html, pageUrl).filter((link) => resolveId(link.id) !== sourceId);
    callbacks.onNodeUpdated(sourceId, { outbound: [...new Set(links.map((link) => resolveId(link.id)))] });

    for (const link of links) {
      const targetId = resolveId(link.id);
      if (!visited.has(targetId)) {
        if (visited.size >= CRAWL_LIMITS.maxUrls) {
          if (!limitReached) {
            limitReached = true;
            callbacks.onLimitReached();
          }
          continue;
        }
        visited.add(targetId);
        callbacks.onNodeDiscovered(createNode(targetId, link.href, link.resourceType, depth + 1, sourceId));
        queue.push({ url: link.href, id: targetId, depth: depth + 1, resourceType: link.resourceType });
      }
      callbacks.onEdgeDiscovered({ source: sourceId, target: targetId, sourceElement: link.element });
    }
  };

  const processUrl = async ({ url, id, depth, resourceType }: QueueItem): Promise<void> => {
    const fetchBody = followsLinks(resourceType, depth, isSameHost(url, scopeUrl));
    callbacks.onNodeUpdated(id, { status: 'pending' });

    try {
      const response = await fetchViaProxy(url, !fetchBody);
      const redirected = response.redirects.length > 0;
      const finalPageAnswered = response.status > 0;
      const siteAnswered = finalPageAnswered || redirected;

      if (depth === 0 && siteAnswered) callbacks.onStartPageAnswered();

      if (depth === 0 && redirected && response.finalUrl) {
        scopeUrl = response.finalUrl;
        const finalId = normalizeUrl(response.finalUrl);
        nodeIdByAlias.set(finalId, id);
      }

      callbacks.onNodeUpdated(id, {
        status: classifyStatus(response.status, redirected),
        httpStatus: response.status,
        responseTime: response.responseTime,
        headers: response.headers,
        contentType: response.headers['content-type'] ?? null,
        error: response.error ?? null,
        redirects: response.redirects,
        finalUrl: redirected ? response.finalUrl : null,
      });

      const pageUrl = response.finalUrl ?? url;
      const succeeded = response.status >= 200 && response.status < 300;
      const html = isHtml(response.headers['content-type']);
      if (fetchBody && succeeded && html && response.body && isSameHost(pageUrl, scopeUrl)) {
        discoverLinks(id, depth, response.body, pageUrl);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        callbacks.onNodeUpdated(id, SKIPPED);
        return;
      }
      callbacks.onNodeUpdated(id, {
        status: 'broken',
        httpStatus: 0,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  };

  const processQueue = async (): Promise<void> => {
    const inFlightDepths = new Map<Promise<void>, number>();

    while (!isStopped() && (queue.length > 0 || inFlightDepths.size > 0)) {
      while (status === 'crawling' && inFlightDepths.size < CRAWL_LIMITS.maxConcurrent) {
        const next = queue[0];
        if (!next) break;
        const shallowerPageInFlight = [...inFlightDepths.values()].some((depth) => depth < next.depth);
        if (shallowerPageInFlight) break;
        queue.shift();
        const task: Promise<void> = processUrl(next).finally(() => inFlightDepths.delete(task));
        inFlightDepths.set(task, next.depth);
      }

      const wake = new Promise<void>((resolve) => {
        wakeQueue = resolve;
      });
      await Promise.race([...inFlightDepths.keys(), wake]);
      wakeQueue = null;
    }

    for (const item of queue) callbacks.onNodeUpdated(item.id, SKIPPED);
    queue.length = 0;

    if (!isStopped()) {
      status = 'complete';
      callbacks.onComplete();
    }
  };

  return {
    start(url: string) {
      if (status !== 'idle') return;
      status = 'crawling';
      const id = normalizeUrl(url);
      scopeUrl = url;
      visited.add(id);
      callbacks.onNodeDiscovered(createNode(id, url, 'page', 0, null));
      queue.push({ url, id, depth: 0, resourceType: 'page' });
      void processQueue();
    },

    pause() {
      if (status === 'crawling') status = 'paused';
    },

    resume() {
      if (status !== 'paused') return;
      status = 'crawling';
      wakeQueue?.();
    },

    stop() {
      status = 'complete';
      abortController.abort();
      wakeQueue?.();
    },
  };
};
