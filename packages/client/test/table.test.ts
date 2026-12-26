import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARDS, type SeatResult } from '@pirate/engine';
import {
  FLOURISH,
  HOLD,
  LEARNING,
  SHOW,
  SPEEDS,
  SWEEP,
  type RoomSnapshot,
} from '@pirate/server/protocol';
import { bidSum, stillNeeds, verdict, whyWon } from '../src/app/words';
import { scaleFor } from '../src/app/device';
import { Playback } from '../src/app/playback';
import { fitCircle, HUB, SEAT } from '../src/table/layout';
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

describe('the size of the screen', () => {
  it.each([...PORTRAIT, ...LANDSCAPE, [430, 740] as const, [932, 430] as const])(
    'leaves a phone alone: %i x %i',
    (width, height) => {
      expect(scaleFor({ width, height })).toBe(1);
    },
  );
  it.each([
    [744, 1053], // iPad mini
    [820, 1106], // iPad
    [1180, 746],
    [1024, 1292], // iPad Pro
    [1366, 950],
    [1440, 800],
    [2560, 1300],
  ])('fills %i x %i with one big phone', (width, height) => {
    const scale = scaleFor({ width, height });
    expect(scale).toBeGreaterThan(1.4);
    expect(width / scale).toBeGreaterThan(width > height ? 779 - 5 : 425);
    expect(height / scale).toBeGreaterThan(width > height ? 405 : 695);
  });
});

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
      speed: 'steady',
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
    vi.advanceTimersByTime(HOLD * SPEEDS.steady + SWEEP - 1);
    expect(shown).toHaveLength(1);
    vi.advanceTimersByTime(1 + LEARNING.extra * SPEEDS.steady);
    expect(shown.map((room) => room.seq)).toEqual([1, 3]);
    expect(shown[1]!.events).toMatchObject([{ type: 'says', text: 'Bah.' }]);
  });

  describe('big moments', () => {
    const LORD = 67;
    const lord = (seq: number) =>
      ({
        ...snapshot(seq, 'played'),
        view: { trick: [{ seat: 1, card: LORD }] },
      }) as unknown as RoomSnapshot;
    const start = () => {
      const shown: number[] = [];
      return { shown, playback: new Playback((room) => shown.push(room.seq)) };
    };

    it('the Pirate Lord gets his time, however much follows', () => {
      const { shown, playback } = start();
      playback.add(lord(1));
      playback.add(snapshot(2));
      playback.add(snapshot(3, 'played'));
      vi.advanceTimersByTime(SHOW.lord - 1);
      expect(shown).toEqual([1]);
      vi.advanceTimersByTime(1);
      expect(shown).toEqual([1, 3]);
    });

    it('skipping one thing never skips the Pirate Lord', () => {
      const { shown, playback } = start();
      playback.add(snapshot(1, 'trickWon'));
      playback.add(lord(2));
      playback.jump();
      playback.add(snapshot(3));
      expect(shown).toEqual([1, 2]);
      vi.advanceTimersByTime(SHOW.lord);
      expect(shown).toEqual([1, 2, 3]);
    });

    it('a Pirate gets to finish his move', () => {
      const { shown, playback } = start();
      playback.add({
        ...lord(1),
        view: { trick: [{ seat: 1, card: 61 }] },
      } as unknown as RoomSnapshot);
      playback.add(snapshot(2));
      vi.advanceTimersByTime(FLOURISH - 1);
      expect(shown).toEqual([1]);
      vi.advanceTimersByTime(1);
      expect(shown).toEqual([1, 2]);
    });

    it('a phone that wakes up goes straight to how things stand', () => {
      const { shown, playback } = start();
      playback.add(snapshot(1, 'trickWon'));
      playback.add(lord(2));
      playback.add(snapshot(3));
      playback.jumpToEnd();
      expect(shown).toEqual([1, 3]);
    });
  });
});

describe('words', () => {
  const trick = (...cards: (number | [number, 'pirate' | 'escape'])[]) =>
    cards.map((it, seat) =>
      typeof it === 'number' ? { seat, card: it } : { seat, card: it[0], as: it[1] },
    );
  const [PARROT_5, PARROT_14, MAP_9, JOLLY_1] = [4, 13, 22, 42];
  const cards = CARDS.map((it) => it.kind);
  const [ESCAPE, PIRATE] = [cards.indexOf('escape'), cards.indexOf('pirate')];
  const [TIGRESS, LORD] = [cards.indexOf('tigress'), cards.indexOf('lord')];

  it('says which rule decided a trick', () => {
    expect(whyWon(trick(PARROT_5, LORD))).toBe('Pirate Lord beats all');
    expect(whyWon(trick(PIRATE, LORD))).toBe('+30 each, if exact');
    expect(whyWon(trick(LORD, PIRATE))).toBe('Pirate Lord beats all');
    expect(whyWon(trick([TIGRESS, 'pirate'], LORD))).toBe('+30 each, if exact');
    expect(whyWon(trick(PIRATE, [TIGRESS, 'pirate']))).toBe('First Pirate wins');
    expect(whyWon(trick(JOLLY_1, PIRATE))).toBe('Pirate beats every number');
    expect(whyWon(trick(PARROT_14, JOLLY_1))).toBe('Highest Jolly Roger: trump!');
    expect(whyWon(trick(ESCAPE, PARROT_5, MAP_9))).toBe('Highest Parrot');
    expect(whyWon(trick(ESCAPE, [TIGRESS, 'escape']))).toBe('All Escapes: first one wins');
  });

  it('says what is still needed, and how the round went', () => {
    expect([stillNeeds(0, 0), stillNeeds(3, 1), stillNeeds(2, 2), stillNeeds(1, 3)]).toEqual([
      'Take none',
      'Need 2 more',
      'On target: no more!',
      '2 too many',
    ]);
    expect([bidSum(16, 8), bidSum(3, 8), bidSum(8, 8)]).toEqual([
      '16 bid, only 8 to win',
      '3 bid, 8 to win',
      '8 bid, 8 to win',
    ]);
    const round = (bid: number, took: number, points: number) =>
      verdict({ bid, took, points } as SeatResult);
    expect(round(2, 2, 40)).toBe('Spot on! +40');
    expect(round(0, 0, 60)).toBe('Not a single trick! +60');
    expect(round(2, 3, -10)).toBe('So close! 1 trick off');
    expect(round(1, 4, -30)).toBe('Overboard! −30');
    expect(round(4, 1, -30)).toBe('Run aground! −30');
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
      const { spots, scale } = fitCircle(count, { width, height });
      const [w, h] = [SEAT.width * scale, SEAT.height * scale];
      const hub = width > height ? HUB.sideways : HUB.upright;
      expect(spots[0]!.y).toBeGreaterThan(0); // I sit at the bottom.
      if (count > 2) expect(spots[1]!.x).toBeLessThan(0); // Clockwise: next on my left.
      for (const [i, a] of spots.entries()) {
        expect(Math.abs(a.x) + w / 2).toBeLessThanOrEqual(width / 2);
        expect(Math.abs(a.y) + h / 2).toBeLessThanOrEqual(height / 2);
        const clear =
          a.x + w / 2 <= hub.left ||
          a.x - w / 2 >= hub.right ||
          a.y + h / 2 <= hub.top ||
          a.y - h / 2 >= hub.bottom;
        expect(clear, `${count} people: ${i} is on the button`).toBe(true);
        for (const b of spots.slice(i + 1))
          expect(
            Math.abs(a.x - b.x) >= w || Math.abs(a.y - b.y) >= h,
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
