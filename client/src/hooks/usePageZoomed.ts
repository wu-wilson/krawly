import { useSyncExternalStore } from 'react';

const NOTICEABLE_ZOOM = 1.01;

const subscribe = (onChange: () => void): (() => void) => {
  window.visualViewport?.addEventListener('resize', onChange);
  return () => window.visualViewport?.removeEventListener('resize', onChange);
};

export const isPageZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > NOTICEABLE_ZOOM;

export const usePageZoomed = (): boolean => useSyncExternalStore(subscribe, isPageZoomed);
