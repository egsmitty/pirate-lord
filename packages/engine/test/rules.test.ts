import { describe, expect, it } from 'vitest';
import {
  applyAction,
  bidPoints,
  bonusInTrick,
  bonusPoints,
  CARDS,
  createGame,
  GHOST,
  handSize,
  IllegalAction,
  ledSuit,
  legalPlays,
  scoreRound,
  starterOf,
  totals,
  trickOrder,
  tricksTaken,
  turnOf,
  winnerIndex,
  winners,
  type Action,
  type GameState,
} from '../src/index';
import { cards, trick } from './notation';
import { playOut, seedFrom } from './play';

/** A game in the middle of a round, with exactly these hands and bids. */
function table(hands: string[], bids: number[], more: Partial<GameState> = {}): GameState {
  const all = cards(hands.join(', '));
  let at = 0;
  const dealt = hands.map((hand) => {
    const count = hand.split(', ').length;
    return all.slice(at, (at += count));
  });
  return {
    ...createGame({ seats: bids.length }, seedFrom(1)),
    phase: 'playing',
    round: dealt[0]!.length,
    dealer: bids.length - 1,
    leader: 0,
    hands: dealt,
    bids,
    ...more,
  };
}

const run = (state: GameState, ...actions: Action[]) => actions.reduce(applyAction, state);
const winnerOf = (text: string) => winnerIndex(trick(text)) + 1;
const legal = (played: string, hand: string) => {
  const all = [...played.split(', '), ...hand.split(', ')].join(', ');
  const plays = trick(all).slice(0, played.split(', ').length);
  const held = cards(all).slice(plays.length);
  const allowed = legalPlays(plays, held);
  return hand
    .split(', ')
    .filter((_, i) => allowed.includes(held[i]!))
    .join(', ');
};

describe('deck and deal', () => {
  it('has 68 cards: four suits of 14, 5 Escapes, 5 Pirates, 1 Tigress, 1 Pirate Lord', () => {
    const count = (kind: string) => CARDS.filter((card) => card.kind === kind).length;
    expect(CARDS).toHaveLength(68);
    expect(['number', 'escape', 'pirate', 'tigress', 'lord'].map(count)).toEqual([56, 5, 5, 1, 1]);
    const numbers = CARDS.flatMap((c) => (c.kind === 'number' ? [`${c.suit}${c.rank}`] : []));
    expect(new Set(numbers).size).toBe(56);
  });

  it('round r deals r cards at 2 to 6 seats', () => {
    for (const seats of [2, 3, 4, 5, 6])
      for (let round = 1; round <= 10; round++) expect(handSize(round, seats)).toBe(round);
  });

  it('hands are capped at 9 cards at seven seats', () => {
    expect([8, 9, 10].map((round) => handSize(round, 7))).toEqual([8, 9, 9]);
  });

  it('hands are capped at 8 cards at eight seats', () => {
    expect([7, 8, 9, 10].map((round) => handSize(round, 8))).toEqual([7, 8, 8, 8]);
  });

  it.each([7, 8])('a full game at %i seats deals and scores the capped hands', (seats) => {
    const { state } = playOut(seats, 5);
    expect(state.results.map((result) => result.dealt)).toEqual(
      Array.from({ length: 10 }, (_, i) => Math.min(i + 1, seats === 7 ? 9 : 8)),
    );
  });

  it('the whole deck is shuffled again every round', () => {
    // Under one repeated deck order, round 9's hand at seat 0 would sit inside round 10's.
    const hands: number[][] = [];
    playOut(4, 6, (state, action) => {
      if (action?.type === 'deal') hands.push([...state.hands[0]!]);
    });
    for (let round = 5; round < 10; round++) {
      const shared = hands[round - 1]!.filter((card) => hands[round]!.includes(card));
      expect(shared.length).toBeLessThan(hands[round - 1]!.length - 1);
    }
  });

  it('the first dealer is random', () => {
    const dealers = Array.from(
      { length: 200 },
      (_, i) => run(createGame({ seats: 4 }, seedFrom(i)), { type: 'start' }).dealer,
    );
    for (const seat of [0, 1, 2, 3])
      expect(dealers.filter((d) => d === seat).length).toBeGreaterThan(25);
  });

  it('the deal passes left each round and the player left of the dealer leads first', () => {
    const seen: [number, number][] = [];
    playOut(5, 3, (state, action) => {
      if (action?.type === 'deal') seen.push([state.dealer, state.leader]);
    });
    expect(seen).toHaveLength(10);
    seen.forEach(([dealer, leader], i) => {
      expect(dealer).toBe((seen[0]![0] + i) % 5);
      expect(leader).toBe((dealer + 1) % 5);
    });
  });
});

