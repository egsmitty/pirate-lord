import {
  applyAction,
  createGame,
  GHOST,
  info,
  legalPlays,
  turnOf,
  type Action,
  type GameState,
} from '../src/index';

/** A tiny generator for tests only, so failures repeat. */
export function dice(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export const seedFrom = (n: number): string => n.toString(16).padStart(32, '0');

/** Some legal action for whatever the game is waiting for, or null when it is over. */
export function randomAction(state: GameState, random: () => number): Action | null {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  switch (state.phase) {
    case 'lobby':
      return { type: 'start' };
    case 'dealing':
      return { type: 'deal' };
    case 'bidding': {
      const seat = pick(state.bids.flatMap((bid, i) => (bid === null ? [i] : [])));
      return { type: 'bid', seat, bid: Math.floor(random() * (state.hands[0]!.length + 1)) };
    }
    case 'playing': {
      const seat = turnOf(state)!;
      if (seat === GHOST && state.config.seats === 2) return { type: 'ghostPlay' };
      const card = pick(legalPlays(state.trick, state.hands[seat]!));
      const as = pick(['pirate', 'escape'] as const);
      return info(card).kind === 'tigress'
        ? { type: 'play', seat, card, as }
        : { type: 'play', seat, card };
    }
    case 'trickEnd':
      return { type: 'sweep' };
    case 'roundEnd':
      return { type: 'next' };
    case 'gameOver':
      return null;
  }
}

/** Plays a whole random game, handing every state to `watch`. */
export function playOut(
  seats: number,
  seed: number,
  watch: (state: GameState, action: Action | null) => void = () => {},
): { state: GameState; actions: Action[] } {
  const random = dice(seed);
  const actions: Action[] = [];
  let state = createGame({ seats }, seedFrom(seed));
  watch(state, null);
  for (let action = randomAction(state, random); action; action = randomAction(state, random)) {
    state = applyAction(state, action);
    actions.push(action);
    watch(state, action);
  }
  return { state, actions };
}
