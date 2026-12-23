import type { Request, Response, NextFunction } from 'express';
import type { ProxyLocals } from './validateUrl';

/**
 * Log each request once its response closes: its method, path, target URL and what that answered, status (or "aborted"
 * when the client gave up), and duration.
 * @param req - Express request
 * @param res - Express response
 * @param next - Next middleware
 */
export const requestLogger = (req: Request, res: Response<unknown, Partial<ProxyLocals>>, next: NextFunction): void => {
  const start = Date.now();
  const targetUrl = typeof req.query.url === 'string' ? req.query.url : 'N/A';

  // 'close' also fires when the client gives up, which 'finish' never does.
  res.on('close', () => {
    const status = res.writableFinished ? res.statusCode : 'aborted';
    const { outcome } = res.locals;
    // Quoted, so a decoded newline in the target or its error can't start a fake log line.
    const target = `${JSON.stringify(targetUrl)}${outcome === undefined ? '' : ` (${JSON.stringify(outcome)})`}`;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} → ${target} | ${status} | ${Date.now() - start}ms`);
  });

  next();
};
