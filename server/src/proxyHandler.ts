import { proxyFetch } from './security/safeFetch';

import type { Request, Response } from 'express';
import type { ProxyLocals } from './middleware/validateUrl';
import type { ProxyFetchOptions } from './security/safeFetch';

export const createProxyHandler = ({ headOnly }: Pick<ProxyFetchOptions, 'headOnly'>) =>
  async (_req: Request, res: Response<unknown, ProxyLocals>): Promise<void> => {
    const clientGone = new AbortController();
    res.once('close', () => {
      if (!res.writableFinished) clientGone.abort();
    });
    const result = await proxyFetch(res.locals.targetUrl, { headOnly, signal: clientGone.signal });
    res.locals.outcome = result.error ?? result.status;
    if (clientGone.signal.aborted) return;

    const reply = Buffer.from(JSON.stringify(result));
    res.type('json').set('Content-Length', String(reply.length)).write(reply, () => res.end());
  };
