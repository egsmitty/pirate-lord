import { randomInt } from 'node:crypto';
import { BANTER, type CharacterId, type Moment } from '@pirate/bots';
import type { GameState } from '@pirate/engine';
import { totals, winners } from '@pirate/engine';
import type { RoomEvent } from './protocol';
import type { Seat } from './store';

const chance = (percent: number) => randomInt(100) < percent;
const pick = <T>(items: readonly T[]): T | undefined =>
  items.length ? items[randomInt(items.length)] : undefined;

/**
 * Decides whether a bot says something about what just became public. At most one bubble at
 * a time, about one per trick, and never the same line twice in a game.
 */
export function chatter(
  state: GameState,
  seats: readonly Seat[],
  events: readonly RoomEvent[],
  said: string[],
): RoomEvent | null {
  const bots = seats.flatMap((seat, i) =>
    seat.kind === 'bot' ? [{ seat: i, character: seat.character }] : [],
  );
  const say = (who: { seat: number; character: CharacterId } | undefined, moment: Moment) => {
    if (!who) return null;
    const bid = state.bids[who.seat];
    const lines = BANTER[who.character][moment]
      .flatMap((line) => (typeof line === 'string' ? [line] : line[0] === bid ? [line[1]] : []))
      .filter((line) => !said.includes(line));
    const text = pick(lines);
    if (!text) return null; // Everything has been said: better silent than repetitive.
    said.push(text);
    return { type: 'says' as const, seat: who.seat, text };
  };

  if (state.phase === 'gameOver') {
    const best = winners(totals(state));
    const winner = pick(bots.filter((bot) => best.includes(bot.seat)));
    return winner ? say(winner, 'gameWon') : say(pick(bots), 'gameLost');
  }
  for (const event of events) {
    if (event.type === 'revealed') return say(pick(bots), 'bid');
    if (event.type === 'roundOver') {
      const who = pick(bots);
      const result = who && state.results.at(-1)!.seats[who.seat]!;
      return say(who, result?.bid === result?.took ? 'madeBid' : 'missedBid');
    }
    if (event.type === 'trickWon' && chance(65)) {
      const winner = bots.find((bot) => bot.seat === event.seat);
      if (winner && chance(60)) return say(winner, 'wonTrick');
      return say(pick(bots.filter((bot) => bot.seat !== event.seat)), 'lostTrick');
    }
  }
  return null;
}
