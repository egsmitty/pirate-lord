import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { STRINGS } from '@pirate/engine';
import QRCode from 'qrcode';
import { lanAddresses } from './lan';
import { databaseFile } from './paths';
import { startServer } from './server';
import { Store } from './store';
import type { Timings } from './timings';

const { env } = process;
const online = env.NODE_ENV === 'production';
const port = Number(env.PORT ?? 3000);
const passphrase = env.FAMILY_PASSPHRASE?.trim() || undefined;

if (online && !passphrase) {
  console.error('Set FAMILY_PASSPHRASE first: online, it keeps strangers out. See docs/DEPLOY.md.');
  process.exit(1);
}

const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
const [address] = online ? [] : await lanAddresses();
const shareUrl = address && `http://${address}:${port}`;
const store = new Store(databaseFile());

const server = await startServer({
  store,
  port,
  // Only Fly.io's own proxy vouches for its header; elsewhere a visitor could make it up.
  ...(online && { proxyHeader: env.FLY_APP_NAME ? 'fly-client-ip' : 'x-forwarded-for' }),
  ...(existsSync(clientDir) && { clientDir }),
  ...(passphrase && { passphrase }),
  ...(env.CAPTAIN && { captain: env.CAPTAIN }),
  ...(shareUrl && { shareUrl }),
  ...(env.TIMINGS && { timings: JSON.parse(env.TIMINGS) as Partial<Timings> }),
}).catch((error: NodeJS.ErrnoException) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${port} is taken. Is the game already running? Otherwise set PORT to another number.`
      : error,
  );
  process.exit(1);
});

if (online) {
  console.log(`${STRINGS.title} is listening on port ${server.port}`);
} else {
  console.log(`\n${STRINGS.title} is ready.\n`);
  if (shareUrl) {
    console.log(await QRCode.toString(shareUrl, { type: 'terminal', small: true }));
    console.log(`On every phone (same Wi-Fi), scan the code or open:  ${shareUrl}`);
  } else {
    console.log('No home network found. Connect this computer to the Wi-Fi and start again.');
  }
  console.log(`On this computer:  http://localhost:${port}`);
  console.log('\nKeep this window open and the computer awake. Ctrl+C stops the game;');
  console.log('a game in progress is saved and goes on when you start again.\n');
}

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  void server.close().then(() => {
    store.close();
    process.exit(0);
  });
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
