// npm run lan: builds the game, then starts it for every phone on the home network.
import { spawn, spawnSync } from 'node:child_process';

console.log('Getting the ship ready...');
const build = spawnSync('npm run --silent build', {
  shell: true,
  stdio: ['ignore', 'pipe', 'inherit'],
});
if (build.status !== 0) {
  console.error('The build failed. Did you run "npm ci" first?');
  process.exit(1);
}
const server = spawn(process.execPath, ['packages/server/dist/main.js'], { stdio: 'inherit' });
process.on('SIGINT', () => {}); // Ctrl+C reaches the server too, and it says goodbye properly.
server.on('exit', (code) => process.exit(code ?? 0));