describe('bidding', () => {
  const open = () =>
    run(createGame({ seats: 3 }, seedFrom(9)), { type: 'start' }, { type: 'deal' });

  it('a bid can be changed until the last one arrives', () => {
    const state = run(
      open(),
      { type: 'bid', seat: 0, bid: 1 },
      { type: 'bid', seat: 0, bid: 0 },
      { type: 'bid', seat: 1, bid: 0 },
      { type: 'bid', seat: 2, bid: 1 },
    );
    expect(state.phase).toBe('playing');
    expect(state.bids).toEqual([0, 0, 1]);
  });

  it('a bid can never be changed after the last one arrives', () => {
    const closed = run(open(), ...[0, 1, 2].map((seat): Action => ({ type: 'bid', seat, bid: 0 })));
    expect(() => run(closed, { type: 'bid', seat: 0, bid: 1 })).toThrow(IllegalAction);
  });

  it('a bid runs from 0 to the number of cards dealt', () => {
    for (const bid of [-1, 2, 0.5, NaN])
      expect(() => run(open(), { type: 'bid', seat: 0, bid })).toThrow(IllegalAction);
  });
});

describe('at the hand cap', () => {
  /** Eight seats in round 10, where only 8 cards are dealt. */
  function capped(): GameState {
    let found: GameState | null = null;
    playOut(8, 12, (state, action) => {
      if (action?.type === 'deal' && state.round === 10) found = state;
    });
    return found!;
  }

  it('the highest bid is the number of cards dealt, not the round number', () => {
    expect(run(capped(), { type: 'bid', seat: 0, bid: 8 }).bids[0]).toBe(8);
    expect(() => run(capped(), { type: 'bid', seat: 0, bid: 9 })).toThrow(IllegalAction);
    expect(() => run(capped(), { type: 'bid', seat: 0, bid: 10 })).toThrow(IllegalAction);
  });

  it('a zero bid scores by the cards dealt, not the round number', () => {
    let state = run(
      capped(),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((seat): Action => ({ type: 'bid', seat, bid: 0 })),
    );
    while (state.phase !== 'roundEnd') {
      const seat = turnOf(state);
      if (seat === null) state = run(state, { type: 'sweep' });
      else {
        const card = legalPlays(state.trick, state.hands[seat]!)[0]!;
        state = run(
          state,
          CARDS[card]!.kind === 'tigress'
            ? { type: 'play', seat, card, as: 'escape' }
            : { type: 'play', seat, card },
        );
      }
    }
    for (const seat of state.results.at(-1)!.seats)
      expect(seat.bidPoints).toBe(seat.took ? -80 : 80);
  });
});

describe('following suit', () => {
  it('holding the led suit, you must play it', () => {
    expect(legal('P9', 'P2, P11, M5, J14')).toBe('P2, P11');
  });
  it('without the led suit, you may play anything', () => {
    expect(legal('P9', 'M5, J14, C1')).toBe('M5, J14, C1');
  });
  it("you can't trump while holding the led suit", () => {
    expect(legal('C9', 'C1, J14')).toBe('C1');
  });
  it('a led Jolly Roger must be followed too', () => {
    expect(legal('J9', 'J1, P14')).toBe('J1');
  });
  it('specials are always legal', () => {
    expect(legal('P9', 'P2, Esc, Pirate, Tig, Lord')).toBe('P2, Esc, Pirate, Tig, Lord');
  });
  it('an Escape lead leaves the suit to the next number', () => {
    expect(ledSuit(trick('Esc'))).toBeNull();
    expect(ledSuit(trick('Esc, Esc, M4'))).toBe('map');
  });
  it('a Pirate lead means no led suit for the whole trick', () => {
    expect(ledSuit(trick('Pirate, P9'))).toBeNull();
    expect(legal('Pirate, P9', 'P2, J5, M1')).toBe('P2, J5, M1');
  });
  it('a Pirate Lord lead means no led suit for the whole trick', () => {
    expect(ledSuit(trick('Lord, P9'))).toBeNull();
    expect(legal('Lord, P9', 'P2, J5')).toBe('P2, J5');
  });
  it('a Pirate after an Escape still means no led suit', () => {
    expect(ledSuit(trick('Esc, Pirate, P9'))).toBeNull();
  });
  it('a Tigress led as a Pirate means no led suit', () => {
    expect(ledSuit(trick('Tig:P, P9'))).toBeNull();
  });
  it('a Tigress led as an Escape leaves the suit to the next number', () => {
    expect(ledSuit(trick('Tig:E, P9'))).toBe('parrot');
  });
});

