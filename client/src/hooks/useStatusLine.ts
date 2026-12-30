import { useShallow } from 'zustand/react/shallow';

import { selectRecheck, selectRoot, selectRootFailed, useCrawlStore } from '../store/crawlStore';

import { crawlSentence, describeStatus, recheckSentence } from '../engine/statusText';

export const useStatusLine = (): string => {
  const status = useCrawlStore((s) => s.status);
  const total = useCrawlStore((s) => s.stats.total);
  const root = useCrawlStore(selectRoot);
  const rootFailed = useCrawlStore(selectRootFailed);
  const startTime = useCrawlStore((s) => s.startTime);
  const endTime = useCrawlStore((s) => s.endTime);
  const pausedMs = useCrawlStore((s) => s.pausedMs);
  const endReason = useCrawlStore((s) => s.endReason);
  const recheck = useCrawlStore(useShallow(selectRecheck));

  if (status === 'idle') return '';
  const stopped = recheck ? recheck.answered + recheck.couldntCheck < recheck.pages : endReason === 'stopped';
  const ending = stopped ? 'stopped' : 'finished';
  const stage = status === 'complete' ? ending : status;
  if (recheck) return recheckSentence(stage, recheck);
  if (rootFailed && root) {
    const { code, reason } = describeStatus(root);
    return code ? `${code} ${reason}` : reason;
  }
  const seconds = startTime && endTime ? Math.max(0, (endTime - startTime - pausedMs) / 1000) : 0;
  return crawlSentence(stage, total, seconds);
};
