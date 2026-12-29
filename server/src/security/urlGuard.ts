import { AsyncLocalStorage } from 'async_hooks';
import { BADNAME, NODATA, NOTFOUND, Resolver } from 'dns/promises';
import { isIP } from 'net';

import ipaddr from 'ipaddr.js';

import type { LookupAddress } from 'dns';
import type { LookupFunction } from 'net';

const LOOKUP_TIMEOUT_MS = 2000;
const LOOKUP_TRIES = 2;
const LOCALHOST_NAME = /(^|\.)localhost\.?$/;
const NO_SUCH_HOST = new Set<string | undefined>([BADNAME, NODATA, NOTFOUND]);

export class SiteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SiteError';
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
  if (url.username || url.password) throw new SiteError('Credentials in URLs are not allowed');
};

export const assertIpLiteralIsPublic = (url: URL): void => {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) && isBlockedIp(hostname)) {
    throw new SiteError('Target address is in a blocked range');
  }
};

export const lookupSignal = new AsyncLocalStorage<AbortSignal>();

const withFamily = (family: number) => (ips: string[]): LookupAddress[] => ips.map((address) => ({ address, family }));

const resolveHostname = async (hostname: string): Promise<LookupAddress[]> => {
  if (LOCALHOST_NAME.test(hostname)) return [{ address: '127.0.0.1', family: 4 }];

  const resolver = new Resolver({ timeout: LOOKUP_TIMEOUT_MS, tries: LOOKUP_TRIES });
  lookupSignal.getStore()?.addEventListener('abort', () => resolver.cancel(), { once: true });
  const answers = await Promise.allSettled([
    resolver.resolve4(hostname).then(withFamily(4)),
    resolver.resolve6(hostname).then(withFamily(6)),
  ]);

  const addresses = answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
  if (addresses.length > 0) return addresses;

  const failures: NodeJS.ErrnoException[] = answers.flatMap((answer) => (answer.status === 'rejected' ? [answer.reason] : []));
  throw failures.find(({ code }) => !NO_SUCH_HOST.has(code)) ?? new SiteError('Hostname could not be resolved');
};

const resolvePublicHostname = async (hostname: string): Promise<LookupAddress[]> => {
  const addresses = await resolveHostname(hostname);
  if (addresses.some(({ address }) => isBlockedIp(address))) throw new SiteError('Target address is in a blocked range');
  return addresses;
};

export const lookupPublicAddressesOnly: LookupFunction = (hostname, options, callback) => {
  resolvePublicHostname(hostname).then(
    (addresses) => {
      if (options.all) callback(null, addresses);
      else callback(null, addresses[0].address, addresses[0].family);
    },
    (err: Error) => callback(err, ''),
  );
};
