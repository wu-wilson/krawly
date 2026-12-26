import { selectRoot, useCrawlStore } from '../store/crawlStore';

import { hostOf } from '../engine/urlUtils';

interface UseCrawlHostsReturn {
  host: string;
  scopeHost: string;
}

export const useCrawlHosts = (): UseCrawlHostsReturn => {
  const startUrl = useCrawlStore((s) => s.startUrl);
  const finalUrl = useCrawlStore((s) => selectRoot(s)?.finalUrl ?? null);
  const host = hostOf(startUrl ?? '');

  return { host, scopeHost: hostOf(finalUrl ?? '') || host };
};
