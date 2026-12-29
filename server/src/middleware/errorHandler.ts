import { inspect } from 'util';

import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  console.error(inspect(err).replace(/[\r\n]+/g, '\n  '));
  if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
};
