import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { Playback } from '../src/app/playback';
import { circle, SEAT } from '../src/table/layout';
import { CARD_RATIO, fitTrick, LABEL, layHand, LIFT } from '../src/table/layout';
import { isFlying, sentNow } from '../src/table/sent';

const PORTRAIT = [
  [360, 550],
  [375, 629],
  [390, 664],
  [412, 839],
] as const;
const LANDSCAPE = [
  [667, 320],
  [750, 342],
  [863, 360],
] as const;
const COUNTS = Array.from({ length: 10 }, (_, i) => i + 1);

describe('the hand', () => {
  it.each([...PORTRAIT, ...LANDSCAPE])('fits %i x %i and leaves 44 px of every card', (w, h) => {
    const landscape = w > h;
    for (const count of COUNTS) {
      const { rows, step, peek, cardWidth, height } = layHand(
        count,
        { width: w, height: h },
        landscape,
      );
      expect(rows.flat()).toEqual(COUNTS.slice(0, count).map((n) => n - 1));
      for (const row of rows) expect(step * (row.length - 1) + cardWidth).toBeLessThanOrEqual(w);
      if (rows.some((row) => row.length > 1)) expect(step).toBeGreaterThanOrEqual(44);
      if (rows.length > 1) expect(peek).toBeGreaterThanOrEqual(43);
      expect(height).toBeLessThanOrEqual(h * (landscape ? 0.35 : 0.3) + LIFT);
    }
  });
});

describe('the trick', () => {
  it('fits the smallest space for every number of cards', () => {
    for (const size of [
      { width: 360, height: 238 },
      { width: 443, height: 140 },
    ])
      for (let count = 2; count <= 8; count++) {
        const { columns, cardWidth } = fitTrick(count, size);
        const rows = Math.ceil(count / columns);
        expect(columns * cardWidth).toBeLessThanOrEqual(size.width);
        expect(rows * (cardWidth * CARD_RATIO + LABEL)).toBeLessThanOrEqual(size.height);
        expect(cardWidth).toBeGreaterThanOrEqual(44);
      }
  });
});

describe('playback', () => {
  const snapshot = (seq: number, ...types: string[]) =>
    ({
      seq,
      events: types.map((type) => ({ type, seat: 1, text: 'Bah.' })),
    }) as unknown as RoomSnapshot;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { hidden: false });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the remark at the end of a round when the next snapshot follows at once', () => {
    const shown: RoomSnapshot[] = [];
    const playback = new Playback((room) => shown.push(room));
    playback.add(snapshot(1, 'played', 'trickWon'));
    playback.add(snapshot(2, 'swept', 'roundOver', 'says'));
    playback.add(snapshot(3));
    expect(shown.map((room) => room.seq)).toEqual([1]);
    vi.advanceTimersByTime(1700);
    expect(shown.map((room) => room.seq)).toEqual([1, 3]);
    expect(shown[1]!.events).toMatchObject([{ type: 'says', text: 'Bah.' }]);
  });
});

describe('the circle of bids', () => {
  it.each([
    [360, 550],
    [375, 629],
    [667, 320],
    [863, 360],
  ])('nobody overlaps or falls off at %ix%i', (width, height) => {
    for (let count = 2; count <= 8; count++) {
      const spots = circle(count, { width, height });
      expect(spots[0]!.y).toBeGreaterThan(0); // I sit at the bottom.
      if (count > 2) expect(spots[1]!.x).toBeLessThan(0); // Clockwise: next on my left.
      for (const [i, a] of spots.entries()) {
        expect(Math.abs(a.x) + SEAT.width / 2).toBeLessThanOrEqual(width / 2);
        expect(Math.abs(a.y) + SEAT.height / 2).toBeLessThanOrEqual(height / 2);
        for (const b of spots.slice(i + 1))
          expect(
            Math.abs(a.x - b.x) >= SEAT.width || Math.abs(a.y - b.y) >= SEAT.height,
            `${count} people: ${i}`,
          ).toBe(true);
      }
    }
  });
});

describe('a card on its way', () => {
  const room = (seq: number, round: number, tricks: number, hand: number[]) =>
    ({ gameId: 'g', seq, view: { round, tricks: Array(tricks), hand } }) as unknown as RoomSnapshot;

  it('is in the air until the server answers', () => {
    const before = room(150, 3, 2, [5, 9]);
    const sent = sentNow(5, before);
    expect(isFlying(sent, before)).toBe(true);
    expect(isFlying(sent, room(151, 3, 2, [9]))).toBe(false);
  });

  it('can be played again when dealt again after a server restart', () => {
    const sent = sentNow(5, room(150, 3, 2, [5]));
    // The server restarted, so its numbers start over, and the next round deals the same card.
    expect(isFlying(sent, room(4, 4, 0, [5, 7, 9, 11]))).toBe(false);
  });
});
