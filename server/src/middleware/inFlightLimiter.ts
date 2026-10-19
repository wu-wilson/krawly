import { ipKeyGenerator } from 'express-rate-limit';

import { IPV6_SUBNET, MAX_IN_FLIGHT_PER_IP } from '../constants';

import type { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Create middleware capping the proxy requests one IP (IPv6 by `IPV6_SUBNET`) can have open, answering the rest `429`.
 * @returns Configured middleware
 */
export const createInFlightLimiter = (): RequestHandler => {
  // Each open request can hold a large page in memory until it answers.
  const open = new Map<string, number>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ? ipKeyGenerator(req.ip, IPV6_SUBNET) : '';
    const count = open.get(key) ?? 0;
    if (count >= MAX_IN_FLIGHT_PER_IP) {
      res.status(429).json({ error: 'Too many requests at once. Try again shortly.' });
      return;
    }

    open.set(key, count + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      const left = (open.get(key) ?? 1) - 1;
      if (left > 0) open.set(key, left);
      else open.delete(key);
    };
    // The response closes once it ends or the client gives up. A pipelined request still queued when its socket drops
    // never gets a response, but its request closes, so either releases the slot.
    res.once('close', release);
    req.once('close', release);
    next();
  };
};
