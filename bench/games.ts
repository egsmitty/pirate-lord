import { randomBytes } from 'node:crypto';
import { chooseBid, choosePlay, type Brain } from '@pirate/bots';
import { applyAction, createGame, GHOST, turnOf, viewFor, type GameState } from '@pirate/engine';

/** Repeatable seeds: the n-th number of a named run is always the same. */
export function seeds(run: number): () => string {
  let n = 0;
  return () => (run * 2 ** 24 + ++n).toString(16).padStart(32, '0');
}
export const freshSeed = (): string => randomBytes(16).toString('hex');

/** Plays one whole game through the real engine; every bot sees only its own view. */
export function botGame(brains: readonly Brain[], seed: () => string): GameState {
  const seats = brains.length;
  let state = applyAction(createGame({ seats }, seed()), { type: 'start' });
  while (state.phase !== 'gameOver') {
    if (state.phase === 'dealing') state = applyAction(state, { type: 'deal' });
    else if (state.phase === 'bidding') {
      const seat = state.bids.indexOf(null);
      const bid = chooseBid(viewFor(state, seat), brains[seat]!, seed());
      state = applyAction(state, { type: 'bid', seat, bid });
    } else if (state.phase === 'playing') {
      const seat = turnOf(state)!;
      if (seats === 2 && seat === GHOST) state = applyAction(state, { type: 'ghostPlay' });
      else {
        const play = choosePlay(viewFor(state, seat), brains[seat]!, seed());
        state = applyAction(state, { type: 'play', seat, ...play });
      }
    } else state = applyAction(state, { type: state.phase === 'trickEnd' ? 'sweep' : 'next' });
  }
  return state;
}
