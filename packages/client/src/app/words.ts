import { STRINGS, type Bonus, type RoundResult, type SeatResult, type Suit } from '@pirate/engine';

/** Turning game facts into sentences. */
export const signed = (points: number): string =>
  points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0';
/** A total: minus signs, but no plus. */
export const total = (points: number): string => (points < 0 ? `−${-points}` : String(points));

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

export const suitName = (suit: Suit): string => STRINGS.suits[suit];

/** "Exact: +40", or for zero what is won and what is lost. */
export const bidWorth = (bid: number, dealt: number): string =>
  bid === 0
    ? `+${10 * dealt} if you take nothing, −${10 * dealt} if not`
    : `Exact: +${20 * bid}. Each trick off: −10`;

/** Every bonus by name, with what it is worth. */
export function bonusNames(bonus: Bonus): string[] {
  const names: string[] = [];
  if (bonus.colored14s)
    names.push(
      `${bonus.colored14s > 1 ? `${bonus.colored14s} × ` : ''}14 +${10 * bonus.colored14s}`,
    );
  if (bonus.black14) names.push(`${STRINGS.suits.jolly} 14 +20`);
  if (bonus.pirates)
    names.push(`${plural(bonus.pirates, 'Pirate')} captured +${30 * bonus.pirates}`);
  return names;
}

/** Position by total, with ties sharing the better place: 1, 2, 2, 4. */
export const ranks = (totals: readonly number[]): number[] =>
  totals.map((mine) => 1 + totals.filter((other) => other > mine).length);

export interface Highlight {
  title: string;
  seat: number;
  text: string;
}

/** The stories of a finished game: boldest exact bid, best bonus, worst miss. */
export function highlights(results: readonly RoundResult[]): Highlight[] {
  const all = results.flatMap((round) =>
    round.seats.map((result, seat) => ({ round: round.round, dealt: round.dealt, seat, result })),
  );
  type Entry = (typeof all)[number];
  const top = (score: (result: SeatResult, entry: Entry) => number): Entry | null => {
    let best: Entry | null = null;
    let most = 0;
    for (const entry of all) {
      const value = score(entry.result, entry);
      if (value > most) [best, most] = [entry, value];
    }
    return best;
  };
  const found: Highlight[] = [];
  const bold = top((result) => (result.bid === result.took ? result.bid : 0));
  if (bold)
    found.push({
      title: 'Boldest exact bid',
      seat: bold.seat,
      text: `bid ${bold.result.bid} and took ${bold.result.bid} in round ${bold.round}`,
    });
  const bonus = top((result) => result.bonusPoints);
  if (bonus)
    found.push({
      title: 'Best bonus',
      seat: bonus.seat,
      text: `${bonusNames(bonus.result.bonus).join(', ')} in round ${bonus.round}`,
    });
  const miss = top((result) => (result.points < 0 ? -result.points : 0));
  if (miss)
    found.push({
      title: 'Worst miss',
      seat: miss.seat,
      text: `bid ${miss.result.bid}, took ${miss.result.took} in round ${miss.round}: ${signed(miss.result.points)}`,
    });
  return found;
}
