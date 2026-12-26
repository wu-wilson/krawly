import React from 'react';

import { TONE_CLASS } from './StatusCode';

import { displayPath, reasonPhrase, toneForCode } from '../../engine/statusText';

import type { CrawlNode } from '../../engine/types';

interface RedirectChainProps {
  node: CrawlNode;
  scopeHost: string;
}

export const RedirectChain: React.FC<RedirectChainProps> = ({ node, scopeHost }) => {
  const { redirects, finalUrl, httpStatus } = node;
  const hops = finalUrl && httpStatus ? [...redirects, { url: finalUrl, status: httpStatus }] : redirects;

  return (
    <ol>
      {hops.map((hop, i) => (
        <li key={`${hop.url}-${i}`} className="flex h-8 items-center gap-2.5 text-[12.5px]">
          <span
            className={`w-8 flex-none font-medium tabular-nums ${TONE_CLASS[toneForCode(hop.status)]}`}
            title={reasonPhrase(hop.status)}
          >
            {hop.status}
          </span>
          <span className="truncate text-ink-2" title={hop.url}>
            {displayPath(hop.url, scopeHost)}
          </span>
        </li>
      ))}
    </ol>
  );
};
