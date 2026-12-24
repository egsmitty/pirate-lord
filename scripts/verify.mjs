// Runs the four checks at the same time and prints each one's output when it ends.
import { spawn } from 'node:child_process';

const checks = ['typecheck', 'lint', 'test', 'build'];

const run = (name) =>
  new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const child = spawn(`npm run --silent ${name}`, { shell: true });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      console.log(`\n=== ${name}: ${code === 0 ? 'ok' : 'FAILED'} (${seconds.toFixed(1)}s)`);
      console.log(output.trimEnd());
      resolve({ name, ok: code === 0 });
    });
  });

const results = await Promise.all(checks.map(run));
const failed = results.filter((result) => !result.ok).map((result) => result.name);
console.log(failed.length ? `\nverify FAILED: ${failed.join(', ')}` : '\nverify passed');
process.exit(failed.length ? 1 : 0);
