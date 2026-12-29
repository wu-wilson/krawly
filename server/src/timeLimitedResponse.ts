import { ServerResponse } from 'http';

import { REPLY_TIMEOUT_MS } from './constants';

export class TimeLimitedResponse extends ServerResponse {
  constructor(...args: ConstructorParameters<typeof ServerResponse>) {
    super(...args);
    const cutOff = setTimeout(() => this.req.socket.destroy(), REPLY_TIMEOUT_MS);
    this.once('close', () => clearTimeout(cutOff));
  }
}
