import { isBeingChecked } from '../../engine/limits';
import { describeInbound, describeStatus, displayPath, responseMs, typeLabel } from '../../engine/statusText';

import type { FirstAndOthers, StatusDescription } from '../../engine/statusText';
import type { CrawlNode, NodeStatus } from '../../engine/types';

export type SortField = 'page' | 'status' | 'type' | 'response' | 'depth' | 'links';

export interface SortState {
  field: SortField;
  dir: 'asc' | 'desc';
}

export interface ReportRow {
  node: CrawlNode;
  path: string;
  sortKey: string;
  status: StatusDescription;
  couldntCheckAgain: boolean;
  type: string;
  linkedFrom: FirstAndOthers | null;
}

const STATUS_RANK: Record<NodeStatus, number> = { broken: 0, redirect: 1, blocked: 2, skipped: 3, healthy: 4, pending: 5, queued: 6 };

const ESCAPE_OR_NUMBER = /%[\da-f]{2}|\p{Nd}+/giu;

const byPath = (a: ReportRow, b: ReportRow): number => a.sortKey.localeCompare(b.sortKey) || a.path.localeCompare(b.path);

const COMPARE: Record<SortField, (a: ReportRow, b: ReportRow) => number> = {
  page: byPath,
  status: (a, b) => STATUS_RANK[a.node.status] - STATUS_RANK[b.node.status] || a.node.depth - b.node.depth || byPath(a, b),
  type: (a, b) => a.type.localeCompare(b.type) || byPath(a, b),
  response: (a, b) => (responseMs(a.node) ?? 0) - (responseMs(b.node) ?? 0) || byPath(a, b),
  depth: (a, b) => a.node.depth - b.node.depth || byPath(a, b),
  links: (a, b) => a.node.outbound.length - b.node.outbound.length || byPath(a, b),
};

export const buildReportRows = (filtered: CrawlNode[], allNodes: Map<string, CrawlNode>, scopeHost: string, sort: SortState): ReportRow[] => {
  const rows = filtered.map((node) => {
    const path = displayPath(node.url, scopeHost);
    return {
      node,
      path,
      sortKey: path.replace(ESCAPE_OR_NUMBER, (match) => (match.startsWith('%') ? match : match.padStart(99, '0'))),
      status: describeStatus(node),
      couldntCheckAgain: !!node.keptEarlierResult && !isBeingChecked(node),
      type: typeLabel(node.resourceType),
      linkedFrom: node.status === 'broken' ? describeInbound(node, allNodes, scopeHost) : null,
    };
  });
  const compare = COMPARE[sort.field];
  const untimed = (row: ReportRow) => Number(sort.field === 'response' && responseMs(row.node) === null);
  return rows.sort((a, b) => untimed(a) - untimed(b) || (sort.dir === 'asc' ? compare(a, b) : compare(b, a)));
};
