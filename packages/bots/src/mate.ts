import type { Tables } from './tables';
import type { Sim } from './sim';
import { BITS, ESCAPE, LED_OPEN, LORD, OUT, PIRATE, TIGRESS, TIGRESS_AS_ESCAPE } from './sim';

/**
 * The First Mate: bids from learned chances and plays the odds card by card. The Captain
 * imagines whole rounds of First Mates, so this has to be fast as well as good.
 */

/** Columns of the learned tables: 14 colored ranks, 14 Jolly Rogers, Escape, Pirate, Lord. */
export const COLUMNS = 31;
const ESCAPE_COLUMN = 28;
const PIRATE_COLUMN = 29;
const LORD_COLUMN = 30;

/** `wants` decides what the Tigress counts as: a Pirate when wanting tricks, else an Escape. */
export function column(kind: number, wants: boolean): number {
  if (kind < 42) return kind % 14;
  if (kind < ESCAPE) return kind - 28;
  if (kind === ESCAPE || kind === TIGRESS_AS_ESCAPE) return ESCAPE_COLUMN;
  if (kind === LORD) return LORD_COLUMN;
  if (kind === TIGRESS && !wants) return ESCAPE_COLUMN;
  return PIRATE_COLUMN;
}

/** Calls back with every card in a hand, by kind. */
function eachCard(sim: Sim, seat: number, visit: (kind: number) => void): void {
  for (let s = 0; s < 4; s++) {
    let ranks = sim.suit[seat * 4 + s]!;
    while (ranks) {
      const bit = 31 - Math.clz32(ranks);
      ranks ^= 1 << bit;
      visit(s * 14 + bit);
    }
  }
  for (let i = sim.escapes[seat]!; i > 0; i--) visit(ESCAPE);
  for (let i = sim.pirates[seat]!; i > 0; i--) visit(PIRATE);
  if (sim.tigress[seat]) visit(TIGRESS);
  if (sim.lord[seat]) visit(LORD);
}

/**
 * Cards aren't really independent: two that would each win a trick often meet in the same one.
 * Bidding on the learned chances at face value is therefore too bold. Benchmarks of 2,000 games
 * for 1, .95, .9, .85 and .8 showed exact bids rising from 56% to 62%.
 */
const TRUST = 0.8;

/** What each bid from 0 up is worth on average, treating the cards as independent. */
export function bidValues(sim: Sim, seat: number, tables: Tables): number[] {
  const { dealt } = sim;
  const wanting = tables.row(sim.seats, dealt, true);
  const ducking = tables.row(sim.seats, dealt, false);
  // chance[j] is P(j): the chance of taking exactly j tricks, built up one card at a time.
  const chance = new Array<number>(dealt + 1).fill(0);
  chance[0] = 1;
  let safe = 1;
  let counted = 0;
  eachCard(sim, seat, (kind) => {
    const takes = wanting[column(kind, true)]! * TRUST;
    safe *= 1 - ducking[column(kind, false)]!;
    counted++;
    for (let j = counted; j > 0; j--) chance[j] = chance[j]! * (1 - takes) + chance[j - 1]! * takes;
    chance[0]! *= 1 - takes;
  });
  const values = [(2 * safe - 1) * 10 * dealt];
  for (let bid = 1; bid <= dealt; bid++) {
    let value = 0;
    for (let j = 0; j <= dealt; j++)
      value += chance[j]! * (j === bid ? 20 * bid : -10 * Math.abs(j - bid));
    values.push(value);
  }
  return values;
}

export function bestIndex(values: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i]! > values[best]!) best = i;
  return best;
}

/**
 * How often a player who could hold a beating card really uses it. Measured in self-play by
 * `npm run learn`, for a player who still wants tricks and for one who doesn't.
 */
export interface Willing {
  special: number;
  follow: number;
  trump: number;
}
export const WILLING: { wants: Willing; ducks: Willing } = {
  wants: { special: 1, follow: 1, trump: 0 },
  ducks: { special: 0.9, follow: 0.9, trump: 0 },
};

/** The choices of the play recipe that aren't fixed by the spec. */
export const PLAY = {
  /** Two chances of winning this close count as equal when ducking. */
  equal: 0.1,
  /** What an Escape is worth keeping when a card must be thrown away. */
  escapeKeep: 0.4,
};

// Powers of (1 - f) are needed constantly, so they are looked up. f is rounded to 1/128.
const STEPS = 128;
const POWER = new Float64Array((STEPS + 1) * 69);
for (let f = 0; f <= STEPS; f++)
  for (let k = 0; k < 69; k++) POWER[f * 69 + k] = Math.pow(1 - f / STEPS, k);

const options = new Int32Array(24);
const chances = new Float64Array(24);
const unseen = new Int32Array(4);
const counts = new Int32Array(4);

