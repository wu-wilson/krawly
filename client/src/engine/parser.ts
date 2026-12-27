import { numberTags, withoutTagNumbers } from './tagNumbers';
import { normalizeUrl } from './urlUtils';

import type { ResourceType } from './types';

interface LinkAddress {
  href: string;
  id: string;
}

interface ParsedLink extends LinkAddress {
  resourceType: ResourceType;
  elements: Set<Element>;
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

const LINEAR_TIME_SRCSET_CANDIDATE = /([^\s,](?:\S*[^\s,])?)(?:\s[^,]*)?/g;

const srcsetUrls = (srcset: string): string[] =>
  Array.from(srcset.matchAll(LINEAR_TIME_SRCSET_CANDIDATE), (match) => match[1]);

const parseWithoutOverrides = (html: string): Document => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const strip = (attribute: string, selector: string) =>
    Document.prototype.querySelectorAll.call(doc, selector).forEach((el) => Element.prototype.removeAttribute.call(el, attribute));
  strip('name', '[name]');
  strip('id', 'button, fieldset, img, input, object, output, select, textarea');
  return doc;
};

const resolveBase = (doc: Document, pageUrl: string): string => {
  const declaredBase = doc.querySelector('base[href]')?.getAttribute('href');
  if (!declaredBase) return pageUrl;
  try {
    return new URL(withoutTagNumbers(declaredBase), pageUrl).href;
  } catch {
    return pageUrl;
  }
};

const resolveLink = (rawUrl: string | null, base: string, pageUrl: string): LinkAddress | null => {
  const trimmed = rawUrl && withoutTagNumbers(rawUrl).trim();
  if (!trimmed) return null;
  const pointsAtSamePage = trimmed.startsWith('#') && base === pageUrl;
  if (pointsAtSamePage) return null;

  let resolved: URL;
  try {
    resolved = new URL(trimmed, base);
  } catch {
    return null;
  }
  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
  if (resolved.username || resolved.password) return null;

  resolved.hash = '';
  const href = resolved.toString();
  return { href, id: normalizeUrl(href) };
};

export const parseLinks = (html: string, pageUrl: string): ParsedLink[] => {
  const doc = parseWithoutOverrides(numberTags(html));
  const base = resolveBase(doc, pageUrl);
  const links = new Map<string, ParsedLink>();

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
    const match = (el.getAttribute('content') ?? '').match(/^\s*[\d.]+\s*[;,\s]\s*(?:url\s*=\s*)?(['"]?)(.*)/is);
    if (!match) return;
    const [, quote, target] = match;
    add(el, quote ? target.split(quote)[0] : target, 'page');
  });

  return Array.from(links.values());
};
