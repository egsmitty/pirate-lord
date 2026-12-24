import { expect, it } from 'vitest';
import { BANTER, CHARACTER_IDS, type Moment } from '../src/index';

const MOMENTS: Moment[] = [
  ...(['bid', 'wonTrick', 'lostTrick', 'madeBid', 'missedBid', 'gameWon', 'gameLost'] as const),
];

it.each(CHARACTER_IDS)('%s has at least 8 different lines for every moment', (id) => {
  for (const moment of MOMENTS) {
    const lines = BANTER[id][moment].map((line) => (typeof line === 'string' ? line : line[1]));
    expect(new Set(lines).size, moment).toBe(lines.length);
    expect(lines.length, moment).toBeGreaterThanOrEqual(8);
    for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(75);
  }
});
