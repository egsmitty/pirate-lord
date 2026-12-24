import { describe, expect, it } from 'vitest';
import {
  applyAction,
  GHOST,
  info,
  legalPlays,
  totals,
  turnOf,
  viewFor,
  winnerIndex,
  type GameState,
} from '@pirate/engine';
import { playOut, seedFrom } from '../../engine/test/play';
import {
  CHARACTERS,
  chooseBid,
  choosePlay,
  LEVELS,
  remember,
  styledBid,
  type Brain,
} from '../src/index';
import { sampleDeal } from '../src/captain';
import { randomFrom } from '../src/random';
import { kindOf, optionOf, OUT, Sim } from '../src/sim';

const brain = (level: Brain['level'], style: Brain['style'] = 'none'): Brain => ({
  level,
  style,
  rivalWeight: 0.2,
});

describe('the fast simulator', () => {
  it.each([2, 3, 5, 8])(
    'agrees with the engine on every play of whole games at %i seats',
    (seats) => {
      const sim = new Sim();
      const options = new Int32Array(24);
      for (let seed = 1; seed <= 30; seed++) {
        let before: GameState | null = null;
        playOut(seats, seed, (state, action) => {
          if (action?.type === 'deal') {
            sim.reset(seats, state.hands[0]!.length, state.leader, state.leader);
            state.hands.forEach((hand, seat) =>
              hand.forEach((card) => sim.change(seat, kindOf(card), 1)),
            );
          } else if (action?.type === 'play' || action?.type === 'ghostPlay') {
            const { seat, card, as } = state.trick.at(-1)!;
            expect(sim.seatAt(sim.played)).toBe(seat);
            if (seat !== GHOST || seats > 2) {
              const allowed = new Set(
                legalPlays(before!.trick, before!.hands[seat]!).flatMap((c) =>
                  info(c).kind === 'tigress' ? [58, 60] : [kindOf(c)],
                ),
              );
              expect(new Set(options.slice(0, sim.options(seat, options)))).toEqual(allowed);
            }
            const beats = sim.beats(optionOf(card, as));
            expect(beats).toBe(winnerIndex(state.trick) === state.trick.length - 1);
            sim.play(seat, optionOf(card, as));
          } else if (action?.type === 'bid') sim.bid[action.seat] = action.bid;
          else if (state.phase === 'roundEnd') {
            state.results.at(-1)!.seats.forEach((result, seat) => {
              expect(sim.took[seat]).toBe(result.took);
              expect(sim.points(seat)).toBe(result.points);
              expect(sim.bonus[seat]).toBe(
                10 * result.bonus.colored14s +
                  20 * result.bonus.black14 +
                  30 * result.bonus.pirates,
              );
            });
          }
          before = state;
        });
      }
    },
  );
});

describe('what a bot remembers', () => {
  it('hand sizes, unseen cards and tricks taken match the public facts', () => {
    playOut(4, 5, (state) => {
      if (state.phase !== 'playing') return;
      const sim = remember(viewFor(state, 1));
      expect([0, 1, 2, 3].map((seat) => sim.left[seat])).toEqual(state.hands.map((h) => h.length));
      expect(sim.left[OUT]).toBe(68 - state.tricks.length * 4 - state.trick.length);
      expect([...sim.took.slice(0, 4)]).toEqual(viewFor(state, 1).took);
      expect(sim.played).toBe(state.trick.length);
    });
  });

  it('sampled deals fit the hand sizes and the voids shown, and hold my real hand', () => {
    const random = randomFrom(seedFrom(3));
    playOut(4, 9, (state) => {
      if (state.phase !== 'playing' || state.round < 6) return;
      const known = remember(viewFor(state, 0));
      const deal = new Sim();
      sampleDeal(known, 0, random, deal);
      let inHands = 0;
      for (let seat = 0; seat < 4; seat++) {
        expect(deal.left[seat]).toBe(state.hands[seat]!.length);
        inHands += deal.left[seat]!;
        for (let s = 0; s < 4; s++) {
          if (known.voids[seat]! & (1 << s) && seat !== 0) expect(deal.suit[seat * 4 + s]).toBe(0);
          expect(deal.suit[seat * 4 + s]! & ~deal.suit[OUT * 4 + s]!).toBe(0);
        }
      }
      expect(inHands).toBeLessThanOrEqual(deal.left[OUT]!);
      expect([...deal.suit.slice(0, 4)]).toEqual([...known.suit.slice(0, 4)]);
    });
  });
});