describe('the Tigress', () => {
  const state = table(['Tig, P1', 'P9, P10', 'P3, P4'], [1, 1, 0]);
  const tigress = state.hands[0]![0]!;
  it('must be declared when played', () => {
    expect(() => run(state, { type: 'play', seat: 0, card: tigress })).toThrow(IllegalAction);
  });
  it('no other card can be declared', () => {
    const card = state.hands[0]![1]!;
    expect(() => run(state, { type: 'play', seat: 0, card, as: 'pirate' })).toThrow(IllegalAction);
  });
  it('declared as a Pirate she beats numbers; as an Escape she loses', () => {
    expect(winnerOf('Tig:P, J14')).toBe(1);
    expect(winnerOf('Tig:E, P1')).toBe(2);
  });
  it('declared as a Pirate she loses to an earlier Pirate and to the Pirate Lord', () => {
    expect(winnerOf('Pirate, Tig:P')).toBe(1);
    expect(winnerOf('Tig:P, Lord')).toBe(2);
  });
});

describe('the win order, step by step', () => {
  it('1. the Pirate Lord beats everything, wherever it is played', () => {
    for (const text of ['Lord, Pirate, J14', 'Pirate, Lord, J14', 'J14, Pirate, Lord'])
      expect(winnerOf(text)).toBe(text.split(', ').indexOf('Lord') + 1);
  });
  it('2. otherwise the first Pirate', () => expect(winnerOf('J14, Pirate, Pirate')).toBe(2));
  it('3. otherwise the highest Jolly Roger', () => expect(winnerOf('P14, J2, J5')).toBe(3));
  it('4. otherwise the highest card of the led suit', () => {
    expect(winnerOf('P3, P9, M14, C14')).toBe(2);
  });
  it('5. all Escapes: the first one played, Tigress included', () => {
    expect(winnerOf('Esc, Esc, Esc, Esc, Esc')).toBe(1);
    expect(winnerOf('Tig:E, Esc, Esc')).toBe(1);
  });
});

describe('scoring', () => {
  it('bid 1 or more, exact: +20 for each', () => expect(bidPoints(4, 4, 9)).toBe(80));
  it('bid 1 or more, missed: -10 for each trick over or under', () => {
    expect(bidPoints(4, 6, 9)).toBe(-20);
    expect(bidPoints(4, 1, 9)).toBe(-30);
    expect(bidPoints(4, 0, 9)).toBe(-40);
  });
  it('bid 0, took nothing: +10 for each card dealt', () => expect(bidPoints(0, 0, 9)).toBe(90));
  it('bid 0, took any: -10 for each card dealt, however many were taken', () => {
    expect(bidPoints(0, 1, 9)).toBe(-90);
    expect(bidPoints(0, 5, 9)).toBe(-90);
  });
  it('bonus: +10 for each Parrot, Map or Chest 14', () => {
    expect(bonusPoints(bonusInTrick(trick('P14, M14, C14')))).toBe(30);
  });
  it('bonus: +20 for the Jolly Roger 14', () => {
    expect(bonusPoints(bonusInTrick(trick('J14, P2')))).toBe(20);
  });
  it('bonus: +30 for each Pirate captured by the Pirate Lord, a declared Tigress included', () => {
    expect(bonusPoints(bonusInTrick(trick('Pirate, Tig:P, Pirate, Lord')))).toBe(90);
    expect(bonusPoints(bonusInTrick(trick('Pirate, Tig:E, Lord')))).toBe(30);
  });
  it('bonus: a Pirate played after the Pirate Lord is not captured', () => {
    expect(bonusPoints(bonusInTrick(trick('Lord, Pirate, Tig:P')))).toBe(0);
    expect(bonusPoints(bonusInTrick(trick('Pirate, Lord, Pirate')))).toBe(30);
    expect(winnerOf('Lord, Pirate, Tig:P')).toBe(1);
  });
  it('a Pirate beating another Pirate captures nothing', () => {
    expect(bonusPoints(bonusInTrick(trick('Pirate, Pirate')))).toBe(0);
  });
  it('no bonus on a missed bid', () => {
    expect(scoreRound(2, 1, 5, 50)).toBe(-10);
    expect(scoreRound(0, 1, 5, 50)).toBe(-50);
  });

  it('a 14 counts for the winner of the trick, whoever played it', () => {
    let state = table(['J2', 'P14', 'M14'], [1, 0, 0]);
    const [a, b, c] = state.hands.map((hand) => hand[0]!);
    state = run(
      state,
      { type: 'play', seat: 0, card: a! },
      { type: 'play', seat: 1, card: b! },
      { type: 'play', seat: 2, card: c! },
      { type: 'sweep' },
    );
    const [first, second] = state.results[0]!.seats;
    expect(first).toMatchObject({ took: 1, bidPoints: 20, bonusPoints: 20, points: 40, total: 40 });
    expect(second).toMatchObject({ took: 0, bidPoints: 10, points: 10 });
  });

  it('captured Pirates are recorded even when a missed bid scores no bonus', () => {
    let state = table(['Pirate', 'Lord', 'P1'], [0, 0, 0]);
    state = run(
      state,
      ...state.hands.map((hand, seat): Action => ({ type: 'play', seat, card: hand[0]! })),
      { type: 'sweep' },
    );
    expect(state.results[0]!.seats[1]).toMatchObject({
      bonus: { pirates: 1 },
      bonusPoints: 0,
      points: -10,
    });
  });

  it('totals can go negative and add up over the rounds', () => {
    const { state } = playOut(4, 11);
    const sums = [0, 1, 2, 3].map((seat) =>
      state.results.reduce((sum, result) => sum + result.seats[seat]!.points, 0),
    );
    expect(totals(state)).toEqual(sums);
    expect(Math.min(...sums)).toBeLessThan(0);
  });

  it('ties share the win', () => {
    expect(winners([40, -10, 40])).toEqual([0, 2]);
    expect(winners([-30, -30])).toEqual([0, 1]);
    expect(winners([10, 20, 5])).toEqual([1]);
  });

  it('the game ends after round 10', () => {
    const { state } = playOut(3, 2);
    expect([state.phase, state.round, state.results.length]).toEqual(['gameOver', 10, 10]);
    expect(() => run(state, { type: 'next' })).toThrow(IllegalAction);
  });
});