/** Fills `chances` with the estimated chance that each option ends up winning this trick. */
function estimate(sim: Sim, seat: number, count: number): void {
  let total = 0;
  for (let s = 0; s < 4; s++) {
    unseen[s] = sim.suit[OUT * 4 + s]! & ~sim.suit[seat * 4 + s]!;
    counts[s] = BITS[unseen[s]!]!;
    total += counts[s]!;
  }
  const lords = sim.lord[OUT]! - sim.lord[seat]!;
  const purePirates = sim.pirates[OUT]! - sim.pirates[seat]!;
  const tigress = sim.tigress[OUT]! - sim.tigress[seat]!;
  const pirates = purePirates + tigress;
  total += lords + pirates + sim.escapes[OUT]! - sim.escapes[seat]!;

  for (let i = 0; i < count; i++) {
    const option = options[i]!;
    const never = option === ESCAPE || option === TIGRESS_AS_ESCAPE || !sim.beats(option);
    chances[i] = never ? 0 : 1;
  }

  for (let position = sim.played + 1; position < sim.players; position++) {
    const other = sim.seatAt(position);
    const ghost = sim.isGhost(other);
    const shown = sim.voids[other]!;
    let pool = total;
    for (let s = 0; s < 4; s++) if (shown & (1 << s)) pool -= counts[s]!;
    const f = Math.min(1, sim.left[other]! / Math.max(1, pool));
    const base = Math.round(f * STEPS) * 69;
    const will = sim.bid[other]! > sim.took[other]! ? WILLING.wants : WILLING.ducks;
    const noLord = 1 - (1 - POWER[base + lords]!) * will.special;
    const noPirate = 1 - (1 - POWER[base + pirates]!) * will.special;

    for (let i = 0; i < count; i++) {
      if (chances[i] === 0) continue;
      const option = options[i]!;
      if (option === LORD) continue;
      const isPirate = option === PIRATE || option === TIGRESS;
      const suit = (option / 14) | 0;
      const higher = isPirate ? 0 : BITS[unseen[suit]! >> ((option % 14) + 1)]!;
      if (ghost) {
        // The Ghost turns over one unseen card, whatever it is.
        const beaters =
          lords + (isPirate ? 0 : purePirates + higher + (suit === 3 ? 0 : counts[3]!));
        chances[i]! *= 1 - beaters / Math.max(1, total);
        continue;
      }
      let holds = noLord;
      if (!isPirate) {
        holds *= noPirate;
        const led = sim.led === LED_OPEN ? suit : sim.led;
        const lacksLed = led > 3 || shown & (1 << led) ? 1 : POWER[base + counts[led]!]!;
        if (suit === 3) {
          const over = 1 - POWER[base + higher]!;
          holds *= led === 3 ? 1 - over * will.follow : 1 - lacksLed * over * will.trump;
        } else {
          if (!(shown & (1 << suit))) holds *= 1 - (1 - POWER[base + higher]!) * will.follow;
          const trumps = shown & 8 ? 0 : 1 - POWER[base + counts[3]!]!;
          holds *= 1 - lacksLed * trumps * will.trump;
        }
      }
      chances[i]! *= holds;
    }
  }
}

/** The option a First Mate plays from this seat, knowing only its own hand and what was shown. */
export function matePlay(sim: Sim, seat: number, tables: Tables): number {
  const count = sim.options(seat, options);
  if (count === 1) return options[0]!;
  estimate(sim, seat, count);
  const needed = sim.bid[seat]! - sim.took[seat]!;
  const cards = sim.left[seat]!;

  if (needed > 0) {
    const worth = tables.row(sim.seats, cards, true);
    const keep = (option: number) =>
      option === ESCAPE
        ? PLAY.escapeKeep
        : worth[column(option === TIGRESS_AS_ESCAPE ? TIGRESS : option, true)]!;
    const sure = sim.played === sim.players - 1 ? 1 : 0.7;
    let holder = -1;
    let likeliest = 0;
    let weakest = 0;
    for (let i = 0; i < count; i++) {
      if (chances[i]! >= sure && (holder < 0 || keep(options[i]!) < keep(options[holder]!)))
        holder = i;
      if (chances[i]! > chances[likeliest]!) likeliest = i;
      if (keep(options[i]!) < keep(options[weakest]!)) weakest = i;
    }
    if (holder >= 0) return options[holder]!;
    const mustWin = needed >= cards && chances[likeliest]! > 0;
    return options[mustWin || chances[likeliest]! >= 0.45 ? likeliest : weakest]!;
  }

  const danger = tables.row(sim.seats, cards, false);
  let lowest = 1;
  for (let i = 0; i < count; i++) lowest = Math.min(lowest, chances[i]!);
  let pick = -1;
  for (let i = 0; i < count; i++) {
    if (chances[i]! > lowest + PLAY.equal) continue;
    if (pick < 0 || dangerOf(danger, options[i]!) > dangerOf(danger, options[pick]!)) pick = i;
  }
  return options[pick]!;
}

const dangerOf = (danger: Float64Array, option: number): number =>
  danger[column(option === TIGRESS ? PIRATE : option, false)]!;

/** Plays the rest of the round with a First Mate in every seat. */
export function playOut(sim: Sim, tables: Tables, random: () => number): void {
  while (sim.left[0]! + sim.left[1]! + (sim.ghost ? sim.left[2]! : 0) > 0 || sim.played > 0) {
    const seat = sim.seatAt(sim.played);
    sim.play(seat, sim.isGhost(seat) ? ghostCard(sim, random) : matePlay(sim, seat, tables));
  }
}

/** The Ghost's cards come in random order, and its Tigress is always an Escape. */
export function ghostCard(sim: Sim, random: () => number): number {
  let skip = (random() * sim.left[2]!) | 0;
  let found = ESCAPE;
  eachCard(sim, 2, (kind) => {
    if (skip-- === 0) found = kind === TIGRESS ? TIGRESS_AS_ESCAPE : kind;
  });
  return found;
}
