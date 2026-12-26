import type { Request, Response, NextFunction } from 'express';

export interface ProxyLocals {
  targetUrl: URL;
  outcome?: number | string;
}

export const validateUrl = (req: Request, res: Response<unknown, ProxyLocals>, next: NextFunction): void => {
  const targetUrl = req.query.url;

  if (!targetUrl || typeof targetUrl !== 'string') {
    res.status(400).json({ error: 'Missing required query parameter: url' });
    return;
  }

  const parsed = URL.parse(targetUrl);
  if (!parsed) {
    res.status(400).json({ error: 'Invalid URL provided' });
    return;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    res.status(400).json({ error: 'Only http and https URLs are allowed' });
    return;
  }

  res.locals.targetUrl = parsed;
  next();
};
