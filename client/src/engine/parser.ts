import { normalizeUrl } from './urlUtils';

import type { ResourceType } from './types';

interface ParsedLink {
  href: string;
  id: string;
  element: string;
  resourceType: ResourceType;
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

const resolveBase = (doc: Document, pageUrl: string): string => {
  const declaredBase = doc.querySelector('base[href]')?.getAttribute('href');
  if (!declaredBase) return pageUrl;
  try {
    return new URL(declaredBase, pageUrl).href;
  } catch {
    return pageUrl;
  }
};

export const parseLinks = (html: string, pageUrl: string): ParsedLink[] => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const base = resolveBase(doc, pageUrl);
  const seen = new Set<string>();
  const links: ParsedLink[] = [];

  const add = (rawUrl: string | null | undefined, element: string, resourceType: ResourceType) => {
    const trimmed = rawUrl?.trim();
    if (!trimmed) return;
    const pointsAtSamePage = trimmed.startsWith('#') && base === pageUrl;
    if (pointsAtSamePage) return;

    let resolved: URL;
    try {
      resolved = new URL(trimmed, base);
    } catch {
      return;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
    if (resolved.username || resolved.password) return;

    resolved.hash = '';
    const href = resolved.toString();
    const id = normalizeUrl(href);
    if (seen.has(id)) return;
    seen.add(id);
    links.push({ href, id, element, resourceType });
  };

  doc.querySelectorAll('a[href], area[href]').forEach((el) => add(el.getAttribute('href'), el.localName, 'page'));
  doc.querySelectorAll('script[src]').forEach((el) => add(el.getAttribute('src'), 'script', 'script'));

  doc.querySelectorAll('link[href]').forEach((el) => {
    const type = classifyLinkRel(el.getAttribute('rel') ?? '', el.getAttribute('as') ?? '');
    if (type) add(el.getAttribute('href'), 'link', type);
  });

  doc.querySelectorAll('img').forEach((el) => {
    add(el.getAttribute('src'), 'img', 'image');
    srcsetUrls(el.getAttribute('srcset') ?? '').forEach((url) => add(url, 'img', 'image'));
  });

  doc.querySelectorAll('form[action]').forEach((el) => {
    if ((el.getAttribute('method') ?? 'get').toLowerCase() === 'get') add(el.getAttribute('action'), 'form', 'page');
  });
  doc.querySelectorAll('iframe[src]').forEach((el) => add(el.getAttribute('src'), 'iframe', 'page'));

  doc.querySelectorAll('video').forEach((el) => {
    add(el.getAttribute('src'), 'video', 'media');
    add(el.getAttribute('poster'), 'video', 'image');
  });
  doc.querySelectorAll('audio[src]').forEach((el) => add(el.getAttribute('src'), 'audio', 'media'));
  doc.querySelectorAll('source[src]').forEach((el) => add(el.getAttribute('src'), 'source', 'media'));
  doc.querySelectorAll('source[srcset]').forEach((el) => {
    srcsetUrls(el.getAttribute('srcset') ?? '').forEach((url) => add(url, 'source', 'image'));
  });

  doc.querySelectorAll('meta[http-equiv="refresh" i]').forEach((el) => {
    const match = (el.getAttribute('content') ?? '').match(/^\s*[\d.]+\s*[;,\s]\s*(?:url\s*=\s*)?(['"]?)(.*)/is);
    if (!match) return;
    const [, quote, target] = match;
    add(quote ? target.split(quote)[0] : target, 'meta', 'page');
  });

  return links;
};
