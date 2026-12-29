import { createCheckQueue } from './checkQueue';
import { CRAWL_LIMITS, isHtml } from './limits';
import { firstWords } from './linkWords';
import { checkPage } from './pageCheck';
import { parseLinks } from './parser';
import { crawlScope, isInScope } from './scope';
import { normalizeUrl } from './urlUtils';

import type { ParsedLink } from './parser';
import type { CrawlEdge, CrawlNode, ResourceType } from './types';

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

const SKIPPED: Partial<CrawlNode> = { status: 'skipped' };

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
  const queue = createCheckQueue(callbacks.onComplete);
  const visited = new Set<string>();
  const nodeIdByAlias = new Map<string, string>();
  let limitReached = false;
  let scopeUrl = '';

  const resolveId = (id: string) => nodeIdByAlias.get(id) ?? id;

  const addPage = (page: CrawlNode): boolean => {
    if (visited.size >= CRAWL_LIMITS.maxUrls) {
      if (!limitReached) {
        limitReached = true;
        callbacks.onLimitReached();
      }
      return false;
    }
    visited.add(page.id);
    callbacks.onNodeDiscovered(page);
    return true;
  };

  const enqueue = (page: CrawlNode): void =>
    queue.add({
      level: page.depth,
      run: (signal) => processUrl(page, signal),
      onDropped: () => callbacks.onNodeUpdated(page.id, SKIPPED),
    });

  const discoverLinks = (sourceId: string, depth: number, pageLinks: ParsedLink[]): void => {
    const links = pageLinks.filter((link) => resolveId(link.id) !== sourceId);
    callbacks.onNodeUpdated(sourceId, { outbound: [...new Set(links.map((link) => resolveId(link.id)))] });

    for (const link of links) {
      const targetId = resolveId(link.id);
      if (!visited.has(targetId)) {
        const page = createNode(targetId, link.href, link.resourceType, depth + 1, sourceId);
        if (!addPage(page)) continue;
        enqueue(page);
      }
      const [firstElement] = link.elements;
      callbacks.onEdgeDiscovered({
        source: sourceId,
        target: targetId,
        sourceElement: firstElement.localName,
        words: firstWords(link.elements),
        linkCount: link.count,
      });
    }
  };

  const processUrl = async (page: CrawlNode, signal: AbortSignal): Promise<void> => {
    const { url, id, depth } = page;
    callbacks.onNodeUpdated(id, { status: 'pending' });

    try {
      const { response, result, crawlReadsLinks } = await checkPage(proxyBaseUrl, page, scopeUrl, signal);
      const redirected = response.redirects.length > 0;
      const finalPageAnswered = response.status > 0;
      const siteAnswered = finalPageAnswered || redirected;

      if (depth === 0 && siteAnswered) callbacks.onStartPageAnswered();

      if (depth === 0 && redirected && response.finalUrl) {
        scopeUrl = crawlScope({ url, ...result });
        const finalId = normalizeUrl(response.finalUrl);
        nodeIdByAlias.set(finalId, id);
      }

      callbacks.onNodeUpdated(id, result);

      const pageUrl = response.finalUrl ?? url;
      const succeeded = response.status >= 200 && response.status < 300 && result.status !== 'blocked';
      if (crawlReadsLinks && succeeded && isHtml(result.contentType) && response.body && isInScope(pageUrl, scopeUrl)) {
        parseLinks(response.body, pageUrl, (links) => discoverLinks(id, depth, links));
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

  return {
    start(url: string) {
      const startPage = createNode(normalizeUrl(url), url, 'page', 0, null);
      scopeUrl = crawlScope(startPage);
      addPage(startPage);
      enqueue(startPage);
      queue.start();
    },
    pause: queue.pause,
    resume: queue.resume,
    stop: queue.stop,
  };
};
