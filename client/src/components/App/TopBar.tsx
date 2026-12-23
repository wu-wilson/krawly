import React, { useEffect, useState } from 'react';

import { KrawlyLogo } from '../Brand/KrawlyLogo';
import { KrawlyMark } from '../Brand/KrawlyMark';
import { SegmentedControl } from '../UI/SegmentedControl';
import { DIVIDER, FOCUS_RING, HOVER_TRANSITION } from '../UI/styles';
import { CrawlActions } from './CrawlActions';

import { useCopy } from '../../hooks/useCopy';
import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { useStatusLine } from '../../hooks/useStatusLine';
import { selectNoMatches, selectRootFailed, selectUrlSearch, useCrawlStore } from '../../store/crawlStore';

import { crawlAnnouncement, LIMIT_SENTENCE } from '../../engine/statusText';
import { noMatchCopy } from './emptyCopy';
import { VIEW_OPTIONS } from './options';

interface TopBarProps {
  /** Leave the crawl and return to the landing page */
  onHome: () => void;
}

const COPY_RESULTS = { copied: 'Link copied', failed: 'Couldn’t copy the link' } as const;
// A status region announces changes, not the text it mounts with, so the crawl's region starts empty for this long.
const ANNOUNCE_DELAY_MS = 100;

/**
 * The app's top bar: logo, site, a plain status sentence, the Graph/Report switch, the crawl's actions, and a loading
 * line while a crawl runs. On phones the actions fold into a menu, the view switch moves to the row below, and a copied
 * share link is confirmed in place of the status sentence.
 * @param props - Home handler
 * @returns App header
 */
export const TopBar: React.FC<TopBarProps> = ({ onHome }) => {
  const status = useCrawlStore((s) => s.status);
  const view = useCrawlStore((s) => s.view);
  const setView = useCrawlStore((s) => s.setView);
  const rootFailed = useCrawlStore(selectRootFailed);
  const limitReached = useCrawlStore((s) => s.limitReached);
  const noMatchTitle = useCrawlStore((s) => (selectNoMatches(s) && !selectRootFailed(s) ? noMatchCopy(s.filter).title : ''));
  const { host } = useCrawlHosts();
  const statusLine = useStatusLine();
  const { copy, state: copyState } = useCopy();
  const [announcing, setAnnouncing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnnouncing(true), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Shared links rerun the crawl, so they carry the start URL plus the current view and filters.
  const handleShare = () => {
    const search = selectUrlSearch(useCrawlStore.getState());
    copy(`${window.location.origin}${window.location.pathname}?${search}`);
  };

  const copyResult = copyState === 'idle' ? null : COPY_RESULTS[copyState];
  const announcement = crawlAnnouncement(status, host, statusLine);
  const crawlState = limitReached ? `${announcement}. ${LIMIT_SENTENCE}` : announcement;

  return (
    <header className="relative border-b border-line pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center justify-between gap-3 pl-4 pr-3 sm:h-12 sm:gap-5 sm:px-5">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3.5">
          <button
            type="button"
            onClick={onHome}
            aria-label="Back to the Krawly home page"
            className={`tap-area flex flex-none items-center rounded-xs text-ink hover:text-ink-2 max-sm:-ml-[11px] max-sm:h-11 max-sm:w-11
              max-sm:justify-center sm:-ml-0.5 sm:coarse:h-9 sm:@max-safe-md:coarse:-ml-[9px] sm:@max-safe-md:coarse:-mr-[7px]
              sm:@max-safe-md:coarse:w-9 sm:@max-safe-md:coarse:justify-center ${HOVER_TRANSITION} ${FOCUS_RING}`}
          >
            {/* From `sm` up on touch screens the mark's button is 36px wide, its margins keeping the mark in place. */}
            <KrawlyMark size={22} className="@safe-md:hidden" />
            <KrawlyLogo size="sm" className="@max-safe-md:hidden" />
          </button>
          <span aria-hidden="true" className={`${DIVIDER} max-sm:hidden`} />
          {/* The host gives way first when space runs out, so the status sentence stays readable. */}
          <div className="flex min-w-0 flex-col overflow-hidden @safe-md:flex-row @safe-md:items-baseline @safe-md:gap-3.5">
            <h1 className="truncate text-sm font-semibold tracking-[-0.01em] sm:text-[13px]">{host}</h1>
            <span className={`shrink-0 truncate text-xs tabular-nums text-ink-3 sm:text-[12.5px] ${copyResult ? 'max-sm:hidden' : ''}`}>
              {statusLine}
            </span>
            {copyResult && (
              <span className={`text-xs sm:hidden ${copyState === 'failed' ? 'text-broken' : 'text-ink-3'}`}>{copyResult}</span>
            )}
          </div>
          {/* Announce the crawl's state once per change rather than on every page count, plus reaching the page limit,
              how a copy went, and filters that match nothing. */}
          <span role="status" className="sr-only">
            {announcing ? crawlState : ''}
          </span>
          <span role="status" className="sr-only">
            {copyResult ?? ''}
          </span>
          <span role="status" className="sr-only">
            {noMatchTitle}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {!rootFailed && (
            <>
              <SegmentedControl label="View" size="md" options={VIEW_OPTIONS} value={view} onChange={setView} className="max-sm:hidden" />
              <span aria-hidden="true" className={`${DIVIDER} max-sm:hidden`} />
            </>
          )}
          <CrawlActions onShare={handleShare} copyState={copyState} />
        </div>
      </div>

      {/* The sweep pauses whenever the crawl isn't running, so the faded line stops repainting. */}
      <span
        aria-hidden="true"
        className={`loader-sweep absolute inset-x-0 -bottom-px h-0.5 transition-opacity duration-700 ease-quart
          ${status === 'crawling' ? 'opacity-85' : 'opacity-0 [animation-play-state:paused]'}`}
      />
    </header>
  );
};
