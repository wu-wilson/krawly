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
  onShowInGraph: (id: string) => void;
}

export const ReportView: React.FC<ReportViewProps> = ({ active, onShowInGraph }) => {
  const filter = useCrawlStore((s) => s.filter);
  const selectedId = useCrawlStore((s) => s.selectedNodeId);
  const { scopeHost } = useCrawlHosts();
  const wide = useMediaQuery(WIDE_QUERY);
  const [sort, setSort] = useState<SortState>({ field: 'status', dir: 'asc' });
  const latest = useCrawlStore((s) => (active ? s.nodes : null));
  const [nodes, setNodes] = useState(() => useCrawlStore.getState().nodes);
  if (latest && latest !== nodes) setNodes(latest);

  const rows = useMemo(() => buildReportRows(filterNodes(nodes, filter), scopeHost, sort), [nodes, filter, scopeHost, sort]);

  const handleSort = (field: SortField) => {
    setSort((prev) => (prev.field === field ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' }));
  };

  if (nodes.size > 0 && rows.length === 0) return <NoMatches />;

  return wide ? (
    <ReportTable rows={rows} sort={sort} onSort={handleSort} onOpen={onShowInGraph} selectedId={selectedId} />
  ) : (
    <ReportList rows={rows} onOpen={onShowInGraph} selectedId={selectedId} />
  );
};
