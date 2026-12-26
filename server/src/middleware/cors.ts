import cors from 'cors';

import { ALLOWED_ORIGINS } from '../constants';

export const createCorsMiddleware = () =>
  cors({
    origin: ALLOWED_ORIGINS.includes('*') ? '*' : ALLOWED_ORIGINS,
    methods: ['GET', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 86400,
  });
