import React from 'react';

import { DOT_GRID } from '../UI/styles';
import { EmptyState } from './EmptyState';

import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { selectRoot, useCrawlStore } from '../../store/crawlStore';

import { rootFailedCopy } from './emptyCopy';

interface CrawlFailedProps {
  /** Crawl the same address again */
  onRetry: () => void;
  /** Return to the landing page with the address ready to edit */
  onChangeAddress: () => void;
}

/**
 * The failure state that replaces the map and report when the start page itself failed, so there was nothing to crawl.
 * @param props - Retry and change-address handlers
 * @returns Failure state, or nothing before the start page exists
 */
export const CrawlFailed: React.FC<CrawlFailedProps> = ({ onRetry, onChangeAddress }) => {
  const root = useCrawlStore(selectRoot);
  const { host } = useCrawlHosts();
  if (!root) return null;
  const copy = rootFailedCopy(root, host);

  return (
    <EmptyState
      title={copy.title}
      body={copy.body}
      className={DOT_GRID}
      actions={[
        { label: 'Try again', variant: 'primary', icon: 'refresh', onClick: onRetry },
        { label: 'Change address', variant: 'secondary', onClick: onChangeAddress },
      ]}
    />
  );
};
