import { onRequestOrResponseClose } from './middleware/onRequestOrResponseClose';
import { proxyFetch } from './security/safeFetch';

import type { Request, Response } from 'express';
import type { ProxyLocals } from './middleware/validateUrl';
import type { ProxyFetchOptions, ProxyFetchResult } from './security/safeFetch';

export const createProxyHandler = ({ headOnly }: Pick<ProxyFetchOptions, 'headOnly'>) =>
  async (req: Request, res: Response<ProxyFetchResult, ProxyLocals>): Promise<void> => {
    const clientGone = new AbortController();
    const abandon = () => {
      if (!res.writableFinished) clientGone.abort();
    };
    onRequestOrResponseClose(req, res, abandon);
    const result = await proxyFetch(res.locals.targetUrl, { headOnly, signal: clientGone.signal });
    res.locals.outcome = result.error ?? result.status;
    if (!clientGone.signal.aborted) res.json(result);
  };
