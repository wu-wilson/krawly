import React, { useState } from 'react';

import { CrawlFailed } from './components/App/CrawlFailed';
import { CrawlNotice } from './components/App/CrawlNotice';
import { FilterBar } from './components/App/FilterBar';
import { PhoneControls } from './components/App/PhoneControls';
import { TopBar } from './components/App/TopBar';
import { DetailPanel, PANEL_QUERY, PANEL_WIDTH, SHEET_HEIGHT } from './components/Detail/DetailPanel';
import { GraphView } from './components/Graph/GraphView';
import { LandingPage } from './components/Landing/LandingPage';
import { ReportView } from './components/Report/ReportView';

import { useCrawl } from './hooks/useCrawl';
import { DOUBLE_TAP } from './hooks/useCrawlMap';
import { useFocusFallback } from './hooks/useFocusFallback';
import { useLandingHandoff } from './hooks/useLandingHandoff';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useUrlSync } from './hooks/useUrlSync';
import { selectRootFailed, selectScopeUrl, useCrawlStore } from './store/crawlStore';
import { filterBroken } from './store/filters';

import { withoutAssumedScheme } from './engine/urlUtils';
import { ignoreSecondTapOnSomethingNew } from './utils/doubleTap';

export const App: React.FC = () => {
  const view = useCrawlStore((s) => s.view);
  const setView = useCrawlStore((s) => s.setView);
  const selectNode = useCrawlStore((s) => s.selectNode);
  const detailsOpen = useCrawlStore((s) => s.selectedNodeId !== null && s.view === 'graph');
  const startUrl = useCrawlStore((s) => s.startUrl);
  const rootFailed = useCrawlStore(selectRootFailed);
  const detailLayout = useMediaQuery(PANEL_QUERY) ? 'panel' : 'sheet';
  const { startCrawl, recheck, clearCrawl } = useCrawl();
  const { showLanding, isTransitioning, draftAddress, startFromLanding, goHome } = useLandingHandoff(startCrawl, clearCrawl);

  const mainRef = useFocusFallback();

  useUrlSync();

  const handleChangeAddress = () => {
    const { startUrl } = useCrawlStore.getState();
    goHome(startUrl ? withoutAssumedScheme(startUrl) : undefined);
  };

  const handleRetry = () => {
    const { startUrl } = useCrawlStore.getState();
    if (startUrl) startCrawl(startUrl);
  };

  const crawlFromHomePage = (address: string) => startCrawl(new URL('/', address).href);

  const handleCrawlWholeSite = () => crawlFromHomePage(selectScopeUrl(useCrawlStore.getState()));

  const handleCrawlWholeSiteInstead = () => {
    const { startUrl } = useCrawlStore.getState();
    if (startUrl) crawlFromHomePage(startUrl);
  };

  const handleCheckBroken = () => recheck(filterBroken(useCrawlStore.getState().nodes));

  const [focusRequest, setFocusRequest] = useState(0);
  const handleShowInGraph = (id: string, e: React.MouseEvent) => {
    const pressedWithPointer = e.detail > 0;
    if (pressedWithPointer) ignoreSecondTapOnSomethingNew(e.nativeEvent, DOUBLE_TAP);
    selectNode(id);
    setView('graph');
    setFocusRequest((n) => n + 1);
  };

  if (showLanding) {
    return <LandingPage onStartCrawl={startFromLanding} isTransitioning={isTransitioning} initialAddress={draftAddress} />;
  }

  const insetRight = detailsOpen && detailLayout === 'panel' ? PANEL_WIDTH : 0;
  const insetBottom = detailsOpen && detailLayout === 'sheet' ? SHEET_HEIGHT : 0;

  return (
    <div
      className="flex h-svh flex-col overflow-hidden bg-surface pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-[13px] @container"
    >
      <TopBar onHome={() => goHome()} onCheckBroken={handleCheckBroken} />
      {!rootFailed && (
        <>
          <div className="sm:hidden">
            <PhoneControls />
          </div>
          <div className="max-sm:hidden">
            <FilterBar />
          </div>
          <CrawlNotice onCrawlWholeSite={handleCrawlWholeSite} />
        </>
      )}
      <main ref={mainRef} tabIndex={-1} className="relative min-h-0 flex-1 overflow-hidden outline-none">
        {rootFailed ? (
          <CrawlFailed onRetry={handleRetry} onChangeAddress={handleChangeAddress} onCrawlWholeSite={handleCrawlWholeSiteInstead} />
        ) : (
          <>
            <div className={`absolute inset-0 ${view === 'graph' ? '' : 'invisible'}`}>
              <GraphView key={startUrl} insetRight={insetRight} insetBottom={insetBottom} active={view === 'graph'} />
            </div>
            <div className={`peer absolute inset-0 overflow-auto pb-[env(safe-area-inset-bottom)] outline-none ${view === 'report' ? '' : 'invisible'}`}>
              <ReportView active={view === 'report'} onShowInGraph={handleShowInGraph} />
            </div>
            <div className="pointer-events-none absolute inset-0 z-10 hidden outline-2 -outline-offset-2 outline-accent peer-focus-visible:block" />
            <div className={view === 'graph' ? undefined : 'hidden'}>
              <DetailPanel layout={detailLayout} focusRequest={focusRequest} onCheckAgain={recheck} />
            </div>
          </>
        )}
      </main>
    </div>
  );
};
