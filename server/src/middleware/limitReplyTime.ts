import { REPLY_TIMEOUT_MS } from '../constants';

import type { RequestHandler } from 'express';

export const limitReplyTime: RequestHandler = (req, res, next) => {
  const cutOff = setTimeout(() => req.socket.destroy(), REPLY_TIMEOUT_MS);
  res.once('close', () => clearTimeout(cutOff));
  next();
};
