/**
 * A seeded random generator (sfc32) with 128 bits of state. The same seed always gives the
 * same shuffles, which is what makes a game replayable. It is a plain value: every draw
 * returns the next state instead of changing anything.
 */
export type RngState = readonly [number, number, number, number];

/** A seed is 32 hex digits. The server draws it from the system's secure random source. */
export function seedRng(seed: string): RngState {
  if (!/^[0-9a-f]{32}$/.test(seed)) throw new Error('A seed is 32 hex digits');
  const word = (i: number) => parseInt(seed.slice(i * 8, i * 8 + 8), 16) | 0;
  let state: RngState = [word(0), word(1), word(2), word(3)];
  // Mix, so that similar seeds don't start out with similar numbers.
  for (let i = 0; i < 16; i++) state = next(state)[1];
  return state;
}

/** One 32-bit number, and the state to draw the following one from. */
export function next([a, b, c, d]: RngState): [value: number, state: RngState] {
  const t = (((a + b) | 0) + d) | 0;
  const rotated = (c << 21) | (c >>> 11);
  return [t >>> 0, [b ^ (b >>> 9), (c + (c << 3)) | 0, (rotated + t) | 0, (d + 1) | 0]];
}

/** A fair whole number from 0 to limit - 1. Values that would favour low numbers are redrawn. */
export function below(state: RngState, limit: number): [value: number, state: RngState] {
  const fair = Math.floor(2 ** 32 / limit) * limit;
  let value: number;
  do [value, state] = next(state);
  while (value >= fair);
  return [value % limit, state];
}

/** Fisher-Yates: every order is equally likely. */
export function shuffle<T>(items: readonly T[], state: RngState): [T[], RngState] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    let j: number;
    [j, state] = below(state, i + 1);
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return [deck, state];
}
