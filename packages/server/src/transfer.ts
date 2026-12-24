import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AVATARS } from './protocol';
import type { FinishedGame, Store } from './store';

/** Moves finished games and profiles between the LAN and the online leaderboard. */
const VERSION = 1;

const bonus = z.object({ colored14s: z.number(), black14: z.number(), pirates: z.number() });
const seatResult = z.object({
  bid: z.number(),
  took: z.number(),
  bidPoints: z.number(),
  bonus,
  bonusPoints: z.number(),
  points: z.number(),
  total: z.number(),
});
const exported = z.object({
  app: z.literal('pirate-lord'),
  version: z.literal(VERSION),
  profiles: z.array(
    z.object({ id: z.string(), name: z.string(), avatar: z.enum(AVATARS), pinHash: z.string() }),
  ),
  games: z.array(
    z.object({
      id: z.string(),
      finishedAt: z.number(),
      seats: z.array(
        z.object({
          kind: z.enum(['person', 'bot']),
          profileId: z.string().optional(),
          name: z.string(),
          character: z.string().optional(),
          level: z.string().optional(),
          botBids: z.array(z.number()),
        }),
      ),
      rounds: z.array(
        z.object({ round: z.number(), dealt: z.number(), seats: z.array(seatResult) }),
      ),
    }),
  ),
});
export type Exported = z.infer<typeof exported>;

export const exportAll = (store: Store): Exported => ({
  app: 'pirate-lord',
  version: VERSION,
  profiles: store.profiles(),
  games: store.finished() as Exported['games'],
});

export const parseExport = (text: string): Exported => exported.parse(JSON.parse(text));

export interface ImportPlan {
  /** Names found on both sides: their games are added to the person already here. */
  matches: { incoming: string; here: string }[];
  /** People who will be created, with the PIN they had. */
  added: string[];
  newGames: number;
  knownGames: number;
}

/** What an import would do, to be shown to a person before doing it. */
export function planImport(store: Store, data: Exported): ImportPlan {
  const known = new Set(store.finished().map((game) => game.id));
  const plan: ImportPlan = { matches: [], added: [], newGames: 0, knownGames: 0 };
  for (const { name } of data.profiles) {
    const here = store.profileByName(name);
    if (here) plan.matches.push({ incoming: name, here: here.name });
    else plan.added.push(name);
  }
  for (const game of data.games) plan[known.has(game.id) ? 'knownGames' : 'newGames']++;
  return plan;
}

export function runImport(store: Store, data: Exported): void {
  store.together(() => {
    const ids = new Map<string, string>();
    for (const profile of data.profiles) {
      const here = store.profileByName(profile.name);
      const id = here?.id ?? (store.profile(profile.id) ? randomUUID() : profile.id);
      if (!here) store.addProfile({ ...profile, id });
      ids.set(profile.id, id);
    }
    for (const game of data.games) {
      const seats = game.seats.map((seat) =>
        seat.profileId ? { ...seat, profileId: ids.get(seat.profileId) ?? seat.profileId } : seat,
      );
      store.addFinished({ ...game, seats } as FinishedGame);
    }
  });
}
