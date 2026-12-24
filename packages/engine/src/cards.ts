import { STRINGS } from './strings';

/**
 * A card is just a number from 0 to 67, so hands are cheap to copy, compare and send.
 * CARDS says what each number means. Two Escapes have different numbers but equal meaning.
 */
export type Card = number;

export const SUITS = ['parrot', 'map', 'chest', 'jolly'] as const;
export type Suit = (typeof SUITS)[number];
export type SpecialKind = 'escape' | 'pirate' | 'tigress' | 'lord';

export type CardInfo =
  | { readonly kind: 'number'; readonly suit: Suit; readonly rank: number }
  | { readonly kind: SpecialKind };

export const TOP_RANK = 14;
export const DECK_SIZE = 68;

const special = (kind: SpecialKind, count: number): CardInfo[] =>
  Array.from({ length: count }, () => ({ kind }));

/** 0-55 are the suits in order, 56-60 Escape, 61-65 Pirate, 66 Tigress, 67 Pirate Lord. */
export const CARDS: readonly CardInfo[] = [
  ...SUITS.flatMap((suit) =>
    Array.from({ length: TOP_RANK }, (_, i): CardInfo => ({ kind: 'number', suit, rank: i + 1 })),
  ),
  ...special('escape', 5),
  ...special('pirate', 5),
  ...special('tigress', 1),
  ...special('lord', 1),
];

export function info(card: Card): CardInfo {
  const found = CARDS[card];
  if (!found) throw new Error(`Not a card: ${card}`);
  return found;
}

export function suitOf(card: Card): Suit | null {
  const it = info(card);
  return it.kind === 'number' ? it.suit : null;
}

export function cardName(card: Card): string {
  const it = info(card);
  return it.kind === 'number'
    ? `${STRINGS.suits[it.suit]} ${it.rank}`
    : STRINGS.specials[it.kind].name;
}

/** By suit then rank; the numbering already is that order. */
export const sortHand = (hand: readonly Card[]): Card[] => [...hand].sort((a, b) => a - b);
