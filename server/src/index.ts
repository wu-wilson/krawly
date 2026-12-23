import express from 'express';

import { PORT } from './constants';
import { createCorsMiddleware } from './middleware/cors';
import { createInFlightLimiter } from './middleware/inFlightLimiter';
import { createRateLimiter } from './middleware/rateLimiter';
import { requestLogger } from './middleware/requestLogger';
import { validateUrl } from './middleware/validateUrl';
import { createProxyHandler } from './proxyHandler';

const app = express();
app.disable('x-powered-by');

app.use(createCorsMiddleware());
app.use(requestLogger);
app.use(createRateLimiter());

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'krawly-proxy' });
});

// One limiter for both routes, so a visitor's open requests count together.
const limitInFlight = createInFlightLimiter();
app.get('/fetch', validateUrl, limitInFlight, createProxyHandler({ headOnly: false }));
app.get('/head', validateUrl, limitInFlight, createProxyHandler({ headOnly: true }));

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Express hands this a failed start too, such as a port already in use.
const server = app.listen(PORT, (err?: Error) => {
  if (err) throw err;
  console.log(`Krawly proxy listening on port ${PORT}`);
});

// Railway sends SIGTERM when a new deploy takes over. Open requests finish, and then nothing keeps the process alive. A
// connection in steady use, as during a crawl, would never fall idle, so each is closed after one more reply.
process.once('SIGTERM', () => {
  server.maxRequestsPerSocket = 1;
  server.close();
});
