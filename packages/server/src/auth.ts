import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** The phone keeps the token; the server keeps only its hash. */
export const newToken = (): string => randomBytes(32).toString('hex');
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export function sameText(a: string, b: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** For something people made up themselves, which a quick hash would not protect. */
export const slowHash = (text: string, salt: string): string =>
  scryptSync(text.toLowerCase(), salt, 32).toString('hex');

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
