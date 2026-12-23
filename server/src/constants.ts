import dotenv from 'dotenv';

// Loads `server/.env`, if there is one, before anything below reads it.
dotenv.config({ quiet: true });

/**
 * Read a positive integer from the environment.
 * @param name - Variable name
 * @param fallback - Value used when the variable is unset or malformed
 * @returns The parsed value or the fallback
 */
const intFromEnv = (name: string, fallback: number): number => {
  // `Number` rejects trailing junk that `parseInt` would quietly drop, such as "3001abc".
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

/** Port the proxy listens on */
export const PORT = intFromEnv('PORT', 3001);

/** Timeout for one proxied request, across every redirect hop, in ms */
export const REQUEST_TIMEOUT_MS = intFromEnv('REQUEST_TIMEOUT_MS', 10000);

/** Largest response body read from a target site, in bytes; longer bodies are truncated */
export const MAX_BODY_SIZE_BYTES = intFromEnv('MAX_BODY_SIZE_BYTES', 2097152);

/** Requests allowed per IP per minute */
export const RATE_LIMIT_PER_MINUTE = intFromEnv('RATE_LIMIT_PER_MINUTE', 1000);

/** Proxy requests one IP may have open at once; a crawl keeps 6 in flight, so this leaves room for a few at a time */
export const MAX_IN_FLIGHT_PER_IP = intFromEnv('MAX_IN_FLIGHT_PER_IP', 24);

/** Origins CORS allows, from a comma-separated list; any origin when unset */
export const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map((origin) => origin.trim());

/** Prefix an IPv6 client is counted by, since a provider hands each customer a block of addresses to rotate through */
export const IPV6_SUBNET = 56;

/** User-Agent header sent with all outbound requests */
export const USER_AGENT = 'Krawly/1.0 (site health scanner)';

/** Maximum number of redirects followed per proxy request */
export const MAX_REDIRECTS = 5;
