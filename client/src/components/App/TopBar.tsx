import React, { useEffect, useState } from 'react';

import { KrawlyLogo } from '../Brand/KrawlyLogo';
import { KrawlyMark } from '../Brand/KrawlyMark';
import { SegmentedControl } from '../UI/SegmentedControl';
import { DIVIDER, FOCUS_RING, HOVER_TRANSITION } from '../UI/styles';
import { CrawlActions } from './CrawlActions';

import { useCopy } from '../../hooks/useCopy';
import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { useCrawlNotes } from '../../hooks/useCrawlNotes';
import { useStatusLine } from '../../hooks/useStatusLine';
import { selectNoMatches, selectRootFailed, selectUrlSearch, useCrawlStore } from '../../store/crawlStore';

import { crawlAnnouncement, recheckAnnouncement } from '../../engine/statusText';
import { noMatchCopy } from './emptyCopy';
import { VIEW_OPTIONS } from './options';

interface TopBarProps {
  onHome: () => void;
  onCheckBroken: () => void;
}

const COPY_RESULTS = { copied: 'Link copied', failed: 'Couldn’t copy the link' } as const;
const ANNOUNCE_DELAY_MS = 100;

export const TopBar: React.FC<TopBarProps> = ({ onHome, onCheckBroken }) => {
  const status = useCrawlStore((s) => s.status);
  const view = useCrawlStore((s) => s.view);
  const setView = useCrawlStore((s) => s.setView);
  const rootFailed = useCrawlStore(selectRootFailed);
  const rechecked = useCrawlStore((s) => s.recheckIds !== null);
  const noMatchTitle = useCrawlStore((s) =>
    selectNoMatches(s) && !selectRootFailed(s) ? noMatchCopy(s.filter, s.endReason).title : '',
  );
  const { host } = useCrawlHosts();
  const { section, redirect, limit } = useCrawlNotes();
  const statusLine = useStatusLine();
  const { copy, state: copyState } = useCopy();
  const [announcing, setAnnouncing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnnouncing(true), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const handleShare = () => {
    const search = selectUrlSearch(useCrawlStore.getState());
    copy(`${window.location.origin}${window.location.pathname}?${search}`);
  };

  const copyResult = copyState === 'idle' ? null : COPY_RESULTS[copyState];
  const announcement = crawlAnnouncement(status, host, statusLine);
  const crawlState = rootFailed ? announcement : [`${announcement}.`, section, redirect, limit].filter(Boolean).join(' ');
  const runState = rechecked ? recheckAnnouncement(status, statusLine) : crawlState;

  return (
    <header className="relative border-b border-line pt-[env(safe-area-inset-top)]">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 pl-4 pr-3 sm:min-h-12 sm:gap-5 sm:px-5">
        <div className="flex min-w-33 flex-1 items-center gap-1 sm:min-w-0 sm:gap-3.5">
          <button
            type="button"
            onClick={onHome}
            aria-label="Back to the Krawly home page"
            className={`tap-area flex flex-none items-center rounded-xs text-ink hover:text-ink-2 max-sm:-ml-2.75 max-sm:h-11 max-sm:w-11
              max-sm:justify-center sm:-ml-0.5 sm:coarse:h-9 sm:@max-safe-xl:coarse:-ml-2.25 sm:@max-safe-xl:coarse:-mr-1.75
              sm:@max-safe-xl:coarse:w-9 sm:@max-safe-xl:coarse:justify-center ${HOVER_TRANSITION} ${FOCUS_RING}`}
          >
            <KrawlyMark size={22} className="@safe-xl:hidden" />
            <KrawlyLogo size="sm" className="@max-safe-xl:hidden" />
          </button>
          <span aria-hidden="true" className={`${DIVIDER} max-sm:hidden`} />
          <div className="flex min-w-0 flex-col overflow-hidden @safe-xl:flex-row @safe-xl:items-baseline @safe-xl:gap-3.5">
            <h1 className="truncate text-14 font-semibold tracking-[-0.01em] sm:text-13">{host}</h1>
            <span className={`shrink-0 truncate text-12 tabular-nums text-ink-3 sm:text-12.5 ${copyResult ? 'max-sm:hidden' : ''}`}>
              {statusLine}
            </span>
            {copyResult && (
              <span className={`text-12 sm:hidden ${copyState === 'failed' ? 'text-broken' : 'text-ink-3'}`}>{copyResult}</span>
            )}
          </div>
          <span role="status" className="sr-only">
            {announcing ? runState : ''}
          </span>
          <span role="status" className="sr-only">
            {copyResult ?? ''}
          </span>
          <span role="status" className="sr-only">
            {noMatchTitle}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {!rootFailed && (
            <>
              <SegmentedControl label="View" size="md" options={VIEW_OPTIONS} value={view} onChange={setView} className="max-sm:hidden" />
              <span aria-hidden="true" className={`${DIVIDER} max-sm:hidden`} />
            </>
          )}
          <CrawlActions onCheckBroken={onCheckBroken} onShare={handleShare} copyState={copyState} />
        </div>
      </div>

      <span
        aria-hidden="true"
        className={`loader-sweep absolute inset-x-0 -bottom-px h-0.5 transition-opacity duration-700 ease-quart
          ${status === 'crawling' ? 'opacity-85' : 'opacity-0 [animation-play-state:paused]'}`}
      />
    </header>
  );
};
