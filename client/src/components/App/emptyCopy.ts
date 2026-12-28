import { SLOW_RESPONSE_MS } from '../../engine/limits';
import { describeFailure, describeStatus, explainFailure, plural } from '../../engine/statusText';
import { TYPE_NOUNS } from './options';

import type { CrawlNode } from '../../engine/types';
import type { FilterState } from '../../store/filters';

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

export const noMatchCopy = ({ statusFilter, typeFilter, search }: FilterState): EmptyCopy => {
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
  if (typeFilter === 'all') return GOOD_NEWS[statusFilter];
  return {
    title: `No ${STATUS_WORD[statusFilter]} ${type}`,
    body: `None of the ${type} Krawly could check are ${STATUS_WORD[statusFilter]}.`,
  };
};

export const rootFailedCopy = (root: CrawlNode, host: string): EmptyCopy => {
  if (root.status === 'blocked') {
    return {
      title: `${host} blocked Krawly`,
      body: 'The site answered with a bot check, so Krawly couldn’t read the start page and there’s nothing to map. Try again in a moment, or start from a different address.',
    };
  }
  const { code, reason } = describeStatus(root);
  if (code) {
    return {
      title: `${host} returned ${code} ${reason}`,
      body: 'Krawly couldn’t read any links on the start page, so there’s nothing to map. Check the address, or try again in a moment.',
    };
  }
  const explanation = explainFailure(root);
  if (describeFailure(root.error).proxyAtFault) return { title: `Krawly couldn’t check ${host}`, body: `${explanation} Try again in a moment.` };
  return { title: `Krawly couldn’t reach ${host}`, body: `${explanation} Check the address, or try again in a moment.` };
};
