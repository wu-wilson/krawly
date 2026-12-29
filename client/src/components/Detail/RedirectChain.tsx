import React from 'react';

import { TONE_CLASS } from './StatusCode';

import { displayPath, reasonPhrase, toneForCode } from '../../engine/statusText';

import type { StatusTone } from '../../engine/statusText';
import type { CrawlNode } from '../../engine/types';

interface RedirectChainProps {
  node: CrawlNode;
  scopeHost: string;
}

export const RedirectChain: React.FC<RedirectChainProps> = ({ node, scopeHost }) => {
  const { redirects, finalUrl, httpStatus } = node;
  const hops = finalUrl && httpStatus ? [...redirects, { url: finalUrl, status: httpStatus }] : redirects;
  const toneOf = (status: number, i: number): StatusTone =>
    node.status === 'blocked' && i === redirects.length ? 'muted' : toneForCode(status);

  return (
    <ol>
      {hops.map((hop, i) => (
        <li key={`${hop.url}-${i}`} className="flex items-baseline gap-2.5 py-1.5 text-[12.5px] leading-5">
          <span
            className={`w-8 flex-none font-medium tabular-nums ${TONE_CLASS[toneOf(hop.status, i)]}`}
            title={reasonPhrase(hop.status)}
          >
            {hop.status}
          </span>
          <span className="text-ink-2 wrap-anywhere" title={hop.url}>
            {displayPath(hop.url, scopeHost)}
          </span>
        </li>
      ))}
    </ol>
  );
};
