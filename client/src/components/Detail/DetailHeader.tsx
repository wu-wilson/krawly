import React from 'react';

import { Button } from '../UI/Button';
import { StatusCode } from './StatusCode';

import { selectScopeUrl, useCrawlStore } from '../../store/crawlStore';

import { describeStatus, displayPath, explainNode, responseMs } from '../../engine/statusText';
import { hostOf } from '../../engine/urlUtils';

import type { DetailLayout } from './DetailContent';
import type { CrawlNode } from '../../engine/types';

interface DetailHeaderProps {
  node: CrawlNode;
  scopeHost: string;
  layout: DetailLayout;
  touch: boolean;
  onClose: () => void;
}

export const DetailHeader: React.FC<DetailHeaderProps> = ({ node, scopeHost, layout, touch, onClose }) => {
  const scopeUrl = useCrawlStore(selectScopeUrl);
  const sheet = layout === 'sheet';
  const status = describeStatus(node);
  const closeOffset = `${touch ? '-mr-2.5' : '-mr-1.5'} ${sheet ? '-mt-0.5' : touch ? '-mt-2.5' : '-mt-1'}`;

  return (
    <div className={`border-b border-line ${sheet ? 'px-4 pb-3.5 pt-1.5' : 'px-5 py-[18px]'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 title={node.url} className={`line-clamp-6 break-all font-semibold tracking-[-0.01em] text-ink ${sheet ? 'text-[15px]' : 'text-[14.5px]'}`}>
            {displayPath(node.url, scopeHost)}
          </h2>
          <p className={`mt-0.5 truncate text-ink-3 ${sheet ? 'text-[12.5px]' : 'text-xs'}`}>{hostOf(node.url)}</p>
        </div>
        <Button
          variant="ghost"
          size={touch ? 'touch' : 'md'}
          icon="close"
          iconSize={touch ? 16 : 13}
          aria-label="Close details"
          onClick={onClose}
          className={closeOffset}
        />
      </div>
      <div className={sheet ? 'mt-3' : 'mt-4'}>
        <StatusCode code={status.code} reason={status.reason} tone={status.tone} ms={responseMs(node)} size={sheet ? 'md' : 'lg'} />
      </div>
      <p className={`mt-3 text-ink-2 wrap-anywhere ${sheet ? 'text-[13px]' : 'text-[12.5px]'}`}>{explainNode(node, scopeUrl)}</p>
    </div>
  );
};
