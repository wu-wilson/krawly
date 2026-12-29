import { CRAWL_LIMITS } from './limits';
import { isSameHost } from './urlUtils';

import type { CrawlNode } from './types';

export const crawlScope = ({ url, finalUrl }: Pick<CrawlNode, 'url' | 'finalUrl'>): string => finalUrl ?? url;

export const isInScope = (url: string, scopeUrl: string): boolean => isSameHost(url, scopeUrl);

export const followsLinks = ({ url, resourceType, depth }: Pick<CrawlNode, 'url' | 'resourceType' | 'depth'>, scopeUrl: string): boolean =>
  resourceType === 'page' && depth < CRAWL_LIMITS.maxDepth && isInScope(url, scopeUrl);
