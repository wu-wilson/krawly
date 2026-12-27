import { useEffect, useRef } from 'react';

import { useCrawlStore } from '../store/crawlStore';

export const useFocusFallback = (): React.RefObject<HTMLElement | null> => {
  const fallbackRef = useRef<HTMLElement>(null);

  useEffect(
    () =>
      useCrawlStore.subscribe((state, prev) => {
        if (state.nodes === prev.nodes) return;
        const focused = document.activeElement;
        const checkAfterRender = () => {
          if (!focused?.isConnected && document.activeElement === document.body) fallbackRef.current?.focus({ preventScroll: true });
        };
        setTimeout(checkAfterRender, 0);
      }),
    [],
  );

  return fallbackRef;
};
