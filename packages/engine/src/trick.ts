import { info, suitOf, TOP_RANK, type Card, type Suit } from './cards';

/** What the Tigress was declared as. */
export type Declared = 'pirate' | 'escape';

export interface Play {
  readonly seat: number;
  readonly card: Card;
  /** Only on the Tigress. */
  readonly as?: Declared;
}

/** The kind a played card counts as: the Tigress becomes exactly what she was declared. */
export function actsAs(play: Play): 'number' | 'escape' | 'pirate' | 'lord' {
  const { kind } = info(play.card);
  if (kind !== 'tigress') return kind;
  if (!play.as) throw new Error('The Tigress must be declared');
  return play.as;
}

/** The first card that isn't an Escape decides: a number sets its suit, anything else sets none. */
export function ledSuit(plays: readonly Play[]): Suit | null {
  const first = plays.find((play) => actsAs(play) !== 'escape');
  return first ? suitOf(first.card) : null;
}

/** Holding the led suit, you may play that suit or any special card. Otherwise anything. */
export function legalPlays(plays: readonly Play[], hand: readonly Card[]): Card[] {
  const led = ledSuit(plays);
  if (!led || !hand.some((card) => suitOf(card) === led)) return [...hand];
  return hand.filter((card) => suitOf(card) === led || suitOf(card) === null);
}

/** The position in `plays` of the winning card, checked in the order the rules give. */
export function winnerIndex(plays: readonly Play[]): number {
  if (plays.length === 0) throw new Error('An empty trick has no winner');
  const lord = plays.findIndex((play) => actsAs(play) === 'lord');
  if (lord >= 0) return lord;
  const pirate = plays.findIndex((play) => actsAs(play) === 'pirate');
  if (pirate >= 0) return pirate;
  const trump = highest(plays, 'jolly');
  if (trump >= 0) return trump;
  const led = ledSuit(plays);
  if (led) return highest(plays, led);
  return 0; // Only Escapes: the first one played.
}

function highest(plays: readonly Play[], suit: Suit): number {
  let best = -1;
  let bestRank = 0;
  plays.forEach((play, index) => {
    const card = info(play.card);
    if (card.kind === 'number' && card.suit === suit && card.rank > bestRank) {
      best = index;
      bestRank = card.rank;
    }
  });
  return best;
}

/** The bonus cards someone captured. They only score if the bid was exact. */
export interface Bonus {
  /** Parrot, Map and Chest 14s. */
  readonly colored14s: number;
  /** The Jolly Roger 14. */
  readonly black14: number;
  /** Pirates taken by the Pirate Lord: those played before him. */
  readonly pirates: number;
}

export const NO_BONUS: Bonus = { colored14s: 0, black14: 0, pirates: 0 };

/** The Pirate Lord wins wherever he is played, but only captures the Pirates already on the table. */
export const capturedPirates = (plays: readonly Play[]): readonly Play[] =>
  plays
    .slice(
      0,
      Math.max(
        0,
        plays.findIndex((play) => actsAs(play) === 'lord'),
      ),
    )
    .filter((play) => actsAs(play) === 'pirate');

export function bonusInTrick(plays: readonly Play[]): Bonus {
  let { colored14s, black14 } = NO_BONUS;
  for (const play of plays) {
    const card = info(play.card);
    if (card.kind === 'number' && card.rank === TOP_RANK) {
      if (card.suit === 'jolly') black14++;
      else colored14s++;
    }
  }
  return { colored14s, black14, pirates: capturedPirates(plays).length };
}

export const addBonus = (a: Bonus, b: Bonus): Bonus => ({
  colored14s: a.colored14s + b.colored14s,
  black14: a.black14 + b.black14,
  pirates: a.pirates + b.pirates,
});
