import { useEffect, useRef } from 'react';

import { MAX_STEP_MS } from '../render/motion';

interface FrameLoopOptions {
  enabled: boolean;
  minFrameMs?: number;
  rootMargin?: string;
}

export const useFrameLoop = (
  targetRef: React.RefObject<Element | null>,
  onFrame: (stepMs: number) => void,
  { enabled, minFrameMs = 0, rootMargin = '0px' }: FrameLoopOptions,
): void => {
  const onFrameRef = useRef(onFrame);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    const target = targetRef.current;
    if (!enabled || !target) return;

    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (last && now - last < minFrameMs) return;
      const step = last ? Math.min(now - last, MAX_STEP_MS) : 0;
      last = now;
      onFrameRef.current(step);
    };

    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const latestEntry = entries[entries.length - 1];
        if (latestEntry.isIntersecting) start();
        else stop();
      },
      { rootMargin },
    );
    observer.observe(target);

    return () => {
      observer.disconnect();
      stop();
    };
  }, [targetRef, enabled, minFrameMs, rootMargin]);
};
