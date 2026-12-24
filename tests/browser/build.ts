import { execSync } from 'node:child_process';

export default function build(): void {
  execSync('npm run --silent build', { stdio: 'inherit' });
}
