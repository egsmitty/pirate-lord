import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { CODE_LETTERS, isRude, newCode } from '../src/codes';
import { buildLeaderboard } from '../src/leaderboard';
import type { Profile } from '../src/protocol';
import { Store, type FinishedGame, type FinishedSeat } from '../src/store';
import { exportAll, parseExport, planImport, runImport } from '../src/transfer';

const person = (id: string, botBids: number[] = []): FinishedSeat => ({
  kind: 'person',
  profileId: id,
  name: id,
  botBids,
});
const bot: FinishedSeat = {
  kind: 'bot',
  name: 'Pip',
  character: 'pip',
  level: 'mate',
  botBids: [],
};

/** A finished game of 10 rounds where each seat ends on the given total. */
function game(id: string, seats: FinishedSeat[], totals: number[], pirates = 0): FinishedGame {
  const rounds = Array.from({ length: 10 }, (_, i) => ({
    round: i + 1,
    dealt: i + 1,
    seats: totals.map((total, seat) => ({
      bid: i === 0 ? 0 : 1,
      took: i < 5 ? (i === 0 ? 0 : 1) : 3,
      bidPoints: 0,
      bonus: { colored14s: 0, black14: 0, pirates: seat === 0 && i === 9 ? pirates : 0 },
      bonusPoints: 0,
      points: i === 9 ? total : 0,
      total: i === 9 ? total : 0,
    })),
  }));
  return { id, finishedAt: 1, seats, rounds };
}

const crew: Profile[] = ['ana', 'ben', 'cleo'].map((id) => ({ id, name: id, avatar: 'cat' }));

describe('the leaderboard', () => {
  it('ranks by wins, shares ties, and compares wins with an even chance', () => {
    const games = [
      game('1', [person('ana'), person('ben')], [100, 50], 2),
      game('2', [person('ana'), person('ben'), bot, bot], [80, 80, 10, 20]),
      game('3', [person('ben'), person('ana'), bot, bot], [10, 5, 200, 20]),
    ];
    const { rows, pairs } = buildLeaderboard(games, crew, false);
    expect(rows.map((row) => [row.name, row.games, row.wins])).toEqual([
      ['ana', 3, 2],
      ['ben', 3, 1],
    ]);
    // Even chances: 1/2 + 1/4 + 1/4 = 1.
    expect(rows[0]).toMatchObject({
      edge: 2,
      winRate: 2 / 3,
      average: 185 / 3,
      bestRound: 100,
      exactRate: 0.5,
      zeroBids: 3,
      zeroRate: 1,
      piratesCaptured: 2,
    });
    expect(pairs).toEqual([{ a: 'ana', b: 'ben', aAbove: 1, bAbove: 1, level: 1 }]);
  });

  it('humans-only leaves out every game with a bot in it', () => {
    const games = [
      game('1', [person('ana'), person('ben')], [1, 2]),
      game('2', [person('ana'), bot], [9, 2]),
    ];
    const { rows } = buildLeaderboard(games, crew, true);
    expect(rows.map((row) => [row.name, row.games])).toEqual([
      ['ben', 1],
      ['ana', 1],
    ]);
  });

  it('a game counts with 2 rounds bid by a bot, not with 3', () => {
    const games = [game('1', [person('ana', [4, 5]), person('ben', [4, 5, 6])], [10, 20])];
    const { rows, pairs } = buildLeaderboard(games, crew, false);
    expect(rows.map((row) => row.name)).toEqual(['ana']);
    expect(rows[0]!.wins).toBe(0); // Ben still finished above her.
    expect(rows[0]!.exactRate).toBeCloseTo(3 / 8); // Rounds 4 and 5 were exact, but not hers.
    expect(pairs).toEqual([]);
  });
});

describe('export and import', () => {
  const profile = (id: string, name: string) => ({ id, name, avatar: 'cat' }) as const;

  it('matches people by name, and importing twice changes nothing', () => {
    const lan = new Store(':memory:');
    lan.addProfile(profile('lan-ana', 'Ana'));
    lan.addProfile(profile('lan-ben', 'Ben'));
    lan.addFinished(game('g1', [person('lan-ana'), person('lan-ben')], [10, 5]));
    const online = new Store(':memory:');
    online.addProfile(profile('online-ana', 'ANA'));

    const data = parseExport(JSON.stringify(exportAll(lan)));
    expect(planImport(online, data)).toEqual({
      matches: [{ incoming: 'Ana', here: 'ANA' }],
      added: ['Ben'],
      newGames: 1,
      knownGames: 0,
    });
    expect(online.finished()).toEqual([]);
    runImport(online, data);
    runImport(online, data);
    expect(online.finished()).toHaveLength(1);
    expect(online.finished()[0]!.seats.map((seat) => seat.profileId)).toEqual([
      'online-ana',
      'lan-ben',
    ]);
    expect(online.profileByName('ana')!.id).toBe('online-ana');
    expect(online.profiles()).toHaveLength(2);
    expect(planImport(online, data)).toMatchObject({ newGames: 0, knownGames: 1 });
  });
});

describe('a file from when there were PINs', () => {
  it('keeps its people and signed-in phones', () => {
    const folder = mkdtempSync(join(tmpdir(), 'pirate-old-'));
    const file = join(folder, 'old.db');
    const old = new Database(file);
    old.exec(`
      CREATE TABLE profiles (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
        avatar TEXT NOT NULL, pin_hash TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES profiles(id),
        trusted INTEGER NOT NULL, created INTEGER NOT NULL);
      INSERT INTO profiles VALUES ('a', 'Ana', 'ana', 'cat', 'salt:hash', 1);
      INSERT INTO sessions VALUES ('phone', 'a', 0, 1);`);
    old.close();
    for (const name of ['Ben', 'Cleo']) {
      // Opened twice: the second time there is nothing left to change.
      const store = new Store(file);
      expect(store.profile('a')).toEqual({ id: 'a', name: 'Ana', avatar: 'cat' });
      expect(store.session('phone')).toBe('a');
      store.addProfile({ id: name, name, avatar: 'crab' });
      store.addSession(`${name}-phone`, name);
      store.close();
    }
    rmSync(folder, { recursive: true });
  });
});

describe('room codes', () => {
  it('have only consonants, no L, and never look rude', () => {
    expect(CODE_LETTERS).not.toMatch(/[AEIOUYL]/);
    for (let i = 0; i < 3000; i++) expect(isRude(newCode(() => false))).toBe(false);
    expect(isRude('FCKK')).toBe(true);
    expect(isRude('BSHT')).toBe(true);
  });
});
