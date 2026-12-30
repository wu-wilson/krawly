const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'fbclid', 'gclid', 'mc_cid', 'mc_eid',
]);

const ENCODED_REPLACEMENT_CHAR = '%EF%BF%BD';
const ESCAPED_BYTE = /%[0-9a-f]{2}/gi;
const ENCODED_NON_ASCII = /(?:%[89a-f][0-9a-f])+/gi;
const INVISIBLE_CHARS = /[\p{C}\p{Z}]/gu;

export const HTTP_SCHEME = /^https?:\/\//i;

const ASSUMED_SCHEME = /^https:\/\//i;
const LONE_TRAILING_SLASH = /^((?:http:\/\/)?[^/?#]+)\/$/i;

export const withoutAssumedScheme = (url: string): string => url.replace(ASSUMED_SCHEME, '');

export const normalizeUrl = (url: string): string => {
  const parsed = new URL(url);
  parsed.hash = '';
  const params = [...parsed.searchParams]
    .filter(([key]) => !TRACKING_PARAMS.has(key))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const search = new URLSearchParams(params).toString();
  const mayHaveLostBytes = search.includes(ENCODED_REPLACEMENT_CHAR);
  if (!mayHaveLostBytes) parsed.search = search;

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }
  return parsed.toString().replace(ESCAPED_BYTE, (escaped) => escaped.toUpperCase());
};

export const toCrawlUrl = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const url = HTTP_SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const { hostname, username, password } = new URL(url);
    // Chrome escapes a space in a host, as in "my site.com", where other browsers refuse the address.
    if (username || password || hostname.includes('%')) return null;
    return hostname.includes('.') && !hostname.startsWith('.') && !hostname.endsWith('.') ? url : null;
  } catch {
    return null;
  }
};

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};

export const isSameHost = (url: string, baseUrl: string): boolean => {
  const host = hostOf(url);
  return host !== '' && host === hostOf(baseUrl);
};

export const readableUrl = (url: string): string =>
  url.replace(ENCODED_NON_ASCII, (escaped) => {
    try {
      return decodeURIComponent(escaped).replace(INVISIBLE_CHARS, encodeURIComponent);
    } catch {
      return escaped;
    }
  });

export const shortAddress = (url: string): string =>
  readableUrl(withoutAssumedScheme(url)).replace(LONE_TRAILING_SLASH, '$1');
