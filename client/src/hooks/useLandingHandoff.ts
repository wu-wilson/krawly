import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { DEFAULT_VIEW, useCrawlStore } from '../store/crawlStore';

import { prefersReducedMotion } from '../render/motion';
import { readUrlState } from '../utils/urlState';

const LANDING_FADE_MS = 200;

interface UseLandingHandoffReturn {
  showLanding: boolean;
  isTransitioning: boolean;
  draftAddress: string | undefined;
  startFromLanding: (url: string) => void;
  goHome: (address?: string) => void;
}

export const useLandingHandoff = (startCrawl: (url: string) => void, clearCrawl: () => void): UseLandingHandoffReturn => {
  const [sharedUrl] = useState(() => readUrlState().startUrl);
  const [showLanding, setShowLanding] = useState(sharedUrl === null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [draftAddress, setDraftAddress] = useState<string | undefined>(undefined);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoStartedRef = useRef(false);

  useLayoutEffect(() => {
    if (!sharedUrl || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startCrawl(sharedUrl);
  }, [sharedUrl, startCrawl]);

  useEffect(
    () => () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!showLanding) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [showLanding]);

  const startFromLanding = (url: string) => {
    if (fadeTimerRef.current) return;
    setIsTransitioning(!prefersReducedMotion());
    fadeTimerRef.current = setTimeout(() => {
      fadeTimerRef.current = null;
      setShowLanding(false);
      setIsTransitioning(false);
      setDraftAddress(undefined);
      startCrawl(url);
    }, LANDING_FADE_MS);
  };

  const goHome = (address?: string) => {
    clearCrawl();
    const { clearFilters, setView } = useCrawlStore.getState();
    clearFilters();
    setView(DEFAULT_VIEW);
    setDraftAddress(address);
    setShowLanding(true);
  };

  return { showLanding, isTransitioning, draftAddress, startFromLanding, goHome };
};
