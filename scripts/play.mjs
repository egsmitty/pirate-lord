// What the desktop icon runs: opens the game, starting it first if needed.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const url = `http://localhost:${process.env.PORT ?? 3000}`;
const running = () =>
  fetch(`${url}/healthz`).then(
    (answer) => answer.ok,
    () => false,
  );
const open = () => {
  if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' });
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
