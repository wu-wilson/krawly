import type { CrawlNode, ResourceType } from './types';

export const CRAWL_LIMITS = {
  maxConcurrent: 6,
  maxDepth: 3,
  maxUrls: 200,
  requestTimeoutMs: 10000,
  maxRedirects: 5,
} as const;

export const isBeingChecked = (node: CrawlNode): boolean => node.status === 'pending' || node.recheck === 'checking';

export const isFixed = (node: CrawlNode): boolean =>
  node.recheck === 'answered' && (node.status === 'healthy' || node.status === 'redirect');

export const SLOW_RESPONSE_MS = 1000;

export const isSlow = (node: CrawlNode): boolean =>
  !!node.httpStatus && node.responseTime !== null && node.responseTime >= SLOW_RESPONSE_MS;

export const isHtml = (contentType: string | null | undefined): boolean => !!contentType?.toLowerCase().includes('text/html');

export const followsLinks = (resourceType: ResourceType, depth: number, sameHost: boolean): boolean =>
  resourceType === 'page' && sameHost && depth < CRAWL_LIMITS.maxDepth;
