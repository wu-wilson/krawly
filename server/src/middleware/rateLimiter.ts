import { rateLimit } from 'express-rate-limit';

import { RATE_LIMIT_PER_MINUTE } from '../constants';
import { clientKey } from './clientKey';

export const createRateLimiter = () =>
  rateLimit({
    windowMs: 60 * 1000,
    limit: RATE_LIMIT_PER_MINUTE,
    keyGenerator: clientKey,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Try again in a minute.' },
  });
