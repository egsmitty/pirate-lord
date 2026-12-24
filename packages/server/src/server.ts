import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { Connection, Hub, type HubOptions } from './hub';

export interface ServerOptions extends HubOptions {
  port: number;
  host?: string;
  /** The built phone app. */
  clientDir?: string;
  /** Behind a hosting company's proxy, the visitor's address is in a header. */
  behindProxy?: boolean;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json',
};

const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
    "connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'",
};

/** How often each side checks that the other is still there. */
const HEARTBEAT = 10_000;

export async function startServer(options: ServerOptions) {
  const hub = new Hub(options);
  const http = createServer((request, response) => {
    void serve(options.clientDir, request, response);
  });
  const sockets = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });
  const alive = new WeakMap<WebSocket, number>();

  sockets.on('connection', (socket, request) => {
    // The host's proxy adds the real address last; anything before it may be made up.
    const forwarded = String(
      request.headers['fly-client-ip'] ?? request.headers['x-forwarded-for'] ?? '',
    )
      .split(',')
      .at(-1)!;
    const address =
      (options.behindProxy && forwarded.trim()) || request.socket.remoteAddress || 'unknown';
    const page = new Connection(address, (message) => {
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
      if (message.type === 'replaced') socket.close(4000, 'replaced');
    });
    const heard = () => alive.set(socket, Date.now());
    heard();
    socket.on('pong', heard);
    socket.on('error', () => socket.terminate());
    socket.on('close', () => hub.gone(page));
    socket.on('message', (data) => {
      heard();
      void hub.receive(page, String(data));
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (Date.now() - (alive.get(socket) ?? 0) > 2.5 * HEARTBEAT) socket.terminate();
      else socket.ping();
    }
  }, HEARTBEAT);

  await new Promise<void>((resolve, reject) => {
    // The socket server repeats errors of the web server, and an unheard one ends the process.
    sockets.once('error', reject);
    http.once('error', reject);
    http.listen(options.port, options.host ?? '0.0.0.0', resolve);
  });

  return {
    hub,
    port: (http.address() as AddressInfo).port,
    async close() {
      clearInterval(heartbeat);
      hub.close();
      for (const socket of sockets.clients) socket.terminate();
      sockets.close();
      http.closeAllConnections();
      await new Promise((resolve) => http.close(resolve));
    },
  };
}

/** Files of the built app; any other address gets the app itself, which reads the address. */
async function serve(
  root: string | undefined,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const send = (status: number, text: string) =>
    response.writeHead(status, { ...HEADERS, 'Content-Type': 'text/plain' }).end(text);
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') return void send(405, 'No');
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname);
    if (path === '/healthz') return void send(200, 'ok');
    if (!root) return void send(404, 'Not built');
    let file = normalize(join(root, path));
    if (!file.startsWith(root + sep) && file !== normalize(root + sep)) return void send(404, 'No');
    let found = await stat(file).catch(() => null);
    if (!found?.isFile()) {
      if (extname(path)) return void send(404, 'Not found');
      file = join(root, 'index.html');
      found = await stat(file);
    }
    response.writeHead(200, {
      ...HEADERS,
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Length': found.size,
      // Files in /assets have their content's hash in the name, so they never change.
      'Cache-Control': path.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    });
    if (request.method === 'HEAD') return void response.end();
    createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  } catch {
    if (!response.headersSent) send(400, 'Bad request');
    else response.destroy();
  }
}
