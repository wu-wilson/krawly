import { CRAWL_LIMITS, isBeingChecked, isFixed, isHtml, isSlow } from './limits';
import { coversWholeSite, followsLinks, isInScope, leavesSection } from './scope';
import { hostOf, readableUrl } from './urlUtils';

import type { CrawlEdge, CrawlNode, CrawlStatus, RecheckProgress, ResourceType } from './types';

export type StatusTone = 'broken' | 'redirect' | 'ok' | 'muted';

export interface StatusDescription {
  code: number | null;
  reason: string;
  tone: StatusTone;
}

export interface FirstAndOthers {
  first: string;
  others: string | null;
}

const REASONS: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  203: 'Non-Authoritative Information',
  204: 'No Content',
  206: 'Partial Content',
  300: 'Multiple Choices',
  301: 'Moved Permanently',
  302: 'Found',
  303: 'See Other',
  304: 'Not Modified',
  307: 'Temporary Redirect',
  308: 'Permanent Redirect',
  400: 'Bad Request',
  401: 'Unauthorized',
  402: 'Payment Required',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  406: 'Not Acceptable',
  407: 'Proxy Authentication Required',
  408: 'Request Timeout',
  409: 'Conflict',
  410: 'Gone',
  411: 'Length Required',
  412: 'Precondition Failed',
  413: 'Content Too Large',
  414: 'URI Too Long',
  415: 'Unsupported Media Type',
  416: 'Range Not Satisfiable',
  418: 'I’m a Teapot',
  421: 'Misdirected Request',
  422: 'Unprocessable Content',
  425: 'Too Early',
  426: 'Upgrade Required',
  428: 'Precondition Required',
  429: 'Too Many Requests',
  431: 'Request Header Fields Too Large',
  451: 'Unavailable For Legal Reasons',
  500: 'Internal Server Error',
  501: 'Not Implemented',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
  505: 'HTTP Version Not Supported',
  508: 'Loop Detected',
  520: 'Unknown Error',
  521: 'Web Server Is Down',
  522: 'Connection Timed Out',
  523: 'Origin Is Unreachable',
  524: 'A Timeout Occurred',
  525: 'SSL Handshake Failed',
  526: 'Invalid SSL Certificate',
  999: 'Request Denied', // LinkedIn's own code for turning crawlers away
};

export const reasonPhrase = (code: number): string => {
  if (REASONS[code]) return REASONS[code];
  if (code >= 500) return 'Server Error';
  if (code >= 400) return 'Client Error';
  if (code >= 300) return 'Redirect';
  return 'Success';
};

interface FailureCopy {
  reason: string;
  explanation: string;
  krawlyAtFault?: boolean;
  redirectAtFault?: boolean;
  mayBeOnePage?: boolean;
}

export const explainFailure = (node: CrawlNode): string => {
  const failure = describeFailure(node.error);
  const failedPastRedirect = node.redirects.length > 0 && !failure.redirectAtFault && !failure.krawlyAtFault;
  return failedPastRedirect ? 'This address redirects somewhere Krawly couldn’t reach.' : failure.explanation;
};

