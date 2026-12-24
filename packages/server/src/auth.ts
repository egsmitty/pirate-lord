import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/** PINs are kept only as salted scrypt hashes, which are slow on purpose. */
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (pin: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(pin, salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))),
  );

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(pin, salt)).toString('hex')}`;
}

export async function checkPin(pin: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await derive(pin, salt!), key!);
}

/** The phone keeps the token; the server keeps only its hash. */
export const newToken = (): string => randomBytes(32).toString('hex');
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export function sameText(a: string, b: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** Allows a few wrong tries, then makes everyone wait a minute. */
export class Limiter {
  private readonly tries = new Map<string, { wrong: number; until: number }>();

  constructor(
    private readonly allowed: number,
    private readonly waitMs = 60_000,
  ) {}

  /** Seconds left to wait, or 0. */
  blocked(key: string): number {
    const entry = this.tries.get(key);
    if (!entry || entry.wrong < this.allowed) return 0;
    const left = entry.until - Date.now();
    if (left > 0) return Math.ceil(left / 1000);
    this.tries.delete(key);
    return 0;
  }

  /** Call before checking, so that many tries at once can't slip through together. */
  spend(key: string): void {
    if (this.tries.size > 10_000) this.tries.clear();
    const old = this.tries.get(key);
    const wrong = old && old.until > Date.now() ? old.wrong + 1 : 1;
    this.tries.set(key, { wrong, until: Date.now() + this.waitMs });
  }

  forgive(key: string): void {
    this.tries.delete(key);
  }
}
