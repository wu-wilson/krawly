import { isFixed, isSlow } from '../engine/limits';
import { readableUrl } from '../engine/urlUtils';

import type { CrawlEdge, CrawlNode, RecheckProgress, ResourceType } from '../engine/types';

export const STATUS_FILTERS = ['all', 'broken', 'redirects', 'slow'] as const;

export const TYPE_FILTERS = ['all', 'pages', 'scripts', 'styles', 'images', 'other'] as const;

export interface FilterState {
  statusFilter: (typeof STATUS_FILTERS)[number];
  typeFilter: (typeof TYPE_FILTERS)[number];
  search: string;
}

export interface CrawlStats {
  total: number;
  broken: number;
  redirects: number;
  slow: number;
}

export const DEFAULT_FILTER: FilterState = { statusFilter: 'all', typeFilter: 'all', search: '' };

export const EMPTY_STATS: CrawlStats = { total: 0, broken: 0, redirects: 0, slow: 0 };

const TYPE_MATCH: Record<Exclude<FilterState['typeFilter'], 'all'>, (type: ResourceType) => boolean> = {
  pages: (type) => type === 'page',
  scripts: (type) => type === 'script',
  styles: (type) => type === 'stylesheet',
  images: (type) => type === 'image',
  other: (type) => type === 'media' || type === 'font' || type === 'other',
};

const matchesFilter = (node: CrawlNode, filter: FilterState): boolean => {
  if (filter.statusFilter === 'broken' && node.status !== 'broken') return false;
  if (filter.statusFilter === 'redirects' && node.status !== 'redirect') return false;
  if (filter.statusFilter === 'slow' && !isSlow(node)) return false;
  if (filter.typeFilter !== 'all' && !TYPE_MATCH[filter.typeFilter](node.resourceType)) return false;
  const query = filter.search.trim().toLowerCase();
  return [node.url, readableUrl(node.url)].some((url) => url.toLowerCase().includes(query));
};

export const isFilterActive = (filter: FilterState): boolean =>
  filter.statusFilter !== 'all' || filter.typeFilter !== 'all' || filter.search.trim() !== '';

export const filterNodes = (nodes: Map<string, CrawlNode>, filter: FilterState): CrawlNode[] => {
  const all = Array.from(nodes.values());
  return isFilterActive(filter) ? all.filter((node) => matchesFilter(node, filter)) : all;
};

export const filterBroken = (nodes: Map<string, CrawlNode>): CrawlNode[] =>
  filterNodes(nodes, { ...DEFAULT_FILTER, statusFilter: 'broken' });

export const filterEdges = (edges: Map<string, CrawlEdge>, ids: Set<string>): CrawlEdge[] =>
  Array.from(edges.values()).filter((edge) => ids.has(edge.source) && ids.has(edge.target));

export const computeStats = (nodes: Map<string, CrawlNode>): CrawlStats => {
  const stats = { ...EMPTY_STATS, total: nodes.size };
  for (const node of nodes.values()) {
    if (node.status === 'broken') stats.broken++;
    else if (node.status === 'redirect') stats.redirects++;
    if (isSlow(node)) stats.slow++;
  }
  return stats;
};

export const recheckProgress = (nodes: Map<string, CrawlNode>, ids: string[]): RecheckProgress => {
  const progress = { pages: ids.length, answered: 0, fixed: 0, couldntCheck: 0 };
  for (const id of ids) {
    const node = nodes.get(id);
    if (node?.recheck === 'proxyFailed' || node?.status === 'blocked') progress.couldntCheck++;
    else if (node?.recheck === 'answered') progress.answered++;
    if (node && isFixed(node)) progress.fixed++;
  }
  return progress;
};
