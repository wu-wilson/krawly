const UNGUESSABLE_ATTRIBUTE = `_${Math.random().toString(36).slice(2, 5)}`;
const NUMBER = new RegExp(` ${UNGUESSABLE_ATTRIBUTE}=\\d+`, 'g');
const TAG_WITH_LINKS = /<(?:a|area|audio|form|iframe|image|img|link|meta|script|source|video)(?=[\t\n\f\r ])/gi;

export const numberTags = (html: string): string => {
  let count = 0;
  return html.replace(TAG_WITH_LINKS, (tag) => `${tag} ${UNGUESSABLE_ATTRIBUTE}=${count++}`);
};

export const withoutTagNumbers = (text: string): string => text.replace(NUMBER, '');

export const countTags = (elements: Iterable<Element>): number =>
  new Set(Array.from(elements, (el) => el.getAttribute(UNGUESSABLE_ATTRIBUTE) ?? el)).size;
