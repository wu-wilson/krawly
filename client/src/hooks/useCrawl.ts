import { useCallback, useRef } from 'react';

import { selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { createCrawler } from '../engine/crawler';
import { createRechecker } from '../engine/rechecker';
import { rememberCrawl } from '../utils/recentCrawls';

import type { CrawlNode, RunControls } from '../engine/types';

const PROXY_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:3001';

interface UseCrawlReturn {
  startCrawl: (url: string) => void;
  recheck: (pages: CrawlNode[]) => void;
  clearCrawl: () => void;
}

export const useCrawl = (): UseCrawlReturn => {
  const teardownRef = useRef<(() => void) | null>(null);

  const teardown = useCallback(() => {
    teardownRef.current?.();
    teardownRef.current = null;
  }, []);

  const attach = useCallback((run: RunControls, closeGate: () => void) => {
    const unsubscribe = useCrawlStore.subscribe((state, prev) => {
      if (state.status === prev.status) return;
      if (state.status === 'paused') run.pause();
      else if (state.status === 'crawling') run.resume();
      else if (state.status === 'complete') run.stop();
    });

    teardownRef.current = () => {
      closeGate();
      run.stop();
      unsubscribe();
    };
  }, []);

  const startCrawl = useCallback((url: string) => {
    teardown();
    const startedAt = Date.now();
    const store = useCrawlStore.getState();
    store.beginCrawl(url);

    const { whileOpen, close } = createGate();
    const crawler = createCrawler(PROXY_URL, {
      onNodeDiscovered: whileOpen(store.addNode),
      onNodeUpdated: whileOpen(store.updateNode),
      onEdgeDiscovered: whileOpen(store.addEdge),
      onStartPageAnswered: whileOpen(() => rememberCrawl({ url, startedAt })),
      onLimitReached: whileOpen(store.setFirstLeftOut),
      onComplete: whileOpen(store.completeCrawl),
    });

    attach(crawler, close);
    crawler.start(url);
  }, [teardown, attach]);

  const recheck = useCallback((pages: CrawlNode[]) => {
    teardown();
    const store = useCrawlStore.getState();
    store.beginRecheck(pages.map((page) => page.id));

    const { whileOpen, close } = createGate();
    const rechecker = createRechecker(PROXY_URL, selectScopeUrl(store), {
      onNodeUpdated: whileOpen(store.updateNode),
      onComplete: whileOpen(store.completeCrawl),
    });

    attach(rechecker, close);
    rechecker.start(pages);
  }, [teardown, attach]);

  const clearCrawl = () => {
    teardown();
    useCrawlStore.getState().resetCrawl();
  };

  return { startCrawl, recheck, clearCrawl };
};

const createGate = () => {
  let open = true;
  const whileOpen = <Args extends unknown[]>(report: (...args: Args) => void) => (...args: Args): void => {
    if (open) report(...args);
  };
  const close = () => {
    open = false;
  };
  return { whileOpen, close };
};
