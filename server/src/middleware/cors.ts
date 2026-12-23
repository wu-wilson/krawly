import cors from 'cors';

import { ALLOWED_ORIGINS } from '../constants';

/**
 * Create CORS middleware that allows the origins in `ALLOWED_ORIGINS`.
 * @returns CORS middleware
 */
export const createCorsMiddleware = () =>
  cors({
    origin: ALLOWED_ORIGINS.includes('*') ? '*' : ALLOWED_ORIGINS,
    methods: ['GET', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 86400,
  });
