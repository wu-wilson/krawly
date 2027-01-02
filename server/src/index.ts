import { createServer } from 'http';

import express from 'express';

import { MAX_REQUEST_HEADERS_BYTES, PORT, RECEIVE_TIMEOUT_MS } from './constants';
import { createCorsMiddleware } from './middleware/cors';
import { errorHandler } from './middleware/errorHandler';
import { createInFlightLimiter } from './middleware/inFlightLimiter';
import { createRateLimiter } from './middleware/rateLimiter';
import { requestLogger } from './middleware/requestLogger';
import { validateUrl } from './middleware/validateUrl';
import { createProxyHandler } from './proxyHandler';
import { TimeLimitedResponse } from './timeLimitedResponse';

const app = express();
app.disable('x-powered-by');

app.use(requestLogger);
app.use(createCorsMiddleware());
app.use(createRateLimiter());

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'krawly-proxy' });
});

const limitInFlight = createInFlightLimiter();
app.get('/fetch', validateUrl, limitInFlight, createProxyHandler({ headOnly: false }));
app.get('/head', validateUrl, limitInFlight, createProxyHandler({ headOnly: true }));

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(errorHandler);

const server = createServer(
  {
    ServerResponse: TimeLimitedResponse,
    maxHeaderSize: MAX_REQUEST_HEADERS_BYTES,
    requestTimeout: RECEIVE_TIMEOUT_MS,
    connectionsCheckingInterval: RECEIVE_TIMEOUT_MS,
  },
  app,
);
server.listen(PORT, () => {
  console.log(`Krawly proxy listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  server.maxRequestsPerSocket = 1;
  server.close();
});
