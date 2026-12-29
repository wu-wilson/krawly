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
const COULDNT_CHECK: Partial<CrawlNode> = { recheck: 'failed', keptEarlierResult: true };

export const createRechecker = (proxyBaseUrl: string, scopeUrl: string, callbacks: RecheckerCallbacks): Rechecker => {
  const queue = createCheckQueue(callbacks.onComplete);

  const recheck = async (page: CrawlNode, signal: AbortSignal): Promise<void> => {
    callbacks.onNodeUpdated(page.id, { recheck: 'checking' });
    try {
      const { result, proxyFailed } = await checkPage(proxyBaseUrl, page, scopeUrl, signal);
      callbacks.onNodeUpdated(page.id, proxyFailed ? COULDNT_CHECK : { ...result, recheck: 'answered', keptEarlierResult: false });
    } catch (err: unknown) {
      if (signal.aborted) {
        callbacks.onNodeUpdated(page.id, STOPPED_BEFORE_ANSWER);
        return;
      }
      console.error('Krawly couldn’t check a page again', page.url, err);
      callbacks.onNodeUpdated(page.id, COULDNT_CHECK);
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
