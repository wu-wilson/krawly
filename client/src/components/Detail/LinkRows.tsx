import React from 'react';
import { useShallow } from 'zustand/react/shallow';

import { CountedLine } from '../UI/CountedLine';
import { BLEED_ROW, FOCUS_RING, HOVER_TRANSITION } from '../UI/styles';
import { TONE_CLASS } from './StatusCode';

import { edgeKey, useCrawlStore } from '../../store/crawlStore';

import { describeLinks, describeStatus, displayPath } from '../../engine/statusText';

interface LinkRowsProps {
  ids: string[];
  scopeHost: string;
  wordsTo?: string;
}

export const LinkRows: React.FC<LinkRowsProps> = ({ ids, scopeHost, wordsTo }) => {
  const nodes = useCrawlStore(useShallow((s) => ids.map((id) => s.nodes.get(id))));
  const edges = useCrawlStore(useShallow((s) => ids.map((id) => (wordsTo ? s.edges.get(edgeKey(id, wordsTo)) : undefined))));
  const selectNode = useCrawlStore((s) => s.selectNode);

  return (
    <ul>
      {ids.map((id, i) => {
        const node = nodes[i];
        const path = displayPath(node?.url ?? id, scopeHost);
        if (!node) {
          return (
            <li key={id} className="flex h-8 items-center text-[12.5px] text-ink-3" title={id}>
              <span className="truncate">{path}</span>
            </li>
          );
        }
        const status = describeStatus(node);
        const edge = edges[i];
        const links = edge && describeLinks(edge);
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => selectNode(id)}
              title={node.url}
              className={`block text-left text-[12.5px] text-ink-2 hover:text-ink ${links ? 'h-12 leading-[18px]' : 'h-8'} ${BLEED_ROW}
                ${HOVER_TRANSITION} ${FOCUS_RING}`}
            >
              <span className="flex justify-between gap-3">
                <span className="truncate">{path}</span>
                <span className={`flex-none tabular-nums ${status.tone === 'ok' ? 'text-ink-3' : TONE_CLASS[status.tone]}`}>
                  {status.code ?? status.reason}
                </span>
              </span>
              {links && <CountedLine text={links} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
