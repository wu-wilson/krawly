import { CRAWL_LIMITS } from './limits';
import { isSameHost } from './urlUtils';

import type { CrawlNode } from './types';

type StartPage = Pick<CrawlNode, 'url' | 'redirects' | 'finalUrl'>;

const PAGE_FILE = /\.(?:[psx]?html?|php|aspx?|jspx?|cfm|cgi)$/i;

const segmentsOf = (url: string): string[] => new URL(url).pathname.split('/').filter(Boolean);

const sectionPath = (address: string): string => {
  const segments = segmentsOf(address);
  const isFile = PAGE_FILE.test(new URL(address).pathname);
  return `/${(isFile ? segments.slice(0, -1) : segments).join('/')}`;
};

const comparable = (segment: string): string => {
  try {
    return decodeURIComponent(segment).toLowerCase();
  } catch {
    return segment.toLowerCase();
  }
};

export const isInScope = (url: string, scopeUrl: string): boolean => {
  if (!isSameHost(url, scopeUrl)) return false;
  const segments = segmentsOf(url).map(comparable);
  return segmentsOf(scopeUrl).every((segment, i) => comparable(segment) === segments[i]);
};

export const crawlScope = ({ url, redirects, finalUrl }: StartPage): string => {
  const landingUrl = finalUrl ?? url;
  const scopeFrom = (address: string) => new URL(sectionPath(address), landingUrl).href;
  const firstOnLandingHost = redirects.find((hop) => isSameHost(hop.url, landingUrl))?.url ?? landingUrl;
  return [url, firstOnLandingHost].map(scopeFrom).find((scope) => isInScope(landingUrl, scope)) ?? scopeFrom(landingUrl);
};

export const coversWholeSite = (scopeUrl: string): boolean => !scopeUrl || segmentsOf(scopeUrl).length === 0;

export const redirectsToWholeSite = (startPage: StartPage): boolean => {
  const scopeAsTyped = crawlScope({ url: startPage.url, redirects: [], finalUrl: null });
  return !coversWholeSite(scopeAsTyped) && coversWholeSite(crawlScope(startPage));
};

export const leavesSection = (url: string, scopeUrl: string): boolean => !coversWholeSite(scopeUrl) && !isInScope(url, scopeUrl);

export const followsLinks = ({ url, resourceType, depth }: Pick<CrawlNode, 'url' | 'resourceType' | 'depth'>, scopeUrl: string): boolean =>
  resourceType === 'page' && depth < CRAWL_LIMITS.maxDepth && isInScope(url, scopeUrl);