export const describeFailure = (error: string | null): FailureCopy => {
  const message = (error ?? '').toLowerCase();
  const seconds = CRAWL_LIMITS.requestTimeoutMs / 1000;
  if (message.includes('timed out')) {
    return { reason: 'Timed out', explanation: `The site didn’t respond within ${seconds} seconds.`, mayBeOnePage: true };
  }
  if (message.includes('invalid address')) {
    return { reason: 'Invalid address', explanation: 'This isn’t a valid web address, so it can’t be opened.' };
  }
  if (message.includes('could not be resolved')) {
    return { reason: 'Unknown host', explanation: 'This address doesn’t exist, so Krawly couldn’t reach it.' };
  }
  if (message.includes('certificate')) {
    return { reason: 'Invalid certificate', explanation: 'The site’s security certificate isn’t valid, so Krawly didn’t connect.' };
  }
  if (message.includes('blocked range')) {
    return { reason: 'Private address', explanation: 'Krawly only checks public sites, so it didn’t connect to this private address.' };
  }
  if (message.includes('too many redirects')) {
    return {
      reason: 'Too many redirects',
      explanation: `This address redirects more than ${CRAWL_LIMITS.maxRedirects} times, so Krawly stopped following it.`,
      redirectAtFault: true,
    };
  }
  if (message.includes('credentials')) {
    return {
      reason: 'Bad redirect',
      explanation: 'This address redirects to one with a username or password, which Krawly doesn’t follow.',
      redirectAtFault: true,
    };
  }
  if (message.includes('invalid redirect')) {
    return {
      reason: 'Bad redirect',
      explanation: 'This address redirects somewhere that isn’t a valid web address.',
      redirectAtFault: true,
    };
  }
  if (message.includes('rate limit')) {
    return { reason: 'Rate limited', explanation: 'Krawly’s proxy is busy, so this page wasn’t checked.', krawlyAtFault: true };
  }
  if (message.includes('proxy unreachable')) {
    return { reason: 'Proxy unavailable', explanation: 'Krawly couldn’t reach its own proxy, so this page wasn’t checked.', krawlyAtFault: true };
  }
  if (message.startsWith('proxy')) {
    return { reason: 'Proxy error', explanation: 'Krawly’s proxy couldn’t handle this request, so this page wasn’t checked.', krawlyAtFault: true };
  }
  if (message.includes('krawly error')) {
    return {
      reason: 'Krawly error',
      explanation: 'Something went wrong in Krawly, so it couldn’t finish checking this page.',
      krawlyAtFault: true,
      mayBeOnePage: true,
    };
  }
  return { reason: 'Couldn’t connect', explanation: 'Krawly couldn’t get a response from this address.' };
};

export const toneForCode = (code: number): StatusTone => {
  if (code >= 400) return 'broken';
  if (code >= 300) return 'redirect';
  return 'ok';
};

export const describeStatus = (node: CrawlNode): StatusDescription => {
  if (isBeingChecked(node)) return { code: null, reason: 'Checking', tone: 'muted' };
  if (node.status === 'queued') return { code: null, reason: 'Waiting', tone: 'muted' };
  if (node.status === 'skipped') return { code: null, reason: 'Not checked', tone: 'muted' };
  if (node.status === 'blocked') return { code: null, reason: 'Blocked', tone: 'muted' };
  if (!node.httpStatus) {
    return { code: null, reason: describeFailure(node.error).reason, tone: 'broken' };
  }
  if (node.status === 'redirect') {
    const code = node.redirects[0]?.status ?? node.httpStatus;
    return { code, reason: reasonPhrase(code), tone: 'redirect' };
  }
  return { code: node.httpStatus, reason: reasonPhrase(node.httpStatus), tone: toneForCode(node.httpStatus) };
};

export const COULDNT_CHECK_AGAIN = { underStatus: 'Couldn’t check again', afterReason: ', couldn’t check again' } as const;

export const responseMs = (node: CrawlNode): number | null => (node.httpStatus && !isBeingChecked(node) ? node.responseTime : null);

export const explainNode = (node: CrawlNode, scopeUrl: string): string => {
  if (isBeingChecked(node)) return 'Krawly is checking this page now.';
  if (node.status === 'queued') return 'This page is waiting its turn to be checked.';
  if (node.status === 'skipped') return 'The crawl was stopped before Krawly checked this page.';
  if (node.status === 'blocked') {
    const subject = node.resourceType === 'page' ? 'page' : 'file';
    return `The site answered with a bot check, so Krawly couldn’t tell whether this ${subject} works.`;
  }

  const explanation = node.httpStatus ? explainAnswer(node, scopeUrl) : explainFailure(node);
  if (!node.keptEarlierResult || describeFailure(node.error).krawlyAtFault) return explanation;
  return `${explanation} This is the earlier result, because Krawly couldn’t check it again.`;
};

