import { Duplex } from 'stream';

import { errors } from 'undici';

import type { Socket } from 'net';
import type { buildConnector } from 'undici';

const MAX_TLS_OVERHEAD_BYTES = 64 * 1024;
const MAX_TLS_OVERHEAD_SHARE = 1 / 16;

const countableStream = (connection: Socket): Duplex => {
  const stream = new Duplex({
    allowHalfOpen: false,
    read: () => void connection.resume(),
    write: (chunk, encoding, callback) => void connection.write(chunk, encoding, callback),
    destroy: (err, callback) => {
      connection.destroy();
      callback(err);
    },
  });
  connection.on('data', (chunk) => {
    if (!stream.push(chunk)) connection.pause();
  });
  connection.on('end', () => stream.push(null));
  connection.on('error', (err) => stream.destroy(err));
  connection.on('close', () => stream.destroy());
  return stream;
};

export const limitTlsOverhead = (connect: buildConnector.connector): buildConnector.connector => (options, callback) => {
  if (options.protocol === 'http:') return connect(options, callback);

  return connect({ ...options, protocol: 'http:', port: options.port || '443' }, (err, connection) => {
    if (err) return callback(err, null);

    let socket: Socket | null = null;
    const encrypted = countableStream(connection);
    connect({ ...options, httpSocket: encrypted as Socket }, (...result) => {
      socket = result[1];
      callback(...result);
    });

    let bytesReceived = 0;
    encrypted.on('data', (chunk: Buffer) => {
      bytesReceived += chunk.byteLength;
      const bytesDecrypted = socket?.bytesRead ?? 0;
      const maxOverheadBytes = MAX_TLS_OVERHEAD_BYTES + bytesDecrypted * MAX_TLS_OVERHEAD_SHARE;
      if (bytesReceived - bytesDecrypted > maxOverheadBytes) encrypted.destroy(new errors.ResponseExceededMaxSizeError());
    });
  });
};
