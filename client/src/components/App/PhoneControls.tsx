import React from 'react';

import { Button } from '../UI/Button';
import { SegmentedControl } from '../UI/SegmentedControl';
import { Select } from '../UI/Select';

import { useCrawlStore } from '../../store/crawlStore';

import { STATUS_OPTIONS, TYPE_NOUNS, VIEW_OPTIONS } from './options';

export const PhoneControls: React.FC = () => {
  const view = useCrawlStore((s) => s.view);
  const setView = useCrawlStore((s) => s.setView);
  const statusFilter = useCrawlStore((s) => s.filter.statusFilter);
  const typeFilter = useCrawlStore((s) => s.filter.typeFilter);
  const search = useCrawlStore((s) => s.filter.search.trim());
  const stats = useCrawlStore((s) => s.stats);
  const setFilter = useCrawlStore((s) => s.setFilter);

  const shownTypeNoun = TYPE_NOUNS[typeFilter];
  const hasFiltersWithoutControls = typeFilter !== 'all' || search !== '';

  const handleClear = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (e.currentTarget === document.activeElement) document.querySelector('main')?.focus({ preventScroll: true });
    setFilter({ typeFilter: 'all', search: '' });
  };

  return (
    <>
      <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-2">
        <SegmentedControl label="View" size="lg" options={VIEW_OPTIONS} value={view} onChange={setView} />
        <Select
          label="Show"
          variant="boxed"
          value={statusFilter}
          onChange={(next) => setFilter({ statusFilter: next })}
          options={STATUS_OPTIONS.map((option) => ({ value: option.value, label: `${option.label} ${stats[option.count]}` }))}
        />
      </div>
      {hasFiltersWithoutControls && (
        <div className="flex items-center justify-between gap-3 border-b border-line bg-wash-row py-1 pl-4 pr-1 text-13 text-ink-2">
          <span className="max-xs:wrap-anywhere xs:truncate">{search ? `Showing ${shownTypeNoun} matching “${search}”` : `Showing ${shownTypeNoun} only`}</span>
          <Button variant="ghost" size="touch" onClick={handleClear}>
            Clear
          </Button>
        </div>
      )}
    </>
  );
};
