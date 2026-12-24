/**
 * Bot benchmarks: seat-rotated games of one bot against copies of another, with 95% intervals.
 *
 *   npm run bench                  every matchup, 1,000 games each
 *   npm run bench -- 4000 mate     more games, only matchups whose name contains "mate"
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CHARACTERS, type Brain, type Level } from '@pirate/bots';
import { totals, winners } from '@pirate/engine';
import { botGame, seeds } from './games';

const plain = (level: Level): Brain => ({ level, style: 'none', rivalWeight: 0.2 });

interface Matchup {
  name: string;
  hero: Brain;
  rival: Brain;
  seats: number;
  /** What the win rate must reach, if SPEC.md sets a target. */
  need?: (rate: number, margin: number) => boolean;
  target?: string;
}

const vs = (name: string, hero: Level, rival: Level, seats: number): Matchup => ({
  name,
  hero: plain(hero),
  rival: plain(rival),
  seats,
});

const matchups: Matchup[] = [
  {
    ...vs('mate vs 3 deckhands', 'mate', 'deckhand', 4),
    need: (rate) => rate >= 0.45,
    target: 'at least 45%',
  },
  {
    ...vs('captain vs 3 mates', 'captain', 'mate', 4),
    need: (rate, margin) => rate >= 0.45 && rate - margin > 0.35,
    target: 'at least 45%, interval above 35%',
  },
  vs('captain vs 5 mates', 'captain', 'mate', 6),
  vs('captain vs 3 deckhands', 'captain', 'deckhand', 4),
  ...(['mate', 'captain'] as const).flatMap((level) =>
    Object.values(CHARACTERS)
      // A character without a style of its own is the plain bot.
      .filter((c) => c.style !== 'none' || (level === 'captain' && c.rivalWeight !== 0.2))
      .map((c): Matchup => ({
        name: `${c.short} (${level}) vs 3 plain ${level}s`,
        hero: { level, style: c.style, rivalWeight: c.rivalWeight },
        rival: plain(level),
        seats: 4,
        need: (rate) => Math.abs(rate - 0.25) <= 0.05,
        target: '20% to 30%',
      })),
  ),
];

/** Sums over games: wins (a tie is shared), squares for the interval, and bids. */
interface Tally {
  games: number;
  wins: number;
  squares: number;
  rounds: number;
  exact: number;
  rivalRounds: number;
  rivalExact: number;
}

function run(index: number, from: number, step: number, games: number): Tally {
  const { hero, rival, seats } = matchups[index]!;
  const sum: Tally = {
    games: 0,
    wins: 0,
    squares: 0,
    rounds: 0,
    exact: 0,
    rivalRounds: 0,
    rivalExact: 0,
  };
  for (let game = from; game < games; game += step) {
    const seat = game % seats;
    const brains = Array.from({ length: seats }, (_, i) => (i === seat ? hero : rival));
    const end = botGame(brains, seeds(index * 1e6 + game));
    const best = winners(totals(end));
    const share = best.includes(seat) ? 1 / best.length : 0;
    sum.games++;
    sum.wins += share;
    sum.squares += share * share;
    for (const round of end.results)
      round.seats.forEach(({ bid, took }, i) => {
        sum[i === seat ? 'rounds' : 'rivalRounds']++;
        if (bid === took) sum[i === seat ? 'exact' : 'rivalExact']++;
      });
  }
  return sum;
}

if (process.argv[2] === 'worker') {
  const [index, from, step, games] = process.argv.slice(3).map(Number);
  process.send!(run(index!, from!, step!, games!));
} else {
  const games = Number(process.argv[2] ?? 1000);
  const filter = process.argv[3] ?? '';
  const workers = Math.max(1, Math.floor(availableParallelism() * 0.7));
  const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
  let missed = 0;
  console.log(`${games} seat-rotated games per matchup, ${workers} processes\n`);
  for (const [index, matchup] of matchups.entries()) {
    if (!matchup.name.includes(filter)) continue;
    const parts = await Promise.all(
      Array.from(
        { length: workers },
        (_, from) =>
          new Promise<Tally>((resolve, reject) => {
            const args = ['worker', index, from, workers, games].map(String);
            const child = fork(fileURLToPath(import.meta.url), args);
            child.once('message', (tally) => resolve(tally as Tally));
            child.once('error', reject);
          }),
      ),
    );
    const sum = (key: keyof Tally) => parts.reduce((total, part) => total + part[key], 0);
    const rate = sum('wins') / games;
    const margin = 1.96 * Math.sqrt((sum('squares') / games - rate * rate) / games);
    const ok = matchup.need?.(rate, margin);
    if (ok === false) missed++;
    console.log(
      `${matchup.name.padEnd(34)} wins ${percent(rate).padStart(6)} ± ${percent(margin)}` +
        `  (fair ${percent(1 / matchup.seats)})` +
        `  exact bids ${percent(sum('exact') / sum('rounds'))} vs ${percent(sum('rivalExact') / sum('rivalRounds'))}` +
        (matchup.target ? `  target ${matchup.target}: ${ok ? 'met' : 'MISSED'}` : ''),
    );
  }
  console.log(missed ? `\n${missed} target(s) missed` : '\nAll targets met');
}
