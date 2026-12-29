import { ServerResponse } from 'http';

import { REPLY_TIMEOUT_MS } from './constants';

export class ReplyTimeoutError extends Error {}

export class TimeLimitedResponse extends ServerResponse {
  constructor(...args: ConstructorParameters<typeof ServerResponse>) {
    super(...args);
    const cutOff = setTimeout(() => this.req.socket.destroy(new ReplyTimeoutError()), REPLY_TIMEOUT_MS);
    this.once('close', () => clearTimeout(cutOff));
  }
}
