import React from 'react';

import { FOCUS_RING_INSET } from './styles';

interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

type SegmentSize = 'sm' | 'md' | 'lg';

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange?: (value: T) => void;
  label: string;
  size?: SegmentSize;
  className?: string;
}

const SIZES: Record<SegmentSize, string> = {
  sm: 'h-6 px-2.5 text-xs',
  md: 'h-6 px-[11px] text-[12.5px] coarse:h-[30px]',
  lg: 'h-[30px] px-[11px] text-[13px]',
};

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'sm',
  className = '',
}: SegmentedControlProps<T>): React.ReactElement => (
  <div role="group" aria-label={label} className={`flex gap-0.5 rounded-[7px] bg-wash-well p-0.5 ${className}`}>
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={active}
          onClick={() => onChange?.(option.value)}
          className={`tap-area rounded-[5px] font-medium transition-[color,background-color,box-shadow] duration-200 ease-quart ${SIZES[size]} ${FOCUS_RING_INSET}
            ${active ? 'bg-surface text-ink shadow-segment' : 'text-ink-3 hover:text-ink'}`}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);
