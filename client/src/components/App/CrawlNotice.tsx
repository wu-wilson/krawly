import React from 'react';

import { Button } from '../UI/Button';
import { Icon } from '../UI/Icon';

import { useCrawlNotes } from '../../hooks/useCrawlNotes';

import { ignoreSecondTapOnSomethingNew } from '../../utils/doubleTap';

interface CrawlNoticeProps {
  onCrawlWholeSite: () => void;
}

export const CrawlNotice: React.FC<CrawlNoticeProps> = ({ onCrawlWholeSite }) => {
  const { section, redirect, limit } = useCrawlNotes();
  if (!section && !redirect && !limit) return null;

  const handleCrawlWholeSite = (e: React.MouseEvent) => {
    const pressedWithPointer = e.detail > 0;
    if (pressedWithPointer) ignoreSecondTapOnSomethingNew(e.nativeEvent);
    onCrawlWholeSite();
  };

  return (
    <div
      role="note"
      className="flex flex-wrap gap-x-8 gap-y-2.5 border-b border-line bg-wash-row px-4 py-2.5 text-[12.5px] leading-snug text-ink-2 sm:px-5"
    >
      {section && (
        <div className="flex min-w-0 items-center gap-4">
          <Note>{section}</Note>
          <Button variant="secondary" className="-my-1.5" onClick={handleCrawlWholeSite}>
            Crawl whole site
          </Button>
        </div>
      )}
      {redirect && <Note>{redirect}</Note>}
      {limit && <Note>{limit}</Note>}
    </div>
  );
};

interface NoteProps {
  children: string;
}

const Note: React.FC<NoteProps> = ({ children }) => (
  <p className="flex min-w-0 items-start gap-2.5">
    <Icon name="info" size={14} className="mt-0.5 text-ink-3" />
    <span className="min-w-0 wrap-anywhere">{children}</span>
  </p>
);
