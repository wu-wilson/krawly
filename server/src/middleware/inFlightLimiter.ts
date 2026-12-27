import { MAX_IN_FLIGHT_PER_IP } from '../constants';
import { clientKey } from './clientKey';
import { onRequestOrResponseClose } from './onRequestOrResponseClose';

import type { RequestHandler } from 'express';

export const createInFlightLimiter = (): RequestHandler => {
  const open = new Map<string, number>();

  return (req, res, next) => {
    const key = clientKey(req);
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
    onRequestOrResponseClose(req, res, release);
    next();
  };
};
