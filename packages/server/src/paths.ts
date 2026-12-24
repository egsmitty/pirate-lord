import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** LAN and online games live in different files, so their leaderboards stay apart. */
export function databaseFile(env: NodeJS.ProcessEnv = process.env): string {
  const folder = resolve(env.DATA_DIR ?? 'data');
  mkdirSync(folder, { recursive: true });
  return join(folder, env.NODE_ENV === 'production' ? 'online.db' : 'lan.db');
}
