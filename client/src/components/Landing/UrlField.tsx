import React, { useEffect, useId, useRef, useState } from 'react';

import { Button } from '../UI/Button';

import { HTTP_SCHEME, toCrawlUrl } from '../../engine/urlUtils';

interface UrlFieldProps {
  /** Called with a full http(s) URL once the address passes validation; https is added when no scheme is typed */
  onSubmit: (url: string) => void;
  /** Address to start the field with, selected for editing after a failed crawl */
  initialValue: string | undefined;
  /** Additional classes, typically spacing and width */
  className: string;
}

const INVALID_MESSAGE = 'That doesn’t look like a web address. Try something like example.com.';

/**
 * The landing page's address field. "https://" sits flush against the input so the two read as one address,
 * and the submit button lives inside the field.
 * @param props - Submit handler, initial address, and classes
 * @returns Address form
 */
export const UrlField: React.FC<UrlFieldProps> = ({ onSubmit, initialValue, className }) => {
  const [value, setValue] = useState(initialValue ?? '');
  // Failed submits since the address was last valid, counted so the same error is announced again each time.
  const [failures, setFailures] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!initialValue) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [initialValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    // Once an error is showing, clear it as soon as the address becomes valid.
    if (toCrawlUrl(e.target.value)) setFailures(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      inputRef.current?.focus();
      return;
    }
    const url = toCrawlUrl(value);
    if (!url) {
      setFailures((n) => n + 1);
      inputRef.current?.focus();
      return;
    }
    // Closes a phone's on-screen keyboard now, during the fade, so the page settles before the app replaces it.
    inputRef.current?.blur();
    onSubmit(url);
  };

  const invalid = failures > 0;
  const showPrefix = !HTTP_SCHEME.test(value.trim());

  return (
    <form onSubmit={handleSubmit} noValidate className={className}>
      <div
        className={`flex h-[52px] items-center rounded-md border bg-surface pr-1.5 shadow-field transition-[border-color,box-shadow] duration-200 ease-quart
          max-sm:h-14
          ${invalid
            ? 'border-broken focus-within:shadow-error'
            : 'border-line-strong focus-within:border-ink focus-within:shadow-focus hover:not-focus-within:border-ink-4'}`}
      >
        {/* The label and input fill the field's height, so a press anywhere beside the button starts typing. */}
        <label htmlFor={inputId} className="flex items-center self-stretch pl-[15px]">
          <span className="sr-only">Website address</span>
          {showPrefix && (
            <span aria-hidden="true" className="text-[14.5px] text-ink-3 max-sm:hidden">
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
          className="min-w-0 flex-1 self-stretch text-[14.5px] text-ink focus:outline-hidden placeholder:text-ink-3"
        />
        <Button type="submit" size="xl" trailingIcon="arrowRight" className="tap-area ml-2.5 max-sm:h-11">
          Crawl site
        </Button>
      </div>
      {invalid && (
        <p key={failures} id={errorId} role="alert" className="mt-2.5 text-[13px] text-broken">
          {INVALID_MESSAGE}
        </p>
      )}
    </form>
  );
};
