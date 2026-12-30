import { normalizeUrl } from './urlUtils';

import type { ResourceType } from './types';

export interface ParsedLink {
  href: string;
  id: string;
  resourceType: ResourceType;
  elements: Set<Element>;
  count: number;
}

const PRELOAD_TYPES: Record<string, ResourceType> = {
  script: 'script',
  style: 'stylesheet',
  image: 'image',
  font: 'font',
};

const classifyLinkRel = (rel: string, as: string): ResourceType | null => {
  const rels = rel.toLowerCase().split(/\s+/);
  if (rels.includes('stylesheet')) return 'stylesheet';
  if (rels.some((r) => r === 'icon' || r === 'apple-touch-icon' || r === 'mask-icon')) return 'image';
  if (rels.includes('modulepreload')) return 'script';
  if (rels.includes('preload')) return PRELOAD_TYPES[as.toLowerCase()] ?? 'other';
  if (rels.includes('manifest')) return 'other';
  return null;
};

const LEADING_SPACES_AND_CONTROLS = /^[\0- ]+/;
const LINEAR_TIME_SRCSET_CANDIDATE = /([^\t\n\f\r ,](?:[^\t\n\f\r ]*[^\t\n\f\r ,])?)(?:[\t\n\f\r ][^,]*)?/g;
const REFRESH_TARGET = /^[\t\n\f\r ]*[\d.]+[\t\n\f\r ]*[;,\t\n\f\r ][\t\n\f\r ]*(?:url[\t\n\f\r ]*=[\t\n\f\r ]*)?(['"]?)(.*)/is;

const srcsetUrls = (srcset: string): string[] =>
  Array.from(srcset.matchAll(LINEAR_TIME_SRCSET_CANDIDATE), (match) => match[1]);

const A_TAG_NAME = /<(\/?)a(?=[\s/>])/gi;

const CLOUDFLARE_EMAIL_PATH = '/cdn-cgi/l/email-protection';

const readWithoutOverrides = <T>(html: string, read: (doc: Document) => T): T => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const strip = (attribute: string, selector: string) =>
    Document.prototype.querySelectorAll.call(doc, selector).forEach((el) => Element.prototype.removeAttribute.call(el, attribute));
  strip('name', '[name]');
  strip('id', 'button, fieldset, img, input, object, output, select, textarea');
  try {
    return read(doc);
  } finally {
    doc.replaceChildren();
  }
};

const resolveBase = (doc: Document, pageUrl: string): string => {
  const declaredBase = doc.querySelector('base[href]')?.getAttribute('href');
  if (!declaredBase) return pageUrl;
  try {
    return new URL(declaredBase, pageUrl).href;
  } catch {
    return pageUrl;
  }
};

const resolveLink = (rawUrl: string | null, base: string, pageUrl: string): Pick<ParsedLink, 'href' | 'id'> | null => {
  const address = rawUrl?.replace(LEADING_SPACES_AND_CONTROLS, '');
  if (!address) return null;
  const pointsAtSamePage = address.startsWith('#') && base === pageUrl;
  if (pointsAtSamePage) return null;

  let resolved: URL;
  try {
    resolved = new URL(address, base);
  } catch {
    return null;
  }
  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
  if (resolved.username || resolved.password) return null;
  if (resolved.pathname === CLOUDFLARE_EMAIL_PATH) return null;

  resolved.hash = '';
  const href = resolved.toString();
  return { href, id: normalizeUrl(href) };
};

const countATags = (html: string, base: string, pageUrl: string): Map<string, number> =>
  readWithoutOverrides(html.replace(A_TAG_NAME, '<$1param'), (doc) => {
    const counts = new Map<string, number>();
    doc.querySelectorAll('param[href]').forEach((el) => {
      const address = resolveLink(el.getAttribute('href'), base, pageUrl);
      if (address && !el.closest('selectedcontent')) counts.set(address.id, (counts.get(address.id) ?? 0) + 1);
    });
    return counts;
  });

const findLinks = (doc: Document, html: string, pageUrl: string): ParsedLink[] => {
  const base = resolveBase(doc, pageUrl);
  const links = new Map<string, Omit<ParsedLink, 'count'>>();

  const add = (el: Element, rawUrl: string | null, resourceType: ResourceType) => {
    const address = resolveLink(rawUrl, base, pageUrl);
    if (!address) return;
    const known = links.get(address.id);
    if (known) known.elements.add(el);
    else links.set(address.id, { ...address, resourceType, elements: new Set([el]) });
  };

  doc.querySelectorAll('a[href], area[href]').forEach((el) => add(el, el.getAttribute('href'), 'page'));
  doc.querySelectorAll('script[src]').forEach((el) => add(el, el.getAttribute('src'), 'script'));

  doc.querySelectorAll('link[href]').forEach((el) => {
    const type = classifyLinkRel(el.getAttribute('rel') ?? '', el.getAttribute('as') ?? '');
    if (type) add(el, el.getAttribute('href'), type);
  });

  doc.querySelectorAll('img').forEach((el) => {
    add(el, el.getAttribute('src'), 'image');
    srcsetUrls(el.getAttribute('srcset') ?? '').forEach((url) => add(el, url, 'image'));
  });

  doc.querySelectorAll('form[action]').forEach((el) => {
    if ((el.getAttribute('method') ?? 'get').toLowerCase() === 'get') add(el, el.getAttribute('action'), 'page');
  });
  doc.querySelectorAll('iframe[src]').forEach((el) => add(el, el.getAttribute('src'), 'page'));

  doc.querySelectorAll('video').forEach((el) => {
    add(el, el.getAttribute('src'), 'media');
    add(el, el.getAttribute('poster'), 'image');
  });
  doc.querySelectorAll('audio[src]').forEach((el) => add(el, el.getAttribute('src'), 'media'));
  doc.querySelectorAll('source[src]').forEach((el) => add(el, el.getAttribute('src'), 'media'));
  doc.querySelectorAll('source[srcset]').forEach((el) => {
    srcsetUrls(el.getAttribute('srcset') ?? '').forEach((url) => add(el, url, 'image'));
  });

  doc.querySelectorAll('meta[http-equiv="refresh" i]').forEach((el) => {
    const match = (el.getAttribute('content') ?? '').match(REFRESH_TARGET);
    if (!match) return;
    const [, quote, target] = match;
    add(el, quote ? target.split(quote)[0] : target, 'page');
  });

  const aTagCounts = countATags(html, base, pageUrl);
  return Array.from(links.values(), (link) => {
    const others = Array.from(link.elements).filter((el) => el.localName !== 'a' && !el.closest('selectedcontent'));
    return { ...link, count: (aTagCounts.get(link.id) ?? 0) + others.length || link.elements.size };
  });
};

export const parseLinks = (html: string, pageUrl: string, read: (links: ParsedLink[]) => void): void =>
  readWithoutOverrides(html, (doc) => read(findLinks(doc, html, pageUrl)));
