import { lookup } from 'dns';
import { isIP } from 'net';

import ipaddr from 'ipaddr.js';

import type { LookupFunction } from 'net';

export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockedUrlError';
  }
}

// ipaddr.js calls a few reserved IPv6 forms, such as IPv4-compatible `::7f00:1`, unicast; public IPv6 lives in 2000::/3.
const GLOBAL_UNICAST_V6 = ipaddr.IPv6.parseCIDR('2000::/3');

const isBlockedIp = (ip: string): boolean => {
  try {
    const address = ipaddr.process(ip);
    if (address.range() !== 'unicast') return true;
    return address instanceof ipaddr.IPv6 && !address.match(GLOBAL_UNICAST_V6);
  } catch {
    return true;
  }
};

export const assertNoCredentials = (url: URL): void => {
  if (url.username || url.password) throw new BlockedUrlError('Credentials in URLs are not allowed');
};

export const assertIpLiteralIsPublic = (url: URL): void => {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) && isBlockedIp(hostname)) {
    throw new BlockedUrlError('Target address is in a blocked range');
  }
};

export const lookupPublicAddressesOnly: LookupFunction = (hostname, options, callback) => {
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
