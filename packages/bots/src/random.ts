import { next, seedRng } from '@pirate/engine';

/** Numbers from 0 up to 1, always the same for the same seed. */
export type Random = () => number;

export function randomFrom(seed: string): Random {
  let state = seedRng(seed);
  return () => {
    let value: number;
    [value, state] = next(state);
    return value / 2 ** 32;
  };
}
