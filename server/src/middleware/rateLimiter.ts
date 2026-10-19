import rateLimit from 'express-rate-limit';

import { IPV6_SUBNET, RATE_LIMIT_PER_MINUTE } from '../constants';

/**
 * Create rate limiting middleware allowing `RATE_LIMIT_PER_MINUTE` requests per IP (IPv6 by `IPV6_SUBNET`) per minute.
 * @returns Configured rate limiter
 */
export const createRateLimiter = () =>
  rateLimit({
    windowMs: 60 * 1000,
    limit: RATE_LIMIT_PER_MINUTE,
    ipv6Subnet: IPV6_SUBNET,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Try again in a minute.' },
  });
