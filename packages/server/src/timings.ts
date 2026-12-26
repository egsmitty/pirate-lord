import { FLOURISH, HOLD, LEARNING, SHOW, SWEEP } from './protocol';

/**
 * Every wait in the game, in milliseconds. Browser tests shorten them. Those marked * are for the
 * quickest speed, and get longer with the others.
 */
export const TIMINGS = {
  /** Before the first bot bids, so that the deal can be watched. */
  deal: 1700,
  /** * A bot pauses between these before it acts. */
  botMin: 600,
  botMax: 1000,
  /** The round starts by itself if somebody never taps "Start round". */
  reveal: 60_000,
  /** Before a bot plays on, the phones bring on the Pirate Lord or show what a special card does. */
  ...SHOW,
  flourish: FLOURISH,
  /** * A finished trick stays this long, then is swept away. */
  hold: HOLD,
  sweep: SWEEP,
  /** * Added to `hold` in the first rounds. */
  learning: LEARNING.extra,
  /** The scorecard moves on by itself after this. */
  nextRound: 30_000,
  /** Away this long, a seat may be handed to a First Mate. */
  handOver: 60_000,
  /** A lobby where nobody has done anything for this long is closed. */
  idleLobby: 15 * 60_000,
};
export type Timings = Record<keyof typeof TIMINGS, number>;
