import {
  actsAs,
  capturedPirates,
  ledSuit,
  STRINGS,
  suitOf,
  type Bonus,
  type Play,
  type RoundResult,
  type SeatResult,
  type Suit,
} from '@pirate/engine';

/** Turning game facts into sentences. */
export const signed = (points: number): string =>
  points > 0 ? `+${points}` : points < 0 ? `−${-points}` : '0';
/** A total: minus signs, but no plus. */
export const total = (points: number): string => (points < 0 ? `−${-points}` : String(points));

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

export const suitName = (suit: Suit): string => STRINGS.suits[suit];

/** What a bid can bring, and for zero also what it can cost. */
export const bidWorth = (bid: number, dealt: number): string =>
  bid === 0
    ? `Take none: +${10 * dealt}. Take any: −${10 * dealt}`
    : `Get exactly ${bid}: +${20 * bid}. Every trick over or under: −10`;

/** Whether the bids add up: "16 bid, only 8 to win". */
export const bidSum = (sum: number, dealt: number): string =>
  `${sum} bid, ${sum > dealt ? 'only ' : ''}${dealt} to win`;

/** What someone still has to do for their bid. */
export function stillNeeds(bid: number, took: number): string {
  if (took > bid) return `${took - bid} too many`;
  if (took < bid) return `Need ${bid - took} more`;
  return bid === 0 ? 'Take none' : 'On target: no more!';
}

/** Which rule decided a trick, in the order the rules are checked. */
export function whyWon(plays: readonly Play[]): string {
  const kinds = plays.map(actsAs);
  if (kinds.includes('lord'))
    return capturedPirates(plays).length ? '+30 each, if exact' : 'Pirate Lord beats all';
  const pirates = kinds.filter((kind) => kind === 'pirate').length;
  if (pirates) return pirates > 1 ? 'First Pirate wins' : 'Pirate beats every number';
  if (plays.some((play) => suitOf(play.card) === 'jolly'))
    return `Highest ${STRINGS.suits.jolly}: trump!`;
  const led = ledSuit(plays);
  return led ? `Highest ${STRINGS.suits[led]}` : 'All Escapes: first one wins';
}

/** A round in one breath, for the person who played it. */
export function verdict({ bid, took, points }: SeatResult): string {
  if (bid === took) return `${bid === 0 ? 'Not a single trick!' : 'Spot on!'} ${signed(points)}`;
  if (Math.abs(bid - took) === 1) return 'So close! 1 trick off';
  return `${took > bid ? 'Overboard!' : 'Run aground!'} ${signed(points)}`;
}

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

/** "2 Pirates and the Jolly Roger 14" */
function captured({ colored14s, black14, pirates }: Bonus): string {
  const things: string[] = [];
  if (pirates) things.push(plural(pirates, 'Pirate'));
  if (black14) things.push(`the ${STRINGS.suits.jolly} 14`);
  if (colored14s) things.push(colored14s > 1 ? `${colored14s} colored 14s` : 'a colored 14');
  return things.length > 2
    ? `${things.slice(0, -1).join(', ')} and ${things.at(-1)}`
    : things.join(' and ');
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
      text: `captured ${captured(bonus.result.bonus)}: +${bonus.result.bonusPoints} in round ${bonus.round}`,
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
