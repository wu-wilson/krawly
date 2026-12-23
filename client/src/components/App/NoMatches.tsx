import React from 'react';

import { EmptyState } from './EmptyState';

import { useCrawlStore } from '../../store/crawlStore';

import { noMatchCopy } from './emptyCopy';

interface NoMatchesProps {
  /** Additional classes, typically a background */
  className?: string;
}

/**
 * The empty state for filters that match nothing, with a button that clears them.
 * @param props - Classes
 * @returns Empty state for the current filters
 */
export const NoMatches: React.FC<NoMatchesProps> = ({ className }) => {
  const filter = useCrawlStore((s) => s.filter);
  const clearFilters = useCrawlStore((s) => s.clearFilters);
  const copy = noMatchCopy(filter);

  return (
    <EmptyState
      title={copy.title}
      body={copy.body}
      className={className}
      actions={[{ label: 'Clear filters', variant: 'secondary', onClick: clearFilters }]}
    />
  );
};
