import { createCheckQueue } from './checkQueue';
import { checkPage } from './pageCheck';

import type { CrawlNode } from './types';

interface RecheckerCallbacks {
  onNodeUpdated: (id: string, updates: Partial<CrawlNode>) => void;
  onComplete: () => void;
}

interface Rechecker {
  start: (pages: CrawlNode[]) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

const STOPPED_BEFORE_ANSWER: Partial<CrawlNode> = { recheck: undefined };

export const createRechecker = (proxyBaseUrl: string, scopeUrl: string, callbacks: RecheckerCallbacks): Rechecker => {
  const queue = createCheckQueue(callbacks.onComplete);

  const recheck = async (page: CrawlNode, signal: AbortSignal): Promise<void> => {
    callbacks.onNodeUpdated(page.id, { recheck: 'checking' });
    try {
      const { result, proxyFailed } = await checkPage(proxyBaseUrl, page, scopeUrl, signal);
      callbacks.onNodeUpdated(
        page.id,
        proxyFailed ? { recheck: 'proxyFailed', keptEarlierResult: true } : { ...result, recheck: 'answered', keptEarlierResult: false },
      );
    } catch {
      callbacks.onNodeUpdated(page.id, STOPPED_BEFORE_ANSWER);
    }
  };

  return {
    start(pages) {
      for (const page of pages) queue.add({ level: 0, run: (signal) => recheck(page, signal) });
      queue.start();
    },
    pause: queue.pause,
    resume: queue.resume,
    stop: queue.stop,
  };
};
