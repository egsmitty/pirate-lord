// npm run dev: the server restarts and the page reloads as you edit. Open http://localhost:5173
import { spawn } from 'node:child_process';

const run = (command) => spawn(command, { shell: true, stdio: 'inherit' });
run('npx tsx watch packages/server/src/main.ts');
run('npx vite packages/client --host');
