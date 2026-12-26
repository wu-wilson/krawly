import { ipKeyGenerator } from 'express-rate-limit';

import { IPV6_CLIENT_PREFIX_LENGTH } from '../constants';

import type { Request } from 'express';

export const clientKey = (req: Request): string =>
  // Railway's edge sets X-Real-IP, replacing any the visitor sends.
  ipKeyGenerator(req.get('x-real-ip') ?? req.ip ?? '', IPV6_CLIENT_PREFIX_LENGTH);
