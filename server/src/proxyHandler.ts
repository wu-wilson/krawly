import { proxyFetch } from './security/safeFetch';

import type { Request, Response } from 'express';
import type { ProxyLocals } from './middleware/validateUrl';
import type { ProxyFetchOptions, ProxyFetchResult } from './security/safeFetch';

/**
 * Create a handler that fetches the URL from `validateUrl` through the SSRF-guarded client and responds with the result as
 * JSON. When the client goes away first (a stopped crawl, or its own timeout), the upstream request is abandoned too.
 * @param options - Whether to skip the body
 * @returns Express request handler
 */
export const createProxyHandler = ({ headOnly }: Pick<ProxyFetchOptions, 'headOnly'>) =>
  async (req: Request, res: Response<ProxyFetchResult, ProxyLocals>): Promise<void> => {
    const clientGone = new AbortController();
    const abandon = () => {
      if (!res.writableFinished) clientGone.abort();
    };
    // A pipelined request still queued when its socket drops never sees its response close, only its request.
    res.on('close', abandon);
    req.on('close', abandon);
    const result = await proxyFetch(res.locals.targetUrl, { headOnly, signal: clientGone.signal });
    res.locals.outcome = result.error ?? result.status;
    if (!clientGone.signal.aborted) res.json(result);
  };
