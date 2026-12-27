import { useCallback, useRef } from 'react';

import { useCrawlStore } from '../store/crawlStore';

import { createCrawler } from '../engine/crawler';
import { rememberCrawl } from '../utils/recentCrawls';

const PROXY_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:3001';

interface UseCrawlReturn {
  startCrawl: (url: string) => void;
  clearCrawl: () => void;
}

export const useCrawl = (): UseCrawlReturn => {
  const teardownRef = useRef<(() => void) | null>(null);

  const teardown = useCallback(() => {
    teardownRef.current?.();
    teardownRef.current = null;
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
      onLimitReached: () => {
        if (alive) store.setLimitReached();
      },
      onComplete: () => {
        if (alive) store.completeCrawl();
      },
    });

    const unsubscribe = useCrawlStore.subscribe((state, prev) => {
      if (state.status === prev.status) return;
      if (state.status === 'paused') crawler.pause();
      else if (state.status === 'crawling') crawler.resume();
      else if (state.status === 'complete') crawler.stop();
    });

    teardownRef.current = () => {
      alive = false;
      crawler.stop();
      unsubscribe();
    };

    crawler.start(url);
  }, [teardown]);

  const clearCrawl = () => {
    teardown();
    useCrawlStore.getState().resetCrawl();
  };

  return { startCrawl, clearCrawl };
};