const explainAnswer = (node: CrawlNode, scopeUrl: string): string => {
  const isPage = node.resourceType === 'page';
  const scopeHost = hostOf(scopeUrl);
  const external = hostOf(node.url) !== scopeHost;
  const couldHaveLinks = followsLinks(node, scopeUrl);
  const fixed = isFixed(node);
  let sentence: string;

  if (node.status === 'broken') {
    sentence = couldHaveLinks
      ? 'This page returned an error, so Krawly couldn’t read any links on it.'
      : `This ${isPage ? 'link' : 'file'} returned an error.`;
  } else if (node.status === 'redirect') {
    const hops = node.redirects.length;
    const target = node.finalUrl ? displayPath(node.finalUrl, scopeHost) : 'another address';
    const subject = fixed ? 'This address works now. It' : 'This address';
    if (hops > 1) sentence = `${subject} redirects ${hops} times before landing on ${target}.`;
    else if (hops === 1) sentence = `${subject} redirects to ${target}.`;
    else if (node.headers?.location) sentence = 'This address answered with a redirect that Krawly doesn’t follow.';
    else sentence = 'This address answered with a redirect but didn’t say where to go.';
    const landedInScope = node.finalUrl !== null && isInScope(node.finalUrl, scopeUrl);
    if (fixed && couldHaveLinks && landedInScope && isHtml(node.contentType)) sentence += ' Krawly didn’t follow its links.';
  } else if (!isPage) {
    sentence = fixed
      ? 'This file works now. Krawly doesn’t read files for links.'
      : 'Krawly checked that this file loads. It doesn’t read files for links.';
  } else if (external) {
    sentence = fixed
      ? 'This page works now. It’s on another site, so Krawly didn’t follow its links.'
      : 'This page is on another site, so Krawly checked it without following its links.';
  } else if (!isInScope(node.url, scopeUrl)) {
    const section = sectionName(scopeUrl);
    sentence = fixed
      ? `This page works now. It’s outside ${section}, so Krawly didn’t follow its links.`
      : `This page is outside ${section}, so Krawly checked it without following its links.`;
  } else if (node.depth >= CRAWL_LIMITS.maxDepth) {
    sentence = fixed
      ? `This page works now. It’s ${clicksFromStart(node.depth)}, so Krawly didn’t read its links.`
      : `This page is ${clicksFromStart(node.depth)}, so Krawly checked it without reading its links.`;
  } else if (!isHtml(node.contentType)) {
    sentence = fixed
      ? 'This link works now. It loads a file rather than a web page, so there were no links to read.'
      : 'This link loads a file rather than a web page, so there were no links to read.';
  } else if (fixed) {
    sentence = 'This page works now. Krawly didn’t follow its links.';
  } else {
    sentence = `Krawly read this page and found ${plural(node.outbound.length, 'link')}.`;
  }

  if (isSlow(node) && node.responseTime !== null) {
    sentence += ` It took ${(node.responseTime / 1000).toFixed(1)} seconds to respond.`;
  }
  return sentence;
};

const TYPE_LABELS: Record<ResourceType, string> = {
  page: 'Page',
  script: 'Script',
  stylesheet: 'Stylesheet',
  image: 'Image',
  media: 'Media',
  font: 'Font',
  other: 'Other',
};

export const typeLabel = (type: ResourceType): string => TYPE_LABELS[type];

export const clicksFromStart = (depth: number): string => (depth === 0 ? 'Start page' : `${plural(depth, 'click')} from start`);

export const describeInbound = (node: CrawlNode, nodes: Map<string, CrawlNode>, scopeHost: string): FirstAndOthers | null => {
  if (node.inbound.length === 0) return null;
  const [firstId] = node.inbound;
  return {
    first: `Linked from ${displayPath(nodes.get(firstId)?.url ?? firstId, scopeHost)}`,
    others: othersAfterFirst(node.inbound.length),
  };
};

export const describeLinks = ({ words, linkCount }: CrawlEdge): FirstAndOthers | null =>
  words === null ? null : { first: `“${words}”`, others: othersAfterFirst(linkCount) };

const othersAfterFirst = (total: number): string | null => (total > 1 ? `and ${total - 1} more` : null);

export const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

export const crawlAnnouncement = (status: CrawlStatus, host: string, finished: string): string => {
  if (status === 'crawling') return `Crawling ${host}`;
  if (status === 'paused') return 'Crawl paused';
  return finished;
};

export const recheckAnnouncement = (status: CrawlStatus, sentence: string): string =>
  status === 'paused' ? 'Checking paused' : sentence;

export const mapSummary = (host: string, counts: { total: number; broken: number; redirects: number }): string =>
  `Crawl map of ${host} with ${plural(counts.total, 'page')}, ${counts.broken} broken and ${counts.redirects} redirecting`;

