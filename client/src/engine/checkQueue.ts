import { CRAWL_LIMITS } from './limits';

import type { RunControls } from './types';

interface QueuedCheck {
  level: number;
  run: (signal: AbortSignal) => Promise<void>;
  onDropped?: () => void;
}

interface CheckQueue extends RunControls {
  add: (check: QueuedCheck) => void;
  start: () => void;
}

export const createCheckQueue = (onComplete: () => void): CheckQueue => {
  let status: 'idle' | 'running' | 'paused' | 'done' = 'idle';
  const waiting: QueuedCheck[] = [];
  const abortController = new AbortController();
  let wakeQueue: (() => void) | null = null;

  const isDone = () => status === 'done';

  const processQueue = async (): Promise<void> => {
    const inFlightLevels = new Map<Promise<void>, number>();

    while (!isDone() && (waiting.length > 0 || inFlightLevels.size > 0)) {
      while (status === 'running' && inFlightLevels.size < CRAWL_LIMITS.maxConcurrent) {
        const next = waiting[0];
        if (!next) break;
        const lowerLevelInFlight = [...inFlightLevels.values()].some((level) => level < next.level);
        if (lowerLevelInFlight) break;
        waiting.shift();
        const task: Promise<void> = next.run(abortController.signal).finally(() => inFlightLevels.delete(task));
        inFlightLevels.set(task, next.level);
      }

      const wake = new Promise<void>((resolve) => {
        wakeQueue = resolve;
      });
      await Promise.race([...inFlightLevels.keys(), wake]);
      wakeQueue = null;
    }

    for (const check of waiting) check.onDropped?.();
    waiting.length = 0;

    if (!isDone()) {
      status = 'done';
      onComplete();
    }
  };

  return {
    add(check) {
      const nextLevelAt = waiting.findIndex(({ level }) => level > check.level);
      waiting.splice(nextLevelAt === -1 ? waiting.length : nextLevelAt, 0, check);
    },

    start() {
      if (status !== 'idle') return;
      status = 'running';
      void processQueue();
    },

    pause() {
      if (status === 'running') status = 'paused';
    },

    resume() {
      if (status !== 'paused') return;
      status = 'running';
      wakeQueue?.();
    },

    stop() {
      status = 'done';
      abortController.abort();
      wakeQueue?.();
    },
  };
};
