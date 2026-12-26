import type { Request, Response, NextFunction } from 'express';
import type { ProxyLocals } from './validateUrl';

const quoteForLog = (value: number | string): string => JSON.stringify(value);

export const requestLogger = (req: Request, res: Response<unknown, Partial<ProxyLocals>>, next: NextFunction): void => {
  const start = Date.now();
  const targetUrl = typeof req.query.url === 'string' ? req.query.url : 'N/A';

  res.on('close', () => {
    const status = res.writableFinished ? res.statusCode : 'aborted';
    const { outcome } = res.locals;
    const target = `${quoteForLog(targetUrl)}${outcome === undefined ? '' : ` (${quoteForLog(outcome)})`}`;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} → ${target} | ${status} | ${Date.now() - start}ms`);
  });

  next();
};
