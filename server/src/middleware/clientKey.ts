import { ipKeyGenerator } from 'express-rate-limit';

import { IPV6_SUBNET } from '../constants';

import type { Request } from 'express';

/**
 * Get the key a request is counted under: the visitor's IP, or its `IPV6_SUBNET` block for IPv6.
 * @param req - Express request
 * @returns Limiter key
 */
export const clientKey = (req: Request): string =>
  // Railway's edge sets X-Real-IP, replacing any the visitor sends. It also adds its own address to X-Forwarded-For, so
  // `trust proxy` would count everyone behind one edge together. Without the header, as in local dev, it's the socket's IP.
  ipKeyGenerator(req.get('x-real-ip') ?? req.ip ?? '', IPV6_SUBNET);
