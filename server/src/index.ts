import express from 'express';

import { PORT } from './constants';
import { createCorsMiddleware } from './middleware/cors';
import { createInFlightLimiter } from './middleware/inFlightLimiter';
import { limitReplyTime } from './middleware/limitReplyTime';
import { createRateLimiter } from './middleware/rateLimiter';
import { requestLogger } from './middleware/requestLogger';
import { validateUrl } from './middleware/validateUrl';
import { createProxyHandler } from './proxyHandler';

const app = express();
app.disable('x-powered-by');

app.use(limitReplyTime);
app.use(createCorsMiddleware());
app.use(requestLogger);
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

const server = app.listen(PORT, (err?: Error) => {
  if (err) throw err;
  console.log(`Krawly proxy listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  server.maxRequestsPerSocket = 1;
  server.close();
});
