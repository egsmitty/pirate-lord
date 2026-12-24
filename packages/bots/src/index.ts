import { info, type Card, type Declared, type PlayerView } from '@pirate/engine';
import { captainBidValues, captainPlay } from './captain';
import type { Level, Style } from './characters';
import { deckhandBid, deckhandPlay } from './deckhand';
import { bestIndex, bidValues, matePlay } from './mate';
import { randomFrom, type Random } from './random';
import { kindOf, OUT, optionOf, Sim } from './sim';
import { TABLES } from './tables';

export * from './characters';
export * from './banter';

/** How a bot thinks. It is handed a player's view and a seed, and nothing else exists for it. */
export interface Brain {
  readonly level: Level;
  readonly style: Style;
  readonly rivalWeight: number;
}

/** Style may only choose among bids worth nearly as much as the best one. */
const MARGIN: Record<Style, number> = { none: 0, cautious: 10, zeroLover: 10, bold: 5, random: 5 };

export function styledBid(values: readonly number[], style: Style, random: Random): number {
  const best = bestIndex(values);
  const near = values.flatMap((value, bid) =>
    value >= values[best]! - MARGIN[style] ? [bid] : [],
  );
  switch (style) {
    case 'none':
      return best;
    case 'cautious':
      return near[0]!;
    case 'bold':
      return near.at(-1)!;
    case 'zeroLover':
      return near[0] === 0 ? 0 : best;
    case 'random':
      return near[Math.floor(random() * near.length)]!;
  }
}

export function chooseBid(view: PlayerView, brain: Brain, seed: string): number {
  const random = randomFrom(seed);
  if (brain.level === 'deckhand') return deckhandBid(view, view.hand.map(kindOf), random);
  const sim = remember(view);
  const values =
    brain.level === 'mate'
      ? bidValues(sim, view.me, TABLES)
      : captainBidValues(sim, view.me, TABLES, random);
  return styledBid(values, brain.style, random);
}

export function choosePlay(
  view: PlayerView,
  brain: Brain,
  seed: string,
): { card: Card; as?: Declared } {
  const random = randomFrom(seed);
  const sim = remember(view);
  // Equal cards (two Escapes, two Pirates) are one option.
  const options = [
    ...new Set(
      view.legal.flatMap((card) =>
        info(card).kind === 'tigress'
          ? [optionOf(card, 'pirate'), optionOf(card, 'escape')]
          : [kindOf(card)],
      ),
    ),
  ];
  const option =
    brain.level === 'deckhand'
      ? deckhandPlay(sim, view.me, options, random)
      : brain.level === 'mate'
        ? matePlay(sim, view.me, TABLES)
        : captainPlay(sim, view.me, options, TABLES, random, brain.rivalWeight);
  for (const card of view.legal) {
    if (info(card).kind !== 'tigress') {
      if (kindOf(card) === option) return { card };
    } else {
      for (const as of ['pirate', 'escape'] as const)
        if (optionOf(card, as) === option) return { card, as };
    }
  }
  throw new Error('A bot chose a card it may not play');
}

/** Rebuilds what this seat knows by watching the round's public plays again. */
export function remember(view: PlayerView): Sim {
  const sim = new Sim();
  sim.reset(view.seats, view.dealt, view.starter, view.starter);
  // Every hand starts full; the cards in it are unknown, only their number counts.
  for (let seat = 0; seat < sim.players; seat++) {
    sim.left[seat] = view.dealt;
    sim.bid[seat] = view.bids[seat] ?? 0;
  }
  const history = [...view.tricks.map((trick) => trick.plays), view.trick];
  for (const play of history.flat()) {
    const option = optionOf(play.card, play.as);
    // Put the card into the hand it came from, without counting it twice, then play it.
    sim.change(play.seat, option === 60 ? 58 : option, 1);
    sim.left[play.seat]!--;
    sim.play(play.seat, option);
  }
  for (const card of view.hand) sim.change(view.me, kindOf(card), 1);
  sim.left[view.me] = view.hand.length;
  sim.left[OUT] = 68 - history.flat().length;
  return sim;
}
