import React from 'react';

import { FOCUS_RING, HOVER_TRANSITION } from './styles';

interface FilterTab<T extends string> {
  value: T;
  label: string;
  count: number;
  alarm: boolean;
  className?: string;
}

interface FilterTabsProps<T extends string> {
  tabs: FilterTab<T>[];
  value: T;
  onChange?: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
}

export const FilterTabs = <T extends string>({
  tabs,
  value,
  onChange,
  label,
  size = 'sm',
}: FilterTabsProps<T>): React.ReactElement => (
  <div role="group" aria-label={label} className="flex items-center gap-[18px] tabular-nums">
    {tabs.map((tab) => {
      const active = tab.value === value;
      return (
        <button
          key={tab.value}
          type="button"
          aria-pressed={active}
          onClick={() => onChange?.(tab.value)}
          className={`flex items-baseline gap-1.5 whitespace-nowrap rounded-xs font-medium ${HOVER_TRANSITION} ${FOCUS_RING}
            ${size === 'md' ? 'text-[12.5px] coarse:py-1.5' : 'text-xs'} ${active ? 'text-ink' : 'text-ink-3 hover:text-ink'} ${tab.className ?? ''}`}
        >
          {tab.label}
          <span
            className={`font-normal ${size === 'md' ? 'text-xs' : 'text-[11.5px]'} ${tab.alarm && tab.count > 0 ? 'text-broken' : 'text-ink-3'}`}
          >
            {tab.count}
          </span>
        </button>
      );
    })}
  </div>
);
