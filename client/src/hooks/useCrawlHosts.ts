import { selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { hostOf } from '../engine/urlUtils';

interface UseCrawlHostsReturn {
  host: string;
  scopeHost: string;
}

export const useCrawlHosts = (): UseCrawlHostsReturn => {
  const startUrl = useCrawlStore((s) => s.startUrl);
  const scopeUrl = useCrawlStore(selectScopeUrl);

  return { host: hostOf(startUrl ?? ''), scopeHost: hostOf(scopeUrl) };
};
