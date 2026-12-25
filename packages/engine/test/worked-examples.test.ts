import { describe, expect, it } from 'vitest';
import { bonusInTrick, bonusPoints, legalPlays, scoreRound, winnerIndex } from '../src/index';
import { reader, trick } from './notation';

/** Every worked example in SPEC.md, word for word. If one fails, the engine is wrong. */

describe('worked examples: who wins the trick', () => {
  it.each([
    ['P7, P12, M14, P3', 2, 10, 'off-suit 14 never wins'],
    ['P14, J1, P9', 2, 10, 'any Jolly Roger trumps'],
    ['M5, J3, J11, M13', 3, 0, 'highest Jolly Roger'],
    ['Esc, C4, C9, M14', 3, 10, 'Escape leads, next number sets the suit'],
    ['Esc, Esc, Esc', 1, 0, 'all Escapes'],
    ['Esc, Pirate, J14', 2, 20, 'Pirate beats the black 14'],
    ['Pirate, J14, Pirate', 1, 20, 'first Pirate wins'],
    ['J14, Pirate, Lord', 3, 50, 'Lord captures one Pirate, plus black 14'],
    ['Pirate, Pirate, Lord', 3, 60, 'Lord captures two Pirates'],
    ['Lord, Pirate, Pirate', 1, 0, 'Pirates played after the Lord are not captured'],
    ['Tig:P, Pirate', 1, 0, 'Tigress as Pirate, played first'],
    ['Tig:P, Lord, Pirate', 2, 30, 'captured Tigress counts as a Pirate, a later one does not'],
    ['Tig:E, M2, M8', 3, 0, 'Tigress as Escape leads, Map is led'],
    ['M8, Tig:E, P14', 1, 10, 'Tigress as Escape never wins here'],
    ['Esc, Tig:E', 1, 0, 'Tigress counts as an Escape'],
    ['J2, J9, P14', 2, 10, 'Jolly Roger led'],
    ['P4, Esc, M12, J1', 4, 0, 'lowest trump still wins'],
  ])('%s: #%i wins with %i in bonus cards (%s)', (played, winner, bonus) => {
    const plays = trick(played);
    expect(winnerIndex(plays) + 1).toBe(winner);
    expect(bonusPoints(bonusInTrick(plays))).toBe(bonus);
  });
});

describe('worked examples: legal plays', () => {
  it.each([
    ['P9', 'P2, J14, M5, Esc', 'P2, Esc'],
    ['P9', 'J3, M5, Pirate', 'J3, M5, Pirate'],
    ['Esc', 'P2, J5, M7', 'P2, J5, M7'],
    ['Pirate, P9', 'P2, J5', 'P2, J5'],
    ['Esc, M4', 'M1, J14, Lord', 'M1, Lord'],
    ['J2', 'J5, P14, Tig', 'J5, Tig'],
    ['Tig:E, C3', 'C1, P1', 'C1'],
    ['Lord', 'J1, P1', 'J1, P1'],
  ])('after %s, holding %s, may play %s', (played, hand, allowed) => {
    const read = reader();
    const plays = played.split(', ').map(read.play);
    const names = hand.split(', ');
    const held = names.map(read.card);
    const legal = legalPlays(plays, held);
    expect(names.filter((_, i) => legal.includes(held[i]!)).join(', ')).toBe(allowed);
  });
});

describe('worked examples: round scores', () => {
  it.each([
    [3, 3, 7, 0, 60],
    [3, 5, 7, 0, -20],
    [4, 1, 6, 0, -30],
    [0, 0, 7, 0, 70],
    [0, 2, 9, 0, -90],
    [0, 0, 8, 0, 80],
    [2, 2, 5, 30, 70],
    [1, 1, 4, 60, 80],
    [2, 3, 8, 50, -10],
    [1, 1, 3, 40, 60],
    [1, 1, 6, 30, 50],
    [2, 0, 2, 0, -20],
  ])('bid %i, took %i of %i cards, captured %i: %i', (bid, took, dealt, bonus, score) => {
    expect(scoreRound(bid, took, dealt, bonus)).toBe(score);
  });
});
