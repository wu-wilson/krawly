import React from 'react';

import { EmptyState } from './EmptyState';

import { useCrawlStore } from '../../store/crawlStore';

import { noMatchCopy } from './emptyCopy';

interface NoMatchesProps {
  className?: string;
}

export const NoMatches: React.FC<NoMatchesProps> = ({ className }) => {
  const filter = useCrawlStore((s) => s.filter);
  const crawlEndReason = useCrawlStore((s) => s.crawlEndReason);
  const clearFilters = useCrawlStore((s) => s.clearFilters);
  const copy = noMatchCopy(filter, crawlEndReason);

  return (
    <EmptyState
      title={copy.title}
      body={copy.body}
      className={className}
      actions={[{ label: 'Clear filters', variant: 'secondary', onClick: clearFilters }]}
    />
  );
};
