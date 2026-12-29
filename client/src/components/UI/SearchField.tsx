import React from 'react';

import { Icon } from './Icon';

interface SearchFieldProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder: string;
  shortcut: string;
  size?: 'sm' | 'md';
  className: string;
  ref?: React.Ref<HTMLInputElement>;
}

export const SearchField: React.FC<SearchFieldProps> = ({ value, onChange, placeholder, shortcut, size = 'sm', className, ref }) => (
  <label
    className={`flex items-center gap-2 rounded-md border border-transparent bg-wash-well pl-2.5 pr-[5px] text-ink-3
      focus-within:border-ink focus-within:bg-surface focus-within:shadow-focus hover:not-focus-within:border-line-strong
      transition-[background-color,border-color,box-shadow] duration-200 ease-quart
      ${size === 'md' ? 'h-7 coarse:h-[30px]' : 'h-[26px]'} ${className}`}
  >
    <Icon name="search" size={size === 'md' ? 13 : 12} />
    <input
      ref={ref}
      type="text"
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      placeholder={placeholder}
      aria-label={placeholder}
      aria-keyshortcuts={shortcut}
      className={`min-w-0 flex-1 text-ink focus:outline-hidden placeholder:text-ink-3
        ${size === 'md' ? 'text-[12.5px] coarse:text-[16px]' : 'text-xs'}`}
    />
    <kbd
      className={`rounded-sm border border-line bg-surface px-[5px] font-sans leading-4 text-ink-3 ${size === 'md' ? 'text-[10.5px]' : 'text-[10px]'}`}
    >
      {shortcut}
    </kbd>
  </label>
);
