import { subscribe } from 'diagnostics_channel';

import { errors } from 'undici';

import type { Socket } from 'net';

interface RequestSentMessage {
  request: object;
  socket: Socket;
}

interface BodyChunkMessage {
  request: object;
  chunk: Buffer;
}

interface Allowance {
  maxBytesRead: number;
}

const allowances = new WeakMap<object, Allowance>();

const closeWhenExceeded = (socket: Socket): Allowance => {
  const allowance = { maxBytesRead: 0 };
  socket.on('readable', () => {
    const bytesParsed = socket.bytesRead - socket.readableLength;
    if (bytesParsed > allowance.maxBytesRead) socket.destroy(new errors.ResponseExceededMaxSizeError());
  });
  return allowance;
};

export const limitReplyOverhead = (maxOverheadBytes: number): void => {
  subscribe('undici:client:sendHeaders', (message) => {
    const { request, socket } = message as RequestSentMessage;
    const allowance = allowances.get(socket) ?? closeWhenExceeded(socket);
    allowance.maxBytesRead = socket.bytesRead + maxOverheadBytes;
    allowances.set(socket, allowance);
    allowances.set(request, allowance);
  });

  subscribe('undici:request:bodyChunkReceived', (message) => {
    const { request, chunk } = message as BodyChunkMessage;
    const allowance = allowances.get(request);
    if (allowance) allowance.maxBytesRead += chunk.byteLength;
  });
};
