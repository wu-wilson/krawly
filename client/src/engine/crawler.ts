import { createCheckQueue } from './checkQueue';
import { CRAWL_LIMITS } from './limits';
import { firstWords } from './linkWords';
import { checkPage } from './pageCheck';
import { parseLinks } from './parser';
import { crawlScope, isInScope, leavesSection } from './scope';
import { normalizeUrl } from './urlUtils';

import type { ParsedLink } from './parser';
import type { CrawlEdge, CrawlNode, ResourceType } from './types';

interface CrawlerCallbacks {
  onNodeDiscovered: (node: CrawlNode) => void;
  onNodeUpdated: (id: string, updates: Partial<CrawlNode>) => void;
  onEdgeDiscovered: (edge: CrawlEdge) => void;
  onStartPageAnswered: () => void;
  onLimitReached: (firstLeftOutUrl: string) => void;
  onComplete: () => void;
}

interface Crawler {
  start: (url: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const OUTSIDE_LEVEL = CRAWL_LIMITS.maxDepth + 1;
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
  const heldBack = new Map<string, CrawlEdge[]>();
  const nodeIdByAlias = new Map<string, string>();
  let limitReached = false;
  let scopeUrl = '';

  const resolveId = (id: string) => nodeIdByAlias.get(id) ?? id;

  const addPage = (page: CrawlNode): boolean => {
    if (visited.size >= CRAWL_LIMITS.maxUrls) {
      if (!limitReached) {
        limitReached = true;
        callbacks.onLimitReached(page.url);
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

  const holdBack = (page: CrawlNode): void => {
    if (heldBack.size >= CRAWL_LIMITS.maxUrls) return;
    const edges: CrawlEdge[] = [];
    heldBack.set(page.id, edges);
    queue.add({
      level: OUTSIDE_LEVEL,
      run: async (signal) => {
        if (!addPage(page)) return;
        edges.forEach((edge) => callbacks.onEdgeDiscovered(edge));
        await processUrl(page, signal);
      },
    });
  };

  const discoverLinks = (sourceId: string, depth: number, pageLinks: ParsedLink[]): void => {
    const links = pageLinks.filter((link) => resolveId(link.id) !== sourceId);
    callbacks.onNodeUpdated(sourceId, { outbound: [...new Set(links.map((link) => resolveId(link.id)))] });

    for (const link of links) {
      const targetId = resolveId(link.id);
      if (!visited.has(targetId) && !heldBack.has(targetId)) {
        const page = createNode(targetId, link.href, link.resourceType, depth + 1, sourceId);
        if (leavesSection(page.url, scopeUrl)) holdBack(page);
        else if (addPage(page)) enqueue(page);
      }
      const heldEdges = heldBack.get(targetId);
      if (!heldEdges && !visited.has(targetId)) continue;

      const [firstElement] = link.elements;
      const edge: CrawlEdge = {
        source: sourceId,
        target: targetId,
        sourceElement: firstElement.localName,
        words: firstWords(link.elements),
        linkCount: link.count,
      };
      if (heldEdges) heldEdges.push(edge);
      else callbacks.onEdgeDiscovered(edge);
    }
  };

  const processUrl = async (page: CrawlNode, signal: AbortSignal): Promise<void> => {
    const { url, id, depth } = page;
    callbacks.onNodeUpdated(id, { status: 'pending' });

    try {
      const { result, body } = await checkPage(proxyBaseUrl, page, scopeUrl, signal);
      const siteAnswered = !!result.httpStatus || result.redirects.length > 0;

      if (depth === 0 && siteAnswered) callbacks.onStartPageAnswered();

      if (depth === 0 && result.finalUrl) {
        scopeUrl = crawlScope({ url, ...result });
        nodeIdByAlias.set(normalizeUrl(result.finalUrl), id);
      }

      callbacks.onNodeUpdated(id, result);

      const pageUrl = result.finalUrl ?? url;
      if (body && result.status !== 'blocked' && isInScope(pageUrl, scopeUrl)) {
        parseLinks(body, pageUrl, (links) => discoverLinks(id, depth, links));
      }
    } catch (err: unknown) {
      if (signal.aborted) {
        callbacks.onNodeUpdated(id, SKIPPED);
        return;
      }
      console.error('Krawly couldn’t finish checking a page', url, err);
      callbacks.onNodeUpdated(id, { status: 'broken', httpStatus: 0, error: 'Krawly error' });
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
