import { existsSync } from 'fs';

if (existsSync('.env')) process.loadEnvFile();

const intFromEnv = (name: string, fallback: number): number => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

export const PORT = intFromEnv('PORT', 3001);
export const REQUEST_TIMEOUT_MS = intFromEnv('REQUEST_TIMEOUT_MS', 10000);
export const REPLY_TIMEOUT_MS = REQUEST_TIMEOUT_MS + 4000;
export const RECEIVE_TIMEOUT_MS = 10000;
export const MAX_REQUEST_HEADERS_BYTES = 64 * 1024;
export const MAX_BODY_SIZE_BYTES = intFromEnv('MAX_BODY_SIZE_BYTES', 2 * 1024 * 1024);
export const RATE_LIMIT_PER_MINUTE = intFromEnv('RATE_LIMIT_PER_MINUTE', 1000);
export const MAX_IN_FLIGHT_PER_IP = intFromEnv('MAX_IN_FLIGHT_PER_IP', 24);
export const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map((origin) => origin.trim());
export const IPV6_CLIENT_PREFIX_LENGTH = 56;
export const USER_AGENT = 'Krawly/1.0 (site health scanner)';
export const MAX_REDIRECTS = 5;
