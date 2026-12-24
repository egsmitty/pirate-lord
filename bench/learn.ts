/**
 * Learns the First Mate's tables by self-play (a one-off job; the result is committed).
 *
 *   npm run learn
 *
 * For every seat count and hand size it plays 30,000 rounds, replaces each card's chance with
 * how often that card really took a trick, and repeats. In half the rounds one random seat is
 * made to bid zero, to learn how cards behave for someone ducking.
 */
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crowding, roughValue } from '../packages/bots/src/deckhand';
import {
  bestIndex,
  bidValues,
  column,
  COLUMNS,
  ghostCard,
  matePlay,
} from '../packages/bots/src/mate';
import { randomFrom } from '../packages/bots/src/random';
import { kindOf, Sim, TIGRESS, TIGRESS_AS_ESCAPE } from '../packages/bots/src/sim';
import { cells, Tables } from '../packages/bots/src/tables';

const ROUNDS = 30_000;
const REPEATS = 3;
const FILE = fileURLToPath(new URL('../packages/bots/src/tables.json', import.meta.url));

function learnSeats(seats: number): Record<string, number[]> {
  const tables = new Tables({});
  const mine = cells().filter(([s]) => s === seats);
  for (const [, dealt] of mine) {
    const start = (wants: boolean) => {
      const row = new Float64Array(COLUMNS);
      for (let kind = 0; kind < 60; kind++) {
        if (kind === TIGRESS) continue;
        row[column(kind, wants)] = Math.min(0.97, roughValue(kind) * crowding(seats));
      }
      return row;
    };
    tables.set(seats, dealt, true, start(true));
    tables.set(seats, dealt, false, start(false));
  }
  const deck = Array.from({ length: 68 }, (_, card) => kindOf(card));
  const sim = new Sim();
  for (let repeat = 0; repeat < REPEATS; repeat++) {
    const results: [number, boolean, Float64Array][] = [];
    for (const [, dealt] of mine) {
      const random = randomFrom(
        (seats * 1000 + dealt * 10 + repeat).toString(16).padStart(32, '0'),
      );
      const won = [new Float64Array(COLUMNS), new Float64Array(COLUMNS)];
      const held = [new Float64Array(COLUMNS), new Float64Array(COLUMNS)];
      for (let round = 0; round < ROUNDS; round++) {
        for (let i = deck.length - 1; i > 0; i--) {
          const j = (random() * (i + 1)) | 0;
          [deck[i], deck[j]] = [deck[j]!, deck[i]!];
        }
        const starter = round % seats;
        sim.reset(seats, dealt, starter, starter);
        for (let i = 0; i < sim.players * dealt; i++) sim.change(i % sim.players, deck[i]!, 1);
        for (let seat = 0; seat < seats; seat++)
          sim.bid[seat] = bestIndex(bidValues(sim, seat, tables));
        if (round % 2 === 0) sim.bid[(random() * seats) | 0] = 0;
        for (let trick = 0; trick < dealt; trick++) {
          let winnerKind = 0;
          let winnerSeat = 0;
          for (let position = 0; position < sim.players; position++) {
            const seat = sim.seatAt(sim.played);
            const option = sim.isGhost(seat) ? ghostCard(sim, random) : matePlay(sim, seat, tables);
            const kind = option === TIGRESS_AS_ESCAPE ? TIGRESS : option;
            if (!sim.isGhost(seat)) {
              const wants = sim.bid[seat]! > 0;
              held[wants ? 1 : 0]![column(kind, wants)]!++;
            }
            if (sim.beats(option)) [winnerKind, winnerSeat] = [kind, seat];
            sim.play(seat, option);
          }
          if (sim.isGhost(winnerSeat)) continue;
          const wants = sim.bid[winnerSeat]! > 0;
          won[wants ? 1 : 0]![column(winnerKind, wants)]!++;
        }
      }
      for (const wants of [false, true]) {
        const w = won[wants ? 1 : 0]!;
        const h = held[wants ? 1 : 0]!;
        const old = tables.row(seats, dealt, wants);
        results.push([
          dealt,
          wants,
          // A card hardly ever seen keeps its old value.
          w.map((value, i) => (h[i]! < 50 ? old[i]! : value / h[i]!)),
        ]);
      }
    }
    for (const [dealt, wants, row] of results) tables.set(seats, dealt, wants, row);
  }
  const data: Record<string, number[]> = {};
  for (const [, dealt] of mine)
    for (const wants of [true, false])
      data[`${seats}-${dealt}-${wants ? 1 : 0}`] = [...tables.row(seats, dealt, wants)].map(
        (value) => Math.round(value * 1000) / 1000,
      );
  return data;
}

if (process.argv[2]) {
  process.send!(learnSeats(Number(process.argv[2])));
} else {
  const started = Date.now();
  const parts = await Promise.all(
    [2, 3, 4, 5, 6, 7, 8].map(
      (seats) =>
        new Promise<Record<string, number[]>>((resolve, reject) => {
          const child = fork(fileURLToPath(import.meta.url), [String(seats)]);
          child.once('message', (data) => resolve(data as Record<string, number[]>));
          child.once('error', reject);
        }),
    ),
  );
  const lines = Object.entries(Object.assign({}, ...parts) as Record<string, number[]>).map(
    ([key, row]) => `  "${key}": ${JSON.stringify(row)}`,
  );
  writeFileSync(FILE, `{\n${lines.join(',\n')}\n}\n`);
  console.log(`Learned ${lines.length} rows in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}
