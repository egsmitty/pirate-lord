import type { Size } from '../app/device';

/** The arithmetic of the layouts. Tested, because a pixel too many hides somebody's card. */
export const CARD_RATIO = 90 / 64;

export interface Grid {
  columns: number;
  cardWidth: number;
}

const GAP = 6;
/** The name under each card on the table. */
export const LABEL = 16;

/** The biggest cards that fit `count` of them, with names, in one row or two. */
export function fitTrick(count: number, { width, height }: Size, most = 104): Grid {
  let best: Grid = { columns: count, cardWidth: 0 };
  for (const rows of [1, 2]) {
    const columns = Math.ceil(count / rows);
    const wide = (width - GAP * (columns + 1)) / columns;
    const tall = (height - GAP * (rows + 1)) / rows - LABEL;
    const cardWidth = Math.floor(Math.min(wide, tall / CARD_RATIO, most));
    if (cardWidth > best.cardWidth) best = { columns, cardWidth };
  }
  return best;
}

export interface HandLayout {
  cardWidth: number;
  cardHeight: number;
  /** Rows from back to front, as positions in the hand. */
  rows: number[][];
  /** How far one card is from the next. */
  step: number;
  /** How much of a back-row card shows. */
  peek: number;
  height: number;
}

/** Room for a lifted card. */
export const LIFT = 12;
const HAND_GAP = 4;

/**
 * Portrait: up to 5 cards in a row, a second row in front from 6 cards on, so that every card
 * leaves a wide strip to tap. Landscape: one row across the whole width, overlapping if needed.
 */
export function layHand(count: number, screen: Size, landscape: boolean): HandLayout {
  const room = screen.width - 12;
  if (landscape) {
    const cardHeight = Math.min(130, Math.max(84, Math.floor(screen.height * 0.262)));
    const cardWidth = Math.round(cardHeight / CARD_RATIO);
    const free = count > 1 ? (room - cardWidth) / (count - 1) : 0;
    const step = Math.min(cardWidth + HAND_GAP, free);
    return {
      cardWidth,
      cardHeight,
      rows: [Array.from({ length: count }, (_, i) => i)],
      step,
      peek: 0,
      height: cardHeight + LIFT,
    };
  }
  // 64 x 90 at the smallest screen, growing with the phone.
  // A small hand has no second row to leave room for, and may show off its few cards.
  const byHeight = (screen.height * 0.266 - LIFT) / (count > 5 ? 1 + 46 / 90 : 1) / CARD_RATIO;
  const byWidth = (room - 4 * HAND_GAP) / (count <= 3 ? 3 : 5);
  const cardWidth = Math.floor(Math.min(96, Math.max(60, Math.min(byHeight, byWidth))));
  const cardHeight = Math.round(cardWidth * CARD_RATIO);
  const peek = Math.round((cardHeight * 46) / 90);
  const all = Array.from({ length: count }, (_, i) => i);
  const back = count > 5 ? Math.floor(count / 2) : 0;
  const rows = back ? [all.slice(0, back), all.slice(back)] : [all];
  return {
    cardWidth,
    cardHeight,
    rows,
    step: cardWidth + HAND_GAP,
    peek,
    height: cardHeight + LIFT + (back ? peek : 0),
  };
}

/** Places around the table for `count` people, from the middle: me at the bottom, then clockwise. */
export function circle(count: number, { width, height }: Size): { x: number; y: number }[] {
  const across = Math.min(330, Math.max(0, width - SEAT.width - 8) / 2);
  const down = Math.min(290, Math.max(0, height - SEAT.height - 12) / 2);
  return Array.from({ length: count }, (_, i) => {
    const angle = Math.PI / 2 + (i * 2 * Math.PI) / count;
    return { x: Math.cos(angle) * across, y: Math.sin(angle) * down };
  });
}
/** A picture with its coin and name. */
export const SEAT: Size = { width: 82, height: 88 };
