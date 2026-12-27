import { isSameHost, toCrawlUrl } from '../engine/urlUtils';

interface RecentCrawl {
  url: string;
  startedAt: number;
}

const STORAGE_KEY = 'krawly:recent-crawls';
const MAX_RECENT_CRAWLS = 5;

const readStorage = (): unknown => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
};

const toRecentCrawl = (entry: unknown): RecentCrawl | null => {
  if (typeof entry !== 'object' || entry === null) return null;
  if (!('url' in entry) || typeof entry.url !== 'string') return null;
  if (!('startedAt' in entry) || typeof entry.startedAt !== 'number') return null;
  const url = toCrawlUrl(entry.url);
  const startedInPast = entry.startedAt > 0 && entry.startedAt <= Date.now();
  return url && startedInPast ? { url, startedAt: entry.startedAt } : null;
};

const newestPerSite = (crawls: RecentCrawl[]): RecentCrawl[] => {
  const newest: RecentCrawl[] = [];
  for (const crawl of [...crawls].sort((a, b) => b.startedAt - a.startedAt)) {
    if (newest.length === MAX_RECENT_CRAWLS) break;
    if (!newest.some(({ url }) => isSameHost(url, crawl.url))) newest.push(crawl);
  }
  return newest;
};

const readRecentCrawls = (): RecentCrawl[] => {
  const saved = readStorage();
  if (!Array.isArray(saved)) return [];
  return newestPerSite(saved.map(toRecentCrawl).filter((crawl) => crawl !== null));
};

const writeUnlessBlockedOrFull = (crawls: RecentCrawl[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(crawls));
  } catch {}
};

export const rememberCrawl = (crawl: RecentCrawl): void =>
  writeUnlessBlockedOrFull(newestPerSite([crawl, ...readRecentCrawls()]));
