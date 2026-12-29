import { coversWholeSite } from '../../engine/scope';
import { describeFailure } from '../../engine/statusText';
import { isSameHost } from '../../engine/urlUtils';

import type { CrawlNode } from '../../engine/types';

export type WholeSiteChance = 'none' | 'unsure' | 'good';

const triedHomePage = ({ url, finalUrl }: CrawlNode): boolean =>
  coversWholeSite(url) || (finalUrl !== null && isSameHost(finalUrl, url) && coversWholeSite(finalUrl));

export const wholeSiteChance = (failedRoot: CrawlNode): WholeSiteChance => {
  const { status, httpStatus, redirects, error } = failedRoot;
  if (triedHomePage(failedRoot)) return 'none';
  if (status === 'blocked') return 'unsure';
  if (httpStatus) return httpStatus === 429 || httpStatus >= 500 ? 'unsure' : 'good';
  if (redirects.length > 0) return 'good';
  return describeFailure(error).mayBeOnePage ? 'unsure' : 'none';
};
