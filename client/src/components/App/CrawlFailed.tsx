import React from 'react';

import { DOT_GRID } from '../UI/styles';
import { EmptyState } from './EmptyState';

import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { selectRoot, useCrawlStore } from '../../store/crawlStore';

import { rootFailedCopy } from './emptyCopy';
import { wholeSiteChance } from './wholeSiteChance';

import type { EmptyStateAction } from './EmptyState';

type Action = Omit<EmptyStateAction, 'variant'>;

interface CrawlFailedProps {
  onRetry: () => void;
  onChangeAddress: () => void;
  onCrawlWholeSite: () => void;
}

export const CrawlFailed: React.FC<CrawlFailedProps> = ({ onRetry, onChangeAddress, onCrawlWholeSite }) => {
  const root = useCrawlStore(selectRoot);
  const { host } = useCrawlHosts();
  if (!root) return null;

  const chance = wholeSiteChance(root);
  const copy = rootFailedCopy(root, host, chance);

  const retry: Action = { label: 'Try again', icon: 'refresh', onClick: onRetry };
  const changeAddress: Action = { label: 'Change address', onClick: onChangeAddress };
  const crawlWholeSite: Action = { label: 'Crawl whole site', onClick: onCrawlWholeSite };
  const mainFirst = {
    none: [retry, changeAddress],
    unsure: [retry, crawlWholeSite, changeAddress],
    good: [crawlWholeSite, changeAddress, retry],
  }[chance];

  return (
    <EmptyState
      title={copy.title}
      body={copy.body}
      className={DOT_GRID}
      actions={mainFirst.map((action, i) => ({ ...action, variant: i === 0 ? 'primary' : 'secondary' }))}
    />
  );
};
