import { withoutTagNumbers } from './tagNumbers';

const MAX_LENGTH = 200;
const VISIBLE_CHAR = /[^\s\p{C}\p{Z}]/u;

const PICTURES = 'img, svg, [role="img"]';
const NOT_ITS_TEXT = 'a, [hidden], script, style, noscript, title, desc, video, audio, canvas, iframe, object';
const SET_APART = `address, article, aside, blockquote, br, button, caption, center, dd, details, dialog, div, dl, dt, fieldset,
  figcaption, figure, footer, form, h1, h2, h3, h4, h5, h6, header, hgroup, hr, img, legend, li, main, menu, nav, ol, p, pre,
  search, section, summary, svg, table, tbody, td, tfoot, th, thead, tr, ul`;

const graphemes = new Intl.Segmenter();

const tidy = (raw: string | null | undefined): string | null => {
  const words = withoutTagNumbers(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!VISIBLE_CHAR.test(words)) return null;
  if (words.length <= MAX_LENGTH) return words;
  const wholeChars = Array.from(graphemes.segment(words.slice(0, MAX_LENGTH)), ({ segment }) => segment).slice(0, -1);
  return `${wholeChars.join('').trimEnd()}…`;
};

const shownText = (el: Element): string =>
  Array.from(el.childNodes, (node) => {
    if (node instanceof Text) return node.data;
    if (!(node instanceof Element) || node.matches(NOT_ITS_TEXT)) return '';
    return node.matches(SET_APART) ? ` ${shownText(node)} ` : shownText(node);
  }).join('');

const labelOf = (el: Element): string | null =>
  tidy(el.getAttribute('alt')) ??
  tidy(el.getAttribute('aria-label')) ??
  tidy(el.getAttribute('title')) ??
  tidy(el.querySelector(':scope > title')?.textContent);

const firstOf = (elements: Iterable<Element>, wordsOf: (el: Element) => string | null): string | null => {
  for (const el of elements) {
    const words = wordsOf(el);
    if (words) return words;
  }
  return null;
};

const wordsOf = (link: Element): string | null => {
  if (link.localName === 'a') return tidy(shownText(link)) ?? firstOf(link.querySelectorAll(PICTURES), labelOf) ?? labelOf(link);
  if (link.localName === 'source') return labelOf(link.closest('picture')?.querySelector('img') ?? link.closest('video, audio') ?? link);
  return labelOf(link);
};

export const firstWords = (links: Iterable<Element>): string | null => firstOf(links, wordsOf);
