import React from 'react';

import { Button, ButtonLink } from '../UI/Button';

import { useCopy } from '../../hooks/useCopy';

import type { DetailLayout } from './DetailContent';
import type { CrawlNode } from '../../engine/types';

interface DetailActionsProps {
  node: CrawlNode;
  layout: DetailLayout;
  touch: boolean;
}

const COPY_LABELS = { idle: 'Copy URL', copied: 'Copied', failed: 'Couldn’t copy' } as const;

export const DetailActions: React.FC<DetailActionsProps> = ({ node, layout, touch }) => {
  const { copy, state: copyState } = useCopy();
  const sheet = layout === 'sheet';
  const size = touch ? 'touch' : 'lg';

  return (
    <div
      className={`flex flex-wrap gap-2 border-t border-line ${sheet ? 'px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3' : 'px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5'}`}
    >
      <ButtonLink
        href={node.finalUrl ?? node.url}
        target="_blank"
        rel="noopener noreferrer"
        variant="secondary"
        size={size}
        icon="external"
        className={sheet ? 'flex-1' : ''}
      >
        Open page
      </ButtonLink>
      <Button variant="ghost" size={size} icon={copyState === 'copied' ? 'check' : 'copy'} onClick={() => copy(node.url)}>
        {COPY_LABELS[copyState]}
      </Button>
      <span role="status" className="sr-only">{copyState === 'idle' ? '' : COPY_LABELS[copyState]}</span>
    </div>
  );
};
