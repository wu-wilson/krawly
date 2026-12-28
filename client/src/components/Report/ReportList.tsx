import React from 'react';

import { TONE_CLASS } from '../Detail/StatusCode';
import { CountedLine } from '../UI/CountedLine';
import { FOCUS_RING_INSET, HOVER_TRANSITION, rowBackground } from '../UI/styles';

import { COULDNT_CHECK_AGAIN, responseMs } from '../../engine/statusText';

import type { ReportRow } from './reportRows';

interface ReportListProps {
  rows: ReportRow[];
  onOpen: (id: string, e: React.MouseEvent) => void;
  selectedId: string | null;
}

export const ReportList: React.FC<ReportListProps> = ({ rows, onOpen, selectedId }) => (
  <ul aria-label="Pages found">
    {rows.map(({ node, path, status, couldntCheckAgain, linkedFrom }) => {
      const ms = responseMs(node);
      const selected = node.id === selectedId;
      return (
        <li key={node.id}>
          <button
            type="button"
            onClick={(e) => onOpen(node.id, e)}
            title={node.url}
            aria-current={selected || undefined}
            className={`block w-full border-b border-line-soft px-4 py-[11px] sm:px-5 tabular-nums
              ${rowBackground(selected)} ${HOVER_TRANSITION} ${FOCUS_RING_INSET}`}
          >
            <span className="flex justify-between gap-3 text-sm">
              <span className="truncate font-medium text-ink">{path}</span>
              <span className={`font-medium ${TONE_CLASS[status.tone]}`}>{status.code ?? ''}</span>
            </span>
            <span className="mt-px flex justify-between gap-3 text-[12.5px] text-ink-3">
              <span className="flex min-w-0">
                <span className={`truncate ${status.code === null ? TONE_CLASS[status.tone] : ''}`}>{status.reason}</span>
                {couldntCheckAgain && <span className="flex-none">{COULDNT_CHECK_AGAIN.afterReason}</span>}
              </span>
              {ms !== null && <span className="flex-none">{ms} ms</span>}
            </span>
            {linkedFrom && <CountedLine text={linkedFrom} />}
          </button>
        </li>
      );
    })}
  </ul>
);
