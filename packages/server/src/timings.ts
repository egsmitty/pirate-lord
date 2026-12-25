import { LEARNING, SHOW } from './protocol';

/** Every wait in the game, in milliseconds. Browser tests shorten them. */
export const TIMINGS = {
  /** Before the first bot bids, so that the deal can be watched. */
  deal: 1200,
  /** A bot pauses between these before it acts. */
  botMin: 600,
  botMax: 1000,
  /** Before anyone plays on, the phones reveal the bids or bring on the Pirate Lord. */
  ...SHOW,
  /** A finished trick stays this long, then is swept away. */
  hold: 1400,
  sweep: 300,
  /** Added to `hold` in the first rounds. */
  learning: LEARNING.extra,
  /** The scorecard moves on by itself after this. */
  nextRound: 30_000,
  /** Away this long, a seat may be handed to a First Mate. */
  handOver: 60_000,
  /** A phone that blinks off for less than this keeps the host's hat. */
  hostGrace: 10_000,
};
export type Timings = Record<keyof typeof TIMINGS, number>;