export const sectionSentence = (scopeUrl: string): string => `Only links inside ${sectionName(scopeUrl)} are followed in this crawl.`;

export const redirectSentence = (startUrl: string, landingUrl: string): string =>
  `${shortName(startUrl, hostOf(landingUrl))} redirects to ${landingName(landingUrl, startUrl)}, so this crawl follows links across the whole site.`;

const landingName = (landingUrl: string, startUrl: string): string => {
  const { hostname, pathname } = new URL(landingUrl);
  if (hostname !== hostOf(startUrl)) return hostname;
  return pathname === '/' ? 'the home page' : shortName(landingUrl, hostname);
};

export const limitSentence = (firstLeftOutUrl: string, scopeUrl: string): string => {
  const limit = `Krawly checks up to ${CRAWL_LIMITS.maxUrls} pages in one crawl`;
  if (coversWholeSite(scopeUrl)) return `${limit}, so pages further from your start page aren’t included.`;
  if (leavesSection(firstLeftOutUrl, scopeUrl)) return `${limit}, so some links that leave this section aren’t included.`;
  return `${limit}, so the rest of this section and links that leave it aren’t included.`;
};

type Stage = 'crawling' | 'paused' | 'stopped' | 'finished';

export const crawlSentence = (stage: Stage, pages: number, seconds: number): string => {
  if (stage === 'crawling') return `Crawling, ${plural(pages, 'page')} found`;
  if (stage === 'paused') return `Paused at ${plural(pages, 'page')}`;
  if (stage === 'stopped') return `Stopped at ${plural(pages, 'page')}`;
  return `Crawled ${plural(pages, 'page')} in ${seconds.toFixed(1)} seconds`;
};

export const CHECK_BROKEN_LABEL = 'Check broken again';

export const recheckSentence = (stage: Stage, { pages, answered, fixed, couldntCheck }: RecheckProgress): string => {
  if (stage === 'crawling') return `Checking ${plural(pages, 'page')} again`;
  if (stage === 'paused') return `Paused with ${answered} of ${plural(pages, 'page')} checked`;
  if (stage === 'stopped') {
    return answered === 0 ? 'Stopped before checking any pages' : `Stopped after checking ${answered} of ${plural(pages, 'page')}`;
  }
  if (couldntCheck === pages) return pages === 1 ? 'The page couldn’t be checked' : `${pages} pages couldn’t be checked`;
  const work = fixed === 1 ? 'works' : 'work';
  if (couldntCheck > 0) {
    const answers = fixed === 0 ? `${answered} still broken` : `${fixed} of ${pages} ${work}`;
    return `${answers}, ${couldntCheck} couldn’t be checked`;
  }
  if (fixed === 0) return pages === 1 ? 'The page is still broken' : `${pages} pages are still broken`;
  if (fixed === pages) {
    if (pages === 1) return '1 broken page now works';
    return pages === 2 ? 'Both broken pages now work' : `All ${pages} broken pages now work`;
  }
  return `${fixed} of ${pages} broken pages now ${work}`;
};

const MAX_SHORT_PATH_CHARS = 28;

export const shortPath = (path: string): string => {
  if (path.length <= MAX_SHORT_PATH_CHARS) return path;
  const segments = path.split('/').filter(Boolean);
  const short = segments.length > 1 ? `…/${segments[segments.length - 1]}` : path;
  const wholeChars = Array.from(short);
  return wholeChars.length <= MAX_SHORT_PATH_CHARS ? short : `${wholeChars.slice(0, MAX_SHORT_PATH_CHARS - 1).join('')}…`;
};

export const shortName = (url: string, scopeHost: string): string => {
  const { origin, pathname } = new URL(url);
  return shortPath(displayPath(`${origin}${pathname}`, scopeHost));
};

const sectionName = (scopeUrl: string): string => shortName(scopeUrl, hostOf(scopeUrl));

export const displayPath = (url: string, scopeHost: string): string => {
  try {
    const parsed = new URL(url);
    const path = readableUrl(`${parsed.pathname}${parsed.search}`);
    if (parsed.hostname !== scopeHost) return `${parsed.hostname}${path === '/' ? '' : path}`;
    return path === '/' ? parsed.hostname : path;
  } catch {
    return url;
  }
};
