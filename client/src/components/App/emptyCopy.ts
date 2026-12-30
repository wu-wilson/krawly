import { SLOW_RESPONSE_MS } from '../../engine/limits';
import { describeFailure, describeStatus, explainFailure, plural, shortName } from '../../engine/statusText';
import { TYPE_NOUNS } from './options';

import type { CrawlNode } from '../../engine/types';
import type { EndReason } from '../../store/crawlStore';
import type { FilterState } from '../../store/filters';
import type { WholeSiteChance } from './wholeSiteChance';

interface EmptyCopy {
  title: string;
  body: string;
}

const STATUS_WORD: Record<Exclude<FilterState['statusFilter'], 'all'>, string> = {
  broken: 'broken',
  redirects: 'redirecting',
  slow: 'slow',
};

const GOOD_NEWS: Record<Exclude<FilterState['statusFilter'], 'all'>, EmptyCopy> = {
  broken: { title: 'No broken pages', body: 'Every page Krawly could check loaded without an error.' },
  redirects: { title: 'No redirects', body: 'No page Krawly checked redirected before it loaded.' },
  slow: { title: 'No slow pages', body: `Every page that loaded did so in under ${plural(SLOW_RESPONSE_MS / 1000, 'second')}.` },
};

export const noMatchCopy = ({ statusFilter, typeFilter, search }: FilterState, crawlEndReason: EndReason | null): EmptyCopy => {
  const query = search.trim();
  const type = TYPE_NOUNS[typeFilter];

  if (query) {
    const shown = statusFilter === 'all' ? type : `${STATUS_WORD[statusFilter]} ${type}`;
    return {
      title: `No ${shown} match “${query}”`,
      body:
        statusFilter === 'all' && typeFilter === 'all'
          ? 'Nothing Krawly found has that in its address. Clear the search to see every page.'
          : `None of the ${shown} Krawly found have that in their address. Clear the filters to see every page.`,
    };
  }
  if (statusFilter === 'all') return { title: `No ${type} found`, body: `Krawly hasn’t found any ${type} on this site.` };

  const goodNews =
    typeFilter === 'all'
      ? GOOD_NEWS[statusFilter]
      : {
          title: `No ${STATUS_WORD[statusFilter]} ${type}`,
          body: `None of the ${type} Krawly could check are ${STATUS_WORD[statusFilter]}.`,
        };
  if (crawlEndReason === 'finished') return goodNews;
  if (crawlEndReason === 'stopped') {
    return {
      title: `${goodNews.title} to show`,
      body: 'The crawl was stopped before Krawly checked every page, so there could be some it missed.',
    };
  }
  return { title: `${goodNews.title} yet`, body: 'Krawly hasn’t checked every page, so there could still be some to find.' };
};

const NEXT_STEP: Record<WholeSiteChance, string> = {
  none: 'Check the address, or try again in a moment.',
  unsure: 'Try again in a moment, or crawl the whole site in case it’s only this page.',
  good: 'Check the address, or crawl the whole site instead.',
};

export const rootFailedCopy = (root: CrawlNode, host: string, chance: WholeSiteChance): EmptyCopy => {
  if (root.status === 'blocked') {
    const nextStep = chance === 'none' ? 'Try again in a moment, or start from a different address.' : NEXT_STEP[chance];
    return {
      title: `${host} blocked Krawly`,
      body: `The site answered with a bot check, so Krawly couldn’t read the start page and there’s nothing to map. ${nextStep}`,
    };
  }
  const whatFailed = chance === 'none' ? host : shortName(root.url, host);
  const { code, reason } = describeStatus(root);
  if (code) {
    return {
      title: `${whatFailed} returned ${code} ${reason}`,
      body: `Krawly couldn’t read any links on the start page, so there’s nothing to map. ${NEXT_STEP[chance]}`,
    };
  }
  const explanation = explainFailure(root);
  if (describeFailure(root.error).krawlyAtFault) {
    const nextStep = chance === 'none' ? 'Try again in a moment.' : NEXT_STEP[chance];
    return { title: `Krawly couldn’t check ${whatFailed}`, body: `${explanation} ${nextStep}` };
  }
  return { title: `Krawly couldn’t reach ${whatFailed}`, body: `${explanation} ${NEXT_STEP[chance]}` };
};
