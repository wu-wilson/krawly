import React from 'react';

import { TONE_CLASS } from '../Detail/StatusCode';
import { CountedLine } from '../UI/CountedLine';
import { Icon } from '../UI/Icon';
import { FOCUS_RING, HOVER_TRANSITION, rowBackground } from '../UI/styles';

import { isSlow } from '../../engine/limits';
import { COULDNT_CHECK_AGAIN, responseMs } from '../../engine/statusText';

import type { ReportRow, SortField, SortState } from './reportRows';

interface ReportTableProps {
  rows: ReportRow[];
  sort: SortState;
  onSort: (field: SortField) => void;
  onOpen: (id: string) => void;
  selectedId: string | null;
}

const COLUMNS: Array<{ field: SortField; label: string; align: 'start' | 'end' }> = [
  { field: 'page', label: 'Page', align: 'start' },
  { field: 'status', label: 'Status', align: 'start' },
  { field: 'type', label: 'Type', align: 'start' },
  { field: 'response', label: 'Response', align: 'end' },
  { field: 'depth', label: 'Depth', align: 'end' },
  { field: 'links', label: 'Links found', align: 'end' },
];

const GRID = 'grid grid-cols-[minmax(0,1fr)_13.75rem_6.875rem_6.25rem_5rem_6.25rem] gap-x-4 px-5';
const ROW_FOCUS = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent';
const ROW_SCROLL_BOX = '-my-2.5 scroll-mt-9 py-2.5 coarse:scroll-mt-11';

export const ReportTable: React.FC<ReportTableProps> = ({ rows, sort, onSort, onOpen, selectedId }) => (
  <div role="table" aria-label="Pages found" className="mx-auto max-w-400">
    <div role="rowgroup" className="sticky top-0 z-10 bg-surface">
      <div role="row" className={`${GRID} h-9 items-center border-b border-line text-12 font-medium text-ink-3 coarse:h-11`}>
        {COLUMNS.map((column) => {
          const active = sort.field === column.field;
          return (
            <div
              key={column.field}
              role="columnheader"
              aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
              className={column.align === 'end' ? 'justify-self-end' : undefined}
            >
              <button
                type="button"
                onClick={() => onSort(column.field)}
                className={`tap-area flex items-center gap-1 rounded-xs coarse:h-8 ${active ? 'text-ink hover:text-ink-2' : 'hover:text-ink'} ${HOVER_TRANSITION} ${FOCUS_RING}`}
              >
                {column.label}
                {active && <Icon name="chevron" size={11} className={sort.dir === 'desc' ? 'rotate-180' : ''} />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
    <div role="rowgroup" data-slow-double-tap>
      {rows.map(({ node, path, status, couldntCheckAgain, type, linkedFrom }) => {
        const selected = node.id === selectedId;
        const ms = responseMs(node);
        return (
          <div
            key={node.id}
            role="row"
            aria-current={selected || undefined}
            className={`${GRID} relative border-b border-line-soft pb-[calc(--spacing(2.5)-1px)] pt-2.5 text-12.5 leading-5 tabular-nums text-ink
              ${rowBackground(selected)} ${HOVER_TRANSITION} ${ROW_FOCUS}`}
          >
            <span role="cell">
              <button
                type="button"
                onClick={() => onOpen(node.id)}
                title={node.url}
                className={`block w-full text-left outline-none after:absolute after:inset-0 ${ROW_SCROLL_BOX}`}
              >
                <span className="block truncate font-medium">{path}</span>
                {linkedFrom && <CountedLine text={linkedFrom} />}
              </button>
            </span>
            <span role="cell" className="whitespace-nowrap">
              <span className="flex items-baseline gap-2">
                {status.code !== null && <span className={`font-medium ${TONE_CLASS[status.tone]}`}>{status.code}</span>}
                <span className={status.code === null ? `font-medium ${TONE_CLASS[status.tone]}` : 'text-ink-2'}>{status.reason}</span>
              </span>
              {couldntCheckAgain && <span className="block text-ink-3">{COULDNT_CHECK_AGAIN.underStatus}</span>}
            </span>
            <span role="cell" className="text-ink-2">
              {type}
            </span>
            <span role="cell" className={`text-right ${isSlow(node) ? 'text-ink' : 'text-ink-2'}`}>
              {ms !== null ? `${ms} ms` : ''}
            </span>
            <span role="cell" className="text-right text-ink-2">
              {node.depth}
            </span>
            <span role="cell" className="text-right text-ink-2">
              {node.outbound.length}
            </span>
          </div>
        );
      })}
    </div>
  </div>
);