describe('bots never peek', () => {
  /** The same game as this seat sees it, with every hidden card changed. */
  function otherWorld(state: GameState, me: number): GameState {
    const known = new Set([
      ...state.hands[me]!,
      ...state.tricks.flatMap((trick) => trick.plays).map((play) => play.card),
      ...state.trick.map((play) => play.card),
    ]);
    const hidden = Array.from({ length: 68 }, (_, i) => 67 - i).filter((card) => !known.has(card));
    return {
      ...state,
      rng: [9, 9, 9, 9],
      hands: state.hands.map((hand, seat) => (seat === me ? hand : hidden.splice(0, hand.length))),
    };
  }

  it.each(LEVELS)('%s: same view, same seed, same decision, whatever the others hold', (level) => {
    for (const seats of [2, 4, 7]) {
      let step = 0;
      playOut(seats, 40 + seats, (state) => {
        step++;
        if (level === 'captain' && step % 5) return;
        const seed = seedFrom(step);
        if (state.phase === 'bidding') {
          const mine = viewFor(state, 0);
          const other = viewFor(otherWorld(state, 0), 0);
          expect(chooseBid(other, brain(level), seed)).toBe(chooseBid(mine, brain(level), seed));
        }
        const seat = turnOf(state);
        if (seat === null || (seats === 2 && seat === GHOST)) return;
        expect(choosePlay(viewFor(otherWorld(state, seat), seat), brain(level), seed)).toEqual(
          choosePlay(viewFor(state, seat), brain(level), seed),
        );
      });
    }
  });
});

describe('style without sabotage', () => {
  const values = [12, 20, 18, 11, -30];
  const random = () => 0.99;
  it('picks only among bids nearly as good as the best', () => {
    expect(styledBid(values, 'none', random)).toBe(1);
    expect(styledBid(values, 'cautious', random)).toBe(0);
    expect(styledBid(values, 'zeroLover', random)).toBe(0);
    expect(styledBid(values, 'bold', random)).toBe(2);
    expect(styledBid(values, 'random', random)).toBe(2);
    expect(styledBid([-60, 20, 5], 'zeroLover', random)).toBe(1);
    expect(styledBid([-60, 20, 5], 'cautious', random)).toBe(1);
  });
  it('only Widow Vance weighs her rivals more', () => {
    for (const { id, rivalWeight } of Object.values(CHARACTERS))
      expect(rivalWeight).toBe(id === 'vance' ? 0.35 : 0.2);
  });
});

describe('whole games', () => {
  it.each([2, 4, 8])('mixed levels finish a legal game at %i seats', (seats) => {
    const { state } = botGame(seats, 7);
    expect(state.phase).toBe('gameOver');
    expect(totals(state)).toHaveLength(seats);
  });
});

function botGame(seats: number, seed: number) {
  let n = 0;
  let state = playOut(seats, seed).state;
  state = { ...state, phase: 'lobby', results: [], round: 0, hands: [], bids: [], tricks: [] };
  state = applyAction(state, { type: 'start' });
  while (state.phase !== 'gameOver') {
    const next = seedFrom(++n);
    if (state.phase === 'dealing') state = applyAction(state, { type: 'deal' });
    else if (state.phase === 'bidding') {
      const seat = state.bids.indexOf(null);
      const bid = chooseBid(viewFor(state, seat), brain(LEVELS[seat % 3]!), next);
      state = applyAction(state, { type: 'bid', seat, bid });
    } else if (state.phase === 'playing') {
      const seat = turnOf(state)!;
      if (seats === 2 && seat === GHOST) state = applyAction(state, { type: 'ghostPlay' });
      else {
        const choice = choosePlay(viewFor(state, seat), brain(LEVELS[seat % 3]!), next);
        state = applyAction(state, { type: 'play', seat, ...choice });
      }
    } else state = applyAction(state, { type: state.phase === 'trickEnd' ? 'sweep' : 'next' });
  }
  return { state };
}
