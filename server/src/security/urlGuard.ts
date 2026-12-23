import { lookup } from 'dns';
import { isIP } from 'net';

import ipaddr from 'ipaddr.js';

import type { LookupFunction } from 'net';

/** Error raised when a URL or resolved address fails the SSRF guard. */
export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockedUrlError';
  }
}

// ipaddr.js calls a few reserved IPv6 forms, such as IPv4-compatible `::7f00:1`, unicast; public IPv6 lives in 2000::/3.
const GLOBAL_UNICAST_V6 = ipaddr.IPv6.parseCIDR('2000::/3');

/**
 * Check whether an IP is anything other than a regular public unicast address.
 * @param ip - IPv4 or IPv6 address
 * @returns True when the address must not be contacted (unparseable addresses included)
 */
const isBlockedIp = (ip: string): boolean => {
  try {
    const address = ipaddr.process(ip);
    if (address.range() !== 'unicast') return true;
    return address instanceof ipaddr.IPv6 && !address.match(GLOBAL_UNICAST_V6);
  } catch {
    return true;
  }
};

/**
 * Throw a `BlockedUrlError` before any network I/O when a URL carries credentials or names a non-public IP. Hostnames are
 * checked later, at connect time, by `guardedLookup`.
 * @param url - URL about to be requested
 */
export const assertSafeUrl = (url: URL): void => {
  // Fetch refuses credentials in a URL, and its error would echo them back.
  if (url.username || url.password) throw new BlockedUrlError('Credentials in URLs are not allowed');

  // `URL.hostname` keeps the brackets around IPv6 literals.
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) && isBlockedIp(hostname)) {
    throw new BlockedUrlError('Target address is in a blocked range');
  }
};

/**
 * Resolve a hostname for an outbound socket, refusing it when any of its addresses isn't public, since the socket may try
 * them all. Running at connect time means the address checked is the address dialed, so a hostname can't pass validation
 * and then re-resolve somewhere private.
 * @param hostname - Host to resolve
 * @param options - Lookup options from the socket
 * @param callback - Receives the address(es), or the reason the host was refused
 */
export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  // A lookup holds a pool thread until it answers. The npm scripts raise UV_THREADPOOL_SIZE because Node's default of 4
  // lets only two run at once, so a couple of dead hosts would hold up every other site until it timed out.
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) {
      callback(err, '');
      return;
    }
    if (addresses.length === 0) {
      callback(new BlockedUrlError('Hostname could not be resolved'), '');
      return;
    }
    if (addresses.some(({ address }) => isBlockedIp(address))) {
      callback(new BlockedUrlError('Target address is in a blocked range'), '');
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};
