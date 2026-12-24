import { winners } from '@pirate/engine';
import type { Leaderboard, LeaderboardRow, Profile } from './protocol';
import type { FinishedGame, FinishedSeat } from './store';

/** A game counts for you unless a bot bid for you in more than this many rounds. */
const MOST_BOT_BIDS = 2;

const counts = (seat: FinishedSeat): boolean =>
  seat.kind === 'person' && seat.botBids.length <= MOST_BOT_BIDS;

/** Works the whole leaderboard out from the finished games. The definitions are in SPEC.md. */
export function buildLeaderboard(
  games: readonly FinishedGame[],
  profiles: readonly Profile[],
  humansOnly: boolean,
): Leaderboard {
  const eligible = games.filter(
    (game) => !humansOnly || game.seats.every((seat) => seat.kind === 'person'),
  );
  const rows = profiles
    .map((profile) => rowFor(profile, eligible))
    .filter((row) => row.games > 0)
    .sort((a, b) => b.wins - a.wins || b.edge - a.edge || b.average - a.average);
  return { rows, pairs: headToHead(eligible) };
}

const finalTotals = (game: FinishedGame): number[] =>
  game.rounds.at(-1)!.seats.map((seat) => seat.total);

function rowFor(profile: Profile, games: readonly FinishedGame[]): LeaderboardRow {
  let played = 0;
  let wins = 0;
  let evenChance = 0;
  let points = 0;
  let bestRound = -Infinity;
  let bids = 0;
  let exact = 0;
  let zeroBids = 0;
  let zeroMade = 0;
  let piratesCaptured = 0;
  for (const game of games) {
    const seat = game.seats.findIndex((it) => it.profileId === profile.id);
    if (seat < 0 || !counts(game.seats[seat]!)) continue;
    const totals = finalTotals(game);
    played++;
    points += totals[seat]!;
    evenChance += 1 / game.seats.length;
    if (winners(totals).includes(seat)) wins++;
    for (const round of game.rounds) {
      const mine = round.seats[seat]!;
      piratesCaptured += mine.bonus.pirates;
      // A round a bot bid for you says nothing about your bidding.
      if (game.seats[seat]!.botBids.includes(round.round)) continue;
      bestRound = Math.max(bestRound, mine.points);
      bids++;
      if (mine.bid === mine.took) exact++;
      if (mine.bid === 0) {
        zeroBids++;
        if (mine.took === 0) zeroMade++;
      }
    }
  }
  return {
    profileId: profile.id,
    name: profile.name,
    avatar: profile.avatar,
    games: played,
    wins,
    winRate: played ? wins / played : 0,
    average: played ? points / played : 0,
    bestRound: Number.isFinite(bestRound) ? bestRound : 0,
    edge: evenChance ? wins / evenChance : 0,
    exactRate: bids ? exact / bids : null,
    zeroBids,
    zeroRate: zeroBids ? zeroMade / zeroBids : null,
    piratesCaptured,
  };
}

function headToHead(games: readonly FinishedGame[]): Leaderboard['pairs'] {
  const pairs = new Map<string, Leaderboard['pairs'][number]>();
  for (const game of games) {
    const totals = finalTotals(game);
    const people = game.seats
      .flatMap((seat, i) => (counts(seat) ? [{ id: seat.profileId!, total: totals[i]! }] : []))
      .sort((x, y) => (x.id < y.id ? -1 : 1));
    people.forEach((a, i) => {
      for (const b of people.slice(i + 1)) {
        const key = `${a.id} ${b.id}`;
        const pair = pairs.get(key) ?? { a: a.id, b: b.id, aAbove: 0, bAbove: 0, level: 0 };
        pair[a.total > b.total ? 'aAbove' : a.total < b.total ? 'bAbove' : 'level']++;
        pairs.set(key, pair);
      }
    });
  }
  return [...pairs.values()];
}
