// What the desktop icon runs: opens the game, starting it first if needed.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const url = `http://localhost:${process.env.PORT ?? 3000}`;
const running = () =>
  fetch(`${url}/healthz`).then(
    (answer) => answer.ok,
    () => false,
  );

/** An iPhone 16, plus the frame Windows puts around the page. */
const PHONE = { width: 393 + 16, height: 852 + 39 };
/** A window of its own at phone size. It keeps its own sign-in, apart from your browser's. */
function openLikeAPhone() {
  const { ProgramFiles, LOCALAPPDATA, 'ProgramFiles(x86)': ProgramFiles86 } = process.env;
  const browser = [ProgramFiles, ProgramFiles86, LOCALAPPDATA]
    .filter(Boolean)
    .flatMap((folder) => [
      join(folder, 'Google/Chrome/Application/chrome.exe'),
      join(folder, 'Microsoft/Edge/Application/msedge.exe'),
    ])
    .find((file) => existsSync(file));
  if (!browser) return false;
  const flags = [
    `--app=${url}`,
    `--window-size=${PHONE.width},${PHONE.height}`,
    `--user-data-dir=${resolve('data/phone-window')}`,
    '--no-first-run',
    '--no-default-browser-check',
    ...(process.env.PHONE_FLAGS?.split(' ') ?? []),
  ];
  spawn(browser, flags, { stdio: 'ignore', detached: true }).unref();
  return true;
}
const open = () => {
  if (process.platform === 'win32') {
    if (!openLikeAPhone()) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
  } else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' });
};

if (await running()) {
  console.log('Pirate Lord is already running. Opening it.');
  open();
} else {
  if (!existsSync('node_modules')) {
    console.log('First time: fetching what the game needs. This takes a minute...');
    if (spawnSync('npm ci', { shell: true, stdio: 'inherit' }).status !== 0) process.exit(1);
  }
  const game = spawn(process.execPath, ['scripts/lan.mjs'], { stdio: 'inherit' });
  process.on('SIGINT', () => {}); // Ctrl+C reaches the game itself, which saves and stops.
  game.on('exit', (code) => process.exit(code ?? 0));
  while (!(await running())) await new Promise((resolve) => setTimeout(resolve, 500));
  open();
}
