import { Duplex } from 'stream';

import { buildConnector, errors } from 'undici';

import type { Socket } from 'net';

const MAX_TLS_OVERHEAD_BYTES = 64 * 1024;
const MAX_TLS_OVERHEAD_SHARE = 1 / 16;
const READ_BYTES = 16 * 1024;

export const limitTlsOverhead = (options: buildConnector.BuildOptions): buildConnector.connector => {
  const connect = buildConnector(options);

  return (target, callback) => {
    if (target.protocol === 'http:') return connect(target, callback);

    let connection: Socket;
    let socket: Socket | null = null;
    let bytesReceived = 0;

    const encrypted = new Duplex({
      autoDestroy: false,
      readableHighWaterMark: 0,
      read: () => void connection.resume(),
      write: (chunk, encoding, done) => void connection.write(chunk, encoding, () => done()),
      destroy: (err, done) => {
        connection.destroy();
        done(err);
      },
    });

    const decrypt = (size: number, buffer: Uint8Array): boolean => {
      encrypted.push(buffer.subarray(0, size));
      bytesReceived += size;
      const bytesDecrypted = socket?.bytesRead ?? 0;
      const maxOverheadBytes = MAX_TLS_OVERHEAD_BYTES + bytesDecrypted * MAX_TLS_OVERHEAD_SHARE;
      if (bytesReceived - bytesDecrypted > maxOverheadBytes) encrypted.destroy(new errors.ResponseExceededMaxSizeError());
      return !encrypted.isPaused();
    };

    const connectTcp = buildConnector({ ...options, onread: { buffer: () => Buffer.allocUnsafe(READ_BYTES), callback: decrypt } });
    return connectTcp({ ...target, protocol: 'http:', port: target.port || '443' }, (err, connected) => {
      if (err) return callback(err, null);

      connection = connected;
      connection.on('end', () => encrypted.push(null));
      connection.on('error', (error) => {
        if (!connection.readableEnded) encrypted.destroy(error);
      });

      connect({ ...target, httpSocket: encrypted as Socket }, (...result) => {
        socket = result[1];
        if (socket) socket.allowHalfOpen = false;
        callback(...result);
      });
    });
  };
};
