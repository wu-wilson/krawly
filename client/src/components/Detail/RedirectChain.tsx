import React from 'react';

import { TONE_CLASS } from './StatusCode';

import { displayPath, reasonPhrase, toneForCode } from '../../engine/statusText';

import type { CrawlNode } from '../../engine/types';

interface RedirectChainProps {
  /** A node whose request met at least one redirect */
  node: CrawlNode;
  /** Host that paths are shown relative to */
  scopeHost: string;
}

/**
 * Each address a page's request passed through, with its code, ending where it landed if a final response came back.
 * @param props - Node and host for display paths
 * @returns Ordered list of hops
 */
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
