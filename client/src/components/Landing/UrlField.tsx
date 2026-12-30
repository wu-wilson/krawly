import React, { useEffect, useId, useRef, useState } from 'react';

import { Button } from '../UI/Button';
import { RecentCrawls } from './RecentCrawls';

import { useRecentMenu } from '../../hooks/useRecentMenu';

import { HTTP_SCHEME, shortAddress, toCrawlUrl } from '../../engine/urlUtils';

interface UrlFieldProps {
  onSubmit: (url: string) => void;
  initialValue: string | undefined;
  className: string;
}

const INVALID_MESSAGE = 'That doesn’t look like a web address. Try something like example.com.';

export const UrlField: React.FC<UrlFieldProps> = ({ onSubmit, initialValue = '', className }) => {
  const rejectedOnArrival = initialValue !== '' && !toCrawlUrl(initialValue);
  const [value, setValue] = useState(initialValue);
  const [failedSubmits, setFailedSubmits] = useState(rejectedOnArrival ? 1 : 0);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!initialValue || rejectedOnArrival) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [initialValue, rejectedOnArrival]);

  const fill = (text: string) => {
    setValue(text);
    if (toCrawlUrl(text)) setFailedSubmits(0);
  };

  const startCrawl = (url: string) => {
    inputRef.current?.blur();
    onSubmit(url);
  };

  const recent = useRecentMenu(inputRef, (url) => {
    fill(shortAddress(url));
    startCrawl(url);
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    fill(e.target.value);
    recent.closeMenu();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      inputRef.current?.focus();
      return;
    }
    const url = toCrawlUrl(value);
    if (!url) {
      setFailedSubmits((n) => n + 1);
      inputRef.current?.focus();
      return;
    }
    startCrawl(url);
  };

  const invalid = failedSubmits > 0;
  const showPrefix = !HTTP_SCHEME.test(value.trim());

  return (
    <form onSubmit={handleSubmit} noValidate className={className}>
      <div {...recent.wrapProps} className="relative">
        <div
          className={`flex h-13 items-center rounded-md border bg-surface pr-1.5 text-14.5 shadow-field transition-[border-color,box-shadow] duration-200 ease-quart
            max-sm:h-14 coarse:text-16
            ${invalid
              ? 'border-broken focus-within:shadow-error'
              : 'border-line-strong focus-within:border-ink focus-within:shadow-focus hover:not-focus-within:border-ink-4'}`}
        >
          <label htmlFor={inputId} className="flex items-center self-stretch pl-3.75">
            <span className="sr-only">Website address</span>
            {showPrefix && (
              <span aria-hidden="true" className="text-ink-3 max-sm:hidden">
                https://
              </span>
            )}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="url"
            value={value}
            onChange={handleChange}
            placeholder="yoursite.com"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            {...recent.fieldProps}
            className="min-w-0 flex-1 self-stretch text-ink focus:outline-hidden placeholder:text-ink-3"
          />
          <Button type="submit" size="xl" trailingIcon="arrowRight" className="tap-area ml-2.5 max-sm:h-11">
            <span className="max-xs:sr-only">Crawl site</span>
          </Button>
        </div>
        {recent.menu && <RecentCrawls menu={recent.menu} />}
      </div>
      {invalid && (
        <p key={failedSubmits} id={errorId} role="alert" className="mt-2.5 text-13 text-broken">
          {INVALID_MESSAGE}
        </p>
      )}
    </form>
  );
};
