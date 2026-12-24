import { matePlay, bestIndex, bidValues, ghostCard, playOut } from './mate';
import type { Random } from './random';
import { ESCAPE, LORD, OUT, PIRATE, Sim, TIGRESS } from './sim';
import type { Tables } from './tables';

/**
 * The Captain imagines 30 ways the unseen cards could lie and plays each one to the end for
 * every choice. It never sees the real hands: the samples are guesses that fit what was shown.
 */
export const SAMPLES = 30;

/** Hands out the unseen cards at random, respecting hand sizes and shown voids. */
export function sampleDeal(known: Sim, me: number, random: Random, into: Sim): void {
  const cards: number[] = [];
  for (let s = 0; s < 4; s++)
    for (let r = 0; r < 14; r++)
      if (((known.suit[OUT * 4 + s]! & ~known.suit[me * 4 + s]!) >> r) & 1) cards.push(s * 14 + r);
  const add = (kind: number, count: number) => {
    for (let i = 0; i < count; i++) cards.push(kind);
  };
  add(ESCAPE, known.escapes[OUT]! - known.escapes[me]!);
  add(PIRATE, known.pirates[OUT]! - known.pirates[me]!);
  add(TIGRESS, known.tigress[OUT]! - known.tigress[me]!);
  add(LORD, known.lord[OUT]! - known.lord[me]!);

  const others = Array.from({ length: known.players }, (_, seat) => seat).filter((s) => s !== me);
  for (let attempt = 0; ; attempt++) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = (random() * (i + 1)) | 0;
      const swap = cards[i]!;
      cards[i] = cards[j]!;
      cards[j] = swap;
    }
    into.copy(known);
    // `left` counts up while dealing, so remember what each hand should reach.
    const used = new Uint8Array(cards.length);
    let complete = true;
    // The players with the most shown voids choose first; they are the hardest to fill.
    others.sort((a, b) => count(known.voids[b]!) - count(known.voids[a]!));
    for (const seat of others) {
      const goal = known.left[seat]!;
      const voids = attempt < 50 ? known.voids[seat]! : 0;
      into.left[seat] = 0;
      for (let i = 0; i < cards.length && into.left[seat]! < goal; i++) {
        const kind = cards[i]!;
        if (used[i] || (kind < ESCAPE && voids & (1 << ((kind / 14) | 0)))) continue;
        used[i] = 1;
        into.change(seat, kind, 1);
      }
      if (into.left[seat]! < goal) complete = false;
    }
    if (complete) return;
  }
}

const count = (bits: number) =>
  (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1) + ((bits >> 3) & 1);

const work = new Sim();
const deals = Array.from({ length: 60 }, () => new Sim());

/** The average score of chasing each bid, by playing every sampled round out for every bid. */
export function captainBidValues(
  known: Sim,
  me: number,
  tables: Tables,
  random: Random,
  samples = SAMPLES,
): number[] {
  const values = new Array<number>(known.dealt + 1).fill(0);
  for (let i = 0; i < samples; i++) {
    const deal = deals[i]!;
    sampleDeal(known, me, random, deal);
    for (let seat = 0; seat < deal.seats; seat++)
      if (seat !== me) deal.bid[seat] = bestIndex(bidValues(deal, seat, tables));
    for (let bid = 0; bid < values.length; bid++) {
      work.copy(deal);
      work.bid[me] = bid;
      playOut(work, tables, random);
      values[bid]! += work.points(me) / samples;
    }
  }
  return values;
}

/** Tries each option in each sample; best is own points minus a share of the rivals' average. */
export function captainPlay(
  known: Sim,
  me: number,
  options: readonly number[],
  tables: Tables,
  random: Random,
  rivalWeight: number,
  samples = SAMPLES,
): number {
  if (options.length === 1) return options[0]!;
  const values = new Array<number>(options.length).fill(0);
  for (let i = 0; i < samples; i++) {
    const deal = deals[i]!;
    sampleDeal(known, me, random, deal);
    options.forEach((option, o) => {
      work.copy(deal);
      work.play(me, option);
      playOut(work, tables, random);
      let rivals = 0;
      for (let seat = 0; seat < work.seats; seat++) if (seat !== me) rivals += work.points(seat);
      values[o]! += work.points(me) - (rivalWeight * rivals) / (work.seats - 1);
    });
  }
  // On a tie, trust the First Mate's instinct.
  const instinct = options.indexOf(matePlay(known, me, tables));
  const best = bestIndex(values);
  return options[instinct >= 0 && values[instinct]! >= values[best]! - 1e-9 ? instinct : best]!;
}

export { ghostCard };
