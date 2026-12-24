import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  below,
  DECK_SIZE,
  handSize,
  replay,
  seedRng,
  tricksTaken,
  viewFor,
  winnerIndex,
  type GameState,
} from '../src/index';
import { playOut, seedFrom } from './play';

const game = [fc.integer({ min: 2, max: 8 }), fc.integer({ min: 1, max: 1e9 })] as const;
const runs = { numRuns: 60 };

const played = (state: GameState) => [
  ...state.tricks.flatMap((trick) => trick.plays),
  ...(state.phase === 'trickEnd' ? [] : state.trick),
];

describe('in every random game', () => {
  it('all 68 cards stay unique and accounted for', () => {
    fc.assert(
      fc.property(...game, (seats, seed) => {
        let dealt = new Set<number>();
        playOut(seats, seed, (state, action) => {
          if (state.round === 0 || state.phase === 'dealing') return;
          const seen = [...state.hands.flat(), ...played(state).map((play) => play.card)];
          if (action?.type === 'deal') {
            dealt = new Set(seen);
            for (const hand of state.hands) expect(hand).toHaveLength(handSize(state.round, seats));
          }
          expect(new Set(seen).size).toBe(seen.length);
          expect(new Set(seen)).toEqual(dealt);
          expect(seen.every((card) => card >= 0 && card < DECK_SIZE)).toBe(true);
        });
      }),
      runs,
    );
  });

  it('every trick has exactly one winner, and tricks taken add up to the hand size', () => {
    fc.assert(
      fc.property(...game, (seats, seed) => {
        playOut(seats, seed, (state) => {
          if (state.phase !== 'roundEnd') return;
          const { dealt } = state.results.at(-1)!;
          const everyone = seats === 2 ? 3 : seats;
          for (const { plays, winner } of state.tricks) {
            expect(new Set(plays.map((play) => play.seat)).size).toBe(everyone);
            expect(plays[winnerIndex(plays)]!.seat).toBe(winner);
          }
          const taken = Array.from({ length: everyone }, (_, seat) => tricksTaken(state, seat));
          expect(taken.reduce((a, b) => a + b)).toBe(handSize(state.round, seats));
          expect(dealt).toBe(handSize(state.round, seats));
        });
      }),
      runs,
    );
  });

  it('config + seed + actions replays to exactly the same state', () => {
    fc.assert(
      fc.property(...game, (seats, seed) => {
        const { state, actions } = playOut(seats, seed);
        expect(replay({ seats }, seedFrom(seed), actions)).toEqual(state);
      }),
      runs,
    );
  });
});

describe('privacy of views', () => {
  /** Swaps everything a seat may not know. Its view must not change by a single byte. */
  function disguise(state: GameState, me: number): GameState {
    const hidden = state.hands.flatMap((hand, seat) => (seat === me ? [] : hand));
    const known = new Set([...state.hands[me]!, ...played(state).map((play) => play.card)]);
    const others = Array.from({ length: DECK_SIZE }, (_, i) => i).filter((c) => !known.has(c));
    const swapped = others.reverse().slice(0, hidden.length);
    const revealed = !state.bids.includes(null);
    return {
      ...state,
      rng: [1, 2, 3, 4],
      hands: state.hands.map((hand, seat) => (seat === me ? hand : swapped.splice(0, hand.length))),
      bids: state.bids.map((bid, seat) =>
        revealed || seat === me || bid === null ? bid : bid === 0 ? 1 : 0,
      ),
    };
  }

  it('a view depends on nothing hidden: other hands, the seed, unrevealed bids', () => {
    fc.assert(
      fc.property(...game, (seats, seed) => {
        playOut(seats, seed, (state) => {
          if (!state.hands.length) return;
          for (let me = 0; me < seats; me++)
            expect(JSON.stringify(viewFor(disguise(state, me), me))).toBe(
              JSON.stringify(viewFor(state, me)),
            );
        });
      }),
      { numRuns: 25 },
    );
  });
});

describe('what a view reveals', () => {
  it('shows every bid once the last one is in, and only who has bid before that', () => {
    playOut(4, 21, (state) => {
      if (!state.bids.length) return;
      const view = viewFor(state, 0);
      expect(view.hasBid).toEqual(state.bids.map((bid) => bid !== null));
      if (state.phase !== 'bidding') expect(view.bids).toEqual(state.bids);
    });
  });
});

describe('the random generator', () => {
  it('is fair over its whole range', () => {
    let state = seedRng(seedFrom(77));
    const counts = new Array<number>(10).fill(0);
    for (let i = 0; i < 50_000; i++) {
      let value: number;
      [value, state] = below(state, 10);
      counts[value]!++;
    }
    for (const count of counts) expect(Math.abs(count - 5000)).toBeLessThan(350);
  });
  it('insists on a 128-bit seed', () => expect(() => seedRng('1234')).toThrow());
});