describe('scoring inside a real game', () => {
  it('a missed bid of 1 or more loses its bonus', () => {
    let state = table(['J14, P1', 'M2, M3', 'M4, M5'], [1, 0, 0]);
    for (let i = 0; i < 2; i++) {
      for (const seat of [0, 1, 2].map((n) => (state.leader + n) % 3))
        state = run(state, { type: 'play', seat, card: state.hands[seat]!.at(-1)! });
      state = run(state, { type: 'sweep' });
    }
    // P1 is played first (nobody else has a Parrot), then J14: two tricks for a bid of one.
    expect(state.results[0]!.seats[0]).toMatchObject({
      took: 2,
      bonus: { black14: 1 },
      bonusPoints: 0,
      points: -10,
    });
  });
});

describe('playing a trick', () => {
  it('goes clockwise and the winner leads the next one', () => {
    let state = table(['P3, C1', 'P9, C2', 'P5, C3'], [1, 1, 0]);
    expect(trickOrder(state)).toEqual([0, 1, 2]);
    for (const seat of [0, 1, 2])
      state = run(state, { type: 'play', seat, card: state.hands[seat]![0]! });
    expect(state.phase).toBe('trickEnd');
    expect(turnOf(state)).toBeNull();
    state = run(state, { type: 'sweep' });
    expect(trickOrder(state)).toEqual([1, 2, 0]);
  });

  it('refuses a play out of turn, a card not held, and a card that breaks suit', () => {
    const state = table(['P3, C1', 'P9, C2', 'P5, C3'], [1, 1, 0]);
    const [a, b] = state.hands;
    expect(() => run(state, { type: 'play', seat: 1, card: b![0]! })).toThrow('Not your turn');
    expect(() => run(state, { type: 'play', seat: 0, card: b![0]! })).toThrow("don't hold");
    const led = run(state, { type: 'play', seat: 0, card: a![0]! });
    expect(() => run(led, { type: 'play', seat: 1, card: b![1]! })).toThrow('follow suit');
  });
});

