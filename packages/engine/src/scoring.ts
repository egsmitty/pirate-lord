import { DECK_SIZE } from './cards';
import type { Bonus } from './trick';

export const ROUNDS = 10;
export const MIN_SEATS = 2;
export const MAX_SEATS = 8;

/** Round r deals r cards, but never more than the deck allows: 9 at seven seats, 8 at eight. */
export const handSize = (round: number, seats: number): number =>
  Math.min(round, Math.floor(DECK_SIZE / seats));

export const bonusPoints = (bonus: Bonus): number =>
  10 * bonus.colored14s + 20 * bonus.black14 + 30 * bonus.pirates;

/** Points for the bid alone. `dealt` is the real hand size, cap included. */
export function bidPoints(bid: number, took: number, dealt: number): number {
  if (bid === 0) return took === 0 ? 10 * dealt : -10 * dealt;
  return bid === took ? 20 * bid : -10 * Math.abs(bid - took);
}

/** The whole round: bonuses count only on an exact bid. */
export const scoreRound = (bid: number, took: number, dealt: number, bonus: number): number =>
  bidPoints(bid, took, dealt) + (bid === took ? bonus : 0);

/** The highest total wins, and everyone tied for it shares the win. */
export function winners(totals: readonly number[]): number[] {
  const best = Math.max(...totals);
  return totals.flatMap((total, seat) => (total === best ? [seat] : []));
}
