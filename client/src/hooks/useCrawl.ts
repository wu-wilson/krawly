import { useCallback, useRef } from 'react';

import { selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { createCrawler } from '../engine/crawler';
import { createRechecker } from '../engine/rechecker';
import { rememberCrawl } from '../utils/recentCrawls';

import type { CrawlNode } from '../engine/types';

const PROXY_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:3001';

interface Run {
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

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

  const attach = useCallback((run: Run, ignoreLateAnswers: () => void) => {
    const unsubscribe = useCrawlStore.subscribe((state, prev) => {
      if (state.status === prev.status) return;
      if (state.status === 'paused') run.pause();
      else if (state.status === 'crawling') run.resume();
      else if (state.status === 'complete') run.stop();
    });

    teardownRef.current = () => {
      ignoreLateAnswers();
      run.stop();
      unsubscribe();
    };
  }, []);

  const startCrawl = useCallback((url: string) => {
    teardown();
    const startedAt = Date.now();
    const store = useCrawlStore.getState();
    store.beginCrawl(url);

    let alive = true;
    const crawler = createCrawler(PROXY_URL, {
      onNodeDiscovered: (node) => {
        if (alive) store.addNode(node);
      },
      onNodeUpdated: (id, updates) => {
        if (alive) store.updateNode(id, updates);
      },
      onEdgeDiscovered: (edge) => {
        if (alive) store.addEdge(edge);
      },
      onStartPageAnswered: () => {
        if (alive) rememberCrawl({ url, startedAt });
      },
      onLimitReached: (firstLeftOutUrl) => {
        if (alive) store.setFirstLeftOut(firstLeftOutUrl);
      },
      onComplete: () => {
        if (alive) store.completeCrawl();
      },
    });

    attach(crawler, () => {
      alive = false;
    });
    crawler.start(url);
  }, [teardown, attach]);

  const recheck = useCallback((pages: CrawlNode[]) => {
    teardown();
    const store = useCrawlStore.getState();
    store.beginRecheck(pages.map((page) => page.id));

    let alive = true;
    const rechecker = createRechecker(PROXY_URL, selectScopeUrl(store), {
      onNodeUpdated: (id, updates) => {
        if (alive) store.updateNode(id, updates);
      },
      onComplete: () => {
        if (alive) store.completeCrawl();
      },
    });

    attach(rechecker, () => {
      alive = false;
    });
    rechecker.start(pages);
  }, [teardown, attach]);

  const clearCrawl = () => {
    teardown();
    useCrawlStore.getState().resetCrawl();
  };

  return { startCrawl, recheck, clearCrawl };
};