describe('the Ghost, at two seats', () => {
  const ghostTurn: Action = { type: 'ghostPlay' };
  const playFirst = (state: GameState, seat: number): GameState =>
    run(state, { type: 'play', seat, card: state.hands[seat]![0]! });

  it('gets a third hand of the same size, and only at two seats', () => {
    for (const seats of [2, 3]) {
      const state = run(createGame({ seats }, seedFrom(4)), { type: 'start' }, { type: 'deal' });
      expect(state.hands.map((hand) => hand.length)).toEqual([1, 1, 1]);
      expect(state.bids).toHaveLength(seats);
    }
  });

  it('follows the example order: Ana Ghost Ben, Ghost Ana Ben, Ben Ghost Ana', () => {
    // Ana is seat 0 and starts the round; Ben is seat 1.
    let state = table(['P2, P3, P4', 'P5, P6, C1', 'P9, P1, P7'], [1, 1]);
    expect(trickOrder(state)).toEqual([0, GHOST, 1]);
    state = run(playFirst(run(playFirst(state, 0), ghostTurn), 1), { type: 'sweep' });
    expect(state.tricks[0]!.winner).toBe(GHOST);
    expect(trickOrder(state)).toEqual([GHOST, 0, 1]);
    state = run(playFirst(playFirst(run(state, ghostTurn), 0), 1), { type: 'sweep' });
    expect(state.tricks[1]!.winner).toBe(1);
    expect(trickOrder(state)).toEqual([1, GHOST, 0]);
  });

  it('after the Ghost wins, the round starter plays before the other player', () => {
    const state = table(['P2', 'P5', 'P9'], [1, 1], { dealer: 0, leader: GHOST });
    expect(starterOf(state)).toBe(1);
    expect(trickOrder(state)).toEqual([GHOST, 1, 0]);
  });

  it('the two players alternate as round starter', () => {
    const starters: number[] = [];
    playOut(2, 8, (state, action) => {
      if (action?.type === 'deal') starters.push(state.leader);
    });
    starters.forEach((seat, i) => expect(seat).toBe((starters[0]! + i) % 2));
  });

  it('plays the top card of its hand and ignores follow-suit', () => {
    const state = run(playFirst(table(['P2, P3', 'P5, P6', 'M9, P1'], [1, 1]), 0), ghostTurn);
    expect(state.trick[1]!.card).toBe(cards('M9')[0]);
  });

  it('its hand is dealt shuffled, not sorted', () => {
    let sorted = 0;
    playOut(2, 8, (state, action) => {
      if (action?.type !== 'deal' || state.round < 5) return;
      const hand = state.hands[GHOST]!;
      if (hand.every((card, i) => i === 0 || card > hand[i - 1]!)) sorted++;
    });
    expect(sorted).toBeLessThan(2);
  });

  it('its Tigress is always an Escape', () => {
    const state = run(playFirst(table(['P2', 'P5', 'Tig'], [1, 1]), 0), ghostTurn);
    expect(state.trick[1]).toMatchObject({ seat: GHOST, as: 'escape' });
  });

  it('players must follow a suit the Ghost leads', () => {
    let state = table(['P2, M3', 'M5, P6', 'M9, P1'], [1, 1], { leader: GHOST });
    state = run(state, ghostTurn);
    const [parrot, map] = state.hands[0]!;
    expect(() => run(state, { type: 'play', seat: 0, card: parrot! })).toThrow('follow suit');
    expect(run(state, { type: 'play', seat: 0, card: map! }).trick).toHaveLength(2);
  });

  it('what it wins is lost: its 14s score for nobody', () => {
    let state = table(['P2', 'P14', 'J3'], [0, 0]);
    state = run(playFirst(run(playFirst(state, 0), ghostTurn), 1), { type: 'sweep' });
    expect(tricksTaken(state, GHOST)).toBe(1);
    expect(state.results[0]!.seats).toHaveLength(2);
    expect(state.results[0]!.seats.map((seat) => seat.points)).toEqual([10, 10]);
  });

  it('a Pirate it played still earns +30 when your Pirate Lord captures it', () => {
    let state = table(['P2', 'Lord', 'Pirate'], [0, 1]);
    state = run(playFirst(run(playFirst(state, 0), ghostTurn), 1), { type: 'sweep' });
    expect(state.results[0]!.seats[1]).toMatchObject({ bonusPoints: 30, points: 50 });
  });

  it('nobody can play for it, and it never bids', () => {
    const state = playFirst(table(['P2', 'P5', 'M9'], [1, 1]), 0);
    expect(() => playFirst(state, GHOST)).toThrow(IllegalAction);
    const bidding = run(createGame({ seats: 2 }, seedFrom(4)), { type: 'start' }, { type: 'deal' });
    expect(() => run(bidding, { type: 'bid', seat: GHOST, bid: 0 })).toThrow(IllegalAction);
  });
});
