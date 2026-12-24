/**
 * Stress run: whole games by mixed bots at 2 to 8 seats, with the rules checked from outside
 * after every single action, and each game replayed from its log. Any problem ends the run.
 *
 *   npm run stress                 10,000 games
 *   npm run stress -- 500          fewer
 */
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CHARACTERS, chooseBid, choosePlay, type Brain } from '@pirate/bots';
import {
  applyAction,
  createGame,
  GHOST,
  handSize,
  replay,
  ROUNDS,
  turnOf,
  viewFor,
  type Action,
  type GameState,
} from '@pirate/engine';
import { seeds } from './games';

/** Deal, bids, plays with sweeps, and "next": no game can take more actions than this. */
const MOST_ACTIONS = 1200;
const CREW = Object.values(CHARACTERS);

interface Tally {
  games: number;
  actions: number;
  decisions: number;
  slowest: number;
  slow: number;
  bySeats: Record<number, number>;
}

function check(state: GameState): void {
  const { hands, trick, tricks } = state;
  const dealt = handSize(state.round, state.config.seats);
  const cards = [
    ...hands.flat(),
    ...trick.map((play) => play.card),
    // At the end of a trick it is both on the table and already in the pile.
    ...tricks
      .slice(0, state.phase === 'trickEnd' ? -1 : undefined)
      .flatMap((it) => it.plays.map((play) => play.card)),
  ];
  assert.equal(new Set(cards).size, cards.length, 'no card is in two places');
  if (state.phase === 'bidding' || state.phase === 'playing' || state.phase === 'trickEnd')
    assert.equal(cards.length, hands.length * dealt, 'every dealt card is somewhere');
  if (state.phase === 'roundEnd') {
    assert.equal(tricks.length, dealt, 'one winner per trick');
    assert.ok(hands.every((hand) => hand.length === 0));
  }
}

function play(seats: number, seed: () => string, dice: () => number, tally: Tally): void {
  const brains: Brain[] = Array.from({ length: seats }, () => {
    const { style, rivalWeight } = CREW[Math.floor(dice() * CREW.length)]!;
    // One seat in five is a Captain, who thinks far longer than the others.
    const level = dice() < 0.2 ? 'captain' : dice() < 0.5 ? 'deckhand' : 'mate';
    return { level, style, rivalWeight };
  });
  const dealSeed = seed();
  const log: Action[] = [];
  let state = createGame({ seats }, dealSeed);
  const act = (action: Action) => {
    log.push(action);
    state = applyAction(state, action);
    check(state);
  };
  const timed = <T>(decide: () => T): T => {
    const start = performance.now();
    const decision = decide();
    const took = performance.now() - start;
    tally.decisions++;
    tally.slowest = Math.max(tally.slowest, took);
    if (took > 50) tally.slow++;
    return decision;
  };
  act({ type: 'start' });
  while (state.phase !== 'gameOver') {
    assert.ok(log.length < MOST_ACTIONS, 'the game goes on forever');
    const seat = state.phase === 'bidding' ? state.bids.indexOf(null) : turnOf(state);
    if (state.phase === 'dealing') act({ type: 'deal' });
    else if (state.phase === 'bidding') {
      const bid = timed(() => chooseBid(viewFor(state, seat!), brains[seat!]!, seed()));
      act({ type: 'bid', seat: seat!, bid });
    } else if (state.phase === 'playing') {
      if (seats === 2 && seat === GHOST) act({ type: 'ghostPlay' });
      else {
        const choice = timed(() => choosePlay(viewFor(state, seat!), brains[seat!]!, seed()));
        act({ type: 'play', seat: seat!, ...choice });
      }
    } else act({ type: state.phase === 'trickEnd' ? 'sweep' : 'next' });
  }
  assert.equal(state.results.length, ROUNDS);
  assert.deepEqual(replay({ seats }, dealSeed, log), state, 'the log replays to the same game');
  tally.games++;
  tally.actions += log.length;
  tally.bySeats[seats] = (tally.bySeats[seats] ?? 0) + 1;
}

if (process.argv[2] === 'worker') {
  const [from, step, games] = process.argv.slice(3).map(Number) as [number, number, number];
  const tally: Tally = { games: 0, actions: 0, decisions: 0, slowest: 0, slow: 0, bySeats: {} };
  for (let game = from; game < games; game += step) {
    let n = game * 7919 + 1;
    const dice = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const seats = 2 + (game % 7);
    try {
      play(seats, seeds(9e6 + game), dice, tally);
    } catch (error) {
      console.error(`Game ${game} with ${seats} seats failed:`, error);
      process.exit(1);
    }
  }
  process.send!(tally);
} else {
  const games = Number(process.argv[2] ?? 10_000);
  const workers = Math.max(1, Math.floor(availableParallelism() * 0.7));
  const started = Date.now();
  const parts = await Promise.all(
    Array.from(
      { length: workers },
      (_, from) =>
        new Promise<Tally>((resolve, reject) => {
          const child = fork(
            fileURLToPath(import.meta.url),
            ['worker', from, workers, games].map(String),
          );
          let tally: Tally | null = null;
          child.once('message', (message) => (tally = message as Tally));
          child.once('exit', () => (tally ? resolve(tally) : reject(new Error('A game failed'))));
        }),
    ),
  ).catch((error: Error) => {
    console.error(`${error.message}. See above.`);
    process.exit(1);
  });
  const sum = (key: 'games' | 'actions' | 'decisions' | 'slow') =>
    parts.reduce((total, part) => total + part[key], 0);
  for (const seats of [2, 3, 4, 5, 6, 7, 8])
    console.log(
      `${seats} seats: ${parts.reduce((n, it) => n + (it.bySeats[seats] ?? 0), 0)} games`,
    );
  console.log(
    `\n${sum('games').toLocaleString('en')} games finished, ${sum('actions').toLocaleString('en')} actions checked, every game replayed. No crash, no stuck game.`,
  );
  console.log(
    `${sum('decisions').toLocaleString('en')} bot decisions; the slowest took ${Math.max(...parts.map((it) => it.slowest)).toFixed(0)} ms, ${sum('slow')} took over 50 ms (with ${workers} processes running at once).`,
  );
  console.log(`${Math.round((Date.now() - started) / 1000)} s`);
}
