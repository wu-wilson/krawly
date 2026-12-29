import React from 'react';

import { Icon } from './Icon';
import { FOCUS_RING, HOVER_TRANSITION } from './styles';

interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  variant?: 'quiet' | 'boxed';
}

export const Select = <T extends string>({
  options,
  value,
  onChange,
  label,
  variant = 'quiet',
}: SelectProps<T>): React.ReactElement => {
  const boxed = variant === 'boxed';

  return (
    <label className="relative flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => {
          const next = options.find((option) => option.value === e.target.value);
          if (next) onChange(next.value);
        }}
        className={`cursor-pointer appearance-none font-medium tabular-nums ios:text-[16px] ${HOVER_TRANSITION} ${FOCUS_RING}
          ${boxed
            ? 'h-[34px] rounded-[7px] border border-line-strong bg-surface pl-2.5 pr-[26px] text-[13px] text-ink hover:border-ink-3 ios:[font-size-adjust:calc(0.51*13/16)]'
            : 'h-[26px] rounded-md pl-2 pr-[22px] text-[12.5px] text-ink-2 hover:bg-wash-hover coarse:h-[30px] ios:[font-size-adjust:calc(0.51*12.5/16)]'}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon name="chevron" size={11} className={`pointer-events-none absolute text-ink-3 ${boxed ? 'right-2.5' : 'right-1.5'}`} />
    </label>
  );
};
