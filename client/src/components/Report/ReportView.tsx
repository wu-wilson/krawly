import React, { useMemo, useState } from 'react';

import { NoMatches } from '../App/NoMatches';
import { ReportList } from './ReportList';
import { ReportTable } from './ReportTable';

import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { WIDE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useCrawlStore } from '../../store/crawlStore';
import { filterNodes } from '../../store/filters';

import { buildReportRows } from './reportRows';

import type { SortField, SortState } from './reportRows';

interface ReportViewProps {
  active: boolean;
  onShowInGraph: (id: string, e: React.MouseEvent) => void;
}

export const ReportView: React.FC<ReportViewProps> = ({ active, onShowInGraph }) => {
  const filter = useCrawlStore((s) => s.filter);
  const selectedId = useCrawlStore((s) => s.selectedNodeId);
  const { scopeHost } = useCrawlHosts();
  const wide = useMediaQuery(WIDE_QUERY);
  const [sort, setSort] = useState<SortState>({ field: 'status', dir: 'asc' });
  const liveNodes = useCrawlStore((s) => (active ? s.nodes : null));
  const [shownNodes, setShownNodes] = useState(() => useCrawlStore.getState().nodes);
  if (liveNodes && liveNodes !== shownNodes) setShownNodes(liveNodes);

  const rows = useMemo(
    () => buildReportRows(filterNodes(shownNodes, filter), shownNodes, scopeHost, sort),
    [shownNodes, filter, scopeHost, sort],
  );

  const handleSort = (field: SortField) => {
    setSort((prev) => (prev.field === field ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' }));
  };

  if (shownNodes.size > 0 && rows.length === 0) return <NoMatches />;

  return wide ? (
    <ReportTable rows={rows} sort={sort} onSort={handleSort} onOpen={onShowInGraph} selectedId={selectedId} />
  ) : (
    <ReportList rows={rows} onOpen={onShowInGraph} selectedId={selectedId} />
  );
};
