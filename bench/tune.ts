/**
 * Tries other values for the First Mate's judgment constants, on quick simulated rounds.
 *
 *   npx tsx bench/tune.ts
 *
 * Score = average points per round for one First Mate, against three Deckhands and against
 * three First Mates with the starting values. Each constant is moved in turn; a move is kept
 * only if it helps on the same deals.
 */
import { deckhandPlay, crowding, roughValue } from '../packages/bots/src/deckhand';
import { bestIndex, bidValues, matePlay, PLAY, WILLING } from '../packages/bots/src/mate';
import { randomFrom } from '../packages/bots/src/random';
import { kindOf, Sim } from '../packages/bots/src/sim';
import { TABLES } from '../packages/bots/src/tables';

const ROUNDS = Number(process.argv[2] ?? 60_000);
const all = { ...PLAY };
type Setting = { read: () => number; write: (v: number) => void; name: string; tries: number[] };
const settings: Setting[] = [
  ...(['wants', 'ducks'] as const).flatMap((who) =>
    (['special', 'follow', 'trump'] as const).map((what) => ({
      name: `${who}.${what}`,
      read: () => WILLING[who][what],
      write: (v: number) => void (WILLING[who][what] = v),
      tries: [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 1],
    })),
  ),
  ...(Object.keys(all) as (keyof typeof PLAY)[]).map((key) => ({
    name: key,
    read: () => PLAY[key],
    write: (v: number) => void (PLAY[key] = v),
    tries: [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8],
  })),
];
const start = settings.map((s) => s.read());
const apply = (values: number[]) => settings.forEach((s, i) => s.write(values[i]!));

function score(values: number[]): { points: number; exact: number } {
  const random = randomFrom('5'.padStart(32, '0'));
  const deck = Array.from({ length: 68 }, (_, card) => kindOf(card));
  const sim = new Sim();
  const options = new Int32Array(24);
  let points = 0;
  let exact = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const seats = 4;
    const dealt = 1 + (round % 10);
    const mates = round % 20 >= 10;
    for (let i = deck.length - 1; i > 0; i--) {
      const j = (random() * (i + 1)) | 0;
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    sim.reset(seats, dealt, 0, 0);
    for (let i = 0; i < seats * dealt; i++) sim.change(i % seats, deck[i]!, 1);
    const hero = Math.floor(round / 20) % seats;
    const luck = randomFrom(round.toString(16).padStart(32, '0'));
    for (let seat = 0; seat < seats; seat++) {
      if (seat === hero || mates) sim.bid[seat] = bestIndex(bidValues(sim, seat, TABLES));
      else {
        let rough = 0;
        for (let i = seat; i < seats * dealt; i += seats) rough += roughValue(deck[i]!);
        const bid = Math.round(rough * crowding(seats) + luck() - 0.5);
        sim.bid[seat] = Math.min(dealt, Math.max(0, bid));
      }
    }
    while (sim.left[0]! + sim.left[1]! > 0 || sim.played > 0) {
      const seat = sim.seatAt(sim.played);
      if (seat === hero || mates) {
        apply(seat === hero ? values : start);
        sim.play(seat, matePlay(sim, seat, TABLES));
      } else {
        const count = sim.options(seat, options);
        sim.play(seat, deckhandPlay(sim, seat, [...options.slice(0, count)], luck));
      }
    }
    points += sim.points(hero);
    if (sim.bid[hero] === sim.took[hero]) exact++;
  }
  return { points: points / ROUNDS, exact: exact / ROUNDS };
}

const show = (r: { points: number; exact: number }) =>
  `${r.points.toFixed(2)} points a round, ${(100 * r.exact).toFixed(1)}% exact`;
const values = [...start];
let best = score(values);
console.log(`start: ${show(best)}`);
for (let pass = 0; pass < 2; pass++)
  for (const [i, setting] of settings.entries())
    for (const attempt of setting.tries) {
      if (attempt === values[i]) continue;
      const trial = values.with(i, attempt);
      const result = score(trial);
      if (result.points <= best.points + 0.05) continue;
      best = result;
      values[i] = attempt;
      console.log(`${setting.name} = ${attempt}: ${show(best)}`);
    }
console.log(settings.map((s, i) => `${s.name} ${values[i]}`).join(', '));
