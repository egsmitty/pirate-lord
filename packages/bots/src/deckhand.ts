import type { PlayerView } from '@pirate/engine';
import type { Random } from './random';
import { ESCAPE, LORD, PIRATE, TIGRESS, TIGRESS_AS_ESCAPE, type Sim } from './sim';

/** The Deckhand: a rough count of good cards, simple play, and one careless move in five. */

export function roughValue(kind: number): number {
  if (kind === LORD) return 0.9;
  if (kind === PIRATE) return 0.7;
  if (kind === TIGRESS) return 0.55;
  if (kind === ESCAPE) return 0;
  const rank = (kind % 14) + 1;
  if (kind >= 42) return rank >= 11 ? 0.65 : rank >= 6 ? 0.35 : 0.15;
  return rank === 14 ? 0.45 : rank >= 12 ? 0.25 : 0.04;
}

export const crowding = (seats: number): number => Math.pow(4 / seats, 0.7);

export function deckhandBid(view: PlayerView, kinds: readonly number[], random: Random): number {
  const rough = kinds.reduce((sum, kind) => sum + roughValue(kind), 0) * crowding(view.seats);
  const bid = Math.round(rough + random() - 0.5);
  return Math.min(view.dealt, Math.max(0, bid));
}

/** Pirate Lord, Pirate, Jolly Roger by rank, other numbers by rank, Escape. */
function strength(option: number): number {
  if (option === LORD) return 100;
  if (option === PIRATE || option === TIGRESS || option === TIGRESS_AS_ESCAPE) return 90;
  if (option === ESCAPE) return 0;
  return (option >= 42 ? 20 : 0) + (option % 14) + 1;
}

export function deckhandPlay(
  sim: Sim,
  seat: number,
  options: readonly number[],
  random: Random,
): number {
  if (random() < 0.2) return options[Math.floor(random() * options.length)]!;
  const sorted = [...options].sort((a, b) => strength(b) - strength(a));
  const needsMore = sim.bid[seat]! > sim.took[seat]!;
  const fitting = sorted.find((option) => sim.beats(option) === needsMore);
  return fitting ?? sorted.at(-1)!;
}
