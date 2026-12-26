import Database from 'better-sqlite3';
import type { Action, GameConfig, RoundResult } from '@pirate/engine';
import type { CharacterId, Level } from '@pirate/bots';
import type { AvatarId, Profile, Speed } from './protocol';

/** A seat as the room remembers it. */
export type Seat =
  | { kind: 'person'; profileId: string; standIn: boolean; botBids: number[] }
  | { kind: 'bot'; character: CharacterId; level: Level };

/** What must survive a restart besides the game itself. */
export interface RoomRecord {
  code: string;
  gameId: string | null;
  hostId: string;
  seats: Seat[];
  /** Banter already used this game. */
  said: string[];
  /** Missing in rooms from before there was a choice. */
  speed?: Speed;
  updated: number;
}

export interface GameRecord {
  id: string;
  config: GameConfig;
  seed: string;
  actions: Action[];
}

export interface FinishedSeat {
  kind: 'person' | 'bot';
  /** Only for people. */
  profileId?: string;
  name: string;
  character?: CharacterId;
  level?: Level;
  /** The rounds in which a bot bid for this person. */
  botBids: number[];
}

/** A finished game, with enough detail to work out every leaderboard number again. */
export interface FinishedGame {
  id: string;
  finishedAt: number;
  seats: FinishedSeat[];
  rounds: readonly RoundResult[];
}

export const nameKey = (name: string): string => name.normalize('NFC').toLocaleLowerCase('en');

/** Stands where a name would, so that a guest never takes one. Longer than any name can be. */
const guestKey = (id: string): string => `guest ${id}`;

/** The same for someone who deleted their profile while a game still needs their seat. */
const goneKey = (id: string): string => `gone ${id}`;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
    avatar TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES profiles(id),
    created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rooms (
    code TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY, config TEXT NOT NULL, seed TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS actions (
    game_id TEXT NOT NULL, n INTEGER NOT NULL, action TEXT NOT NULL,
    PRIMARY KEY (game_id, n)) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS finished (
    id TEXT PRIMARY KEY, finished_at INTEGER NOT NULL, data TEXT NOT NULL);
`;

interface ProfileRow {
  id: string;
  name: string;
  name_key: string;
  avatar: AvatarId;
}

const toProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  name: row.name,
  avatar: row.avatar,
  ...(row.name_key === guestKey(row.id) && { guest: true as const }),
});

/** All reading and writing of the SQLite file. Calls are synchronous: once one returns, it's saved. */
export class Store {
  private readonly db: Database.Database;

  constructor(file: string) {
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(SCHEMA);
    this.dropPins();
  }

  /** Files from when signing in took a PIN still have its columns. */
  private dropPins(): void {
    const columns = this.db.pragma('table_info(profiles)') as { name: string }[];
    if (!columns.some(({ name }) => name === 'pin_hash')) return;
    this.together(() => {
      this.db.exec('ALTER TABLE profiles DROP COLUMN pin_hash');
      this.db.exec('ALTER TABLE sessions DROP COLUMN trusted');
    });
  }

  close(): void {
    this.db.close();
  }

  /** Everything inside happens, or none of it. */
  together<T>(work: () => T): T {
    return this.db.transaction(work)();
  }

  // --- Profiles and sessions

  /** The family, without guests. */
  profiles(): Profile[] {
    const rows = this.db.prepare('SELECT * FROM profiles ORDER BY name_key').all() as ProfileRow[];
    return rows
      .filter((it) => it.name_key !== goneKey(it.id))
      .map(toProfile)
      .filter((it) => !it.guest);
  }

  profileByName(name: string): Profile | null {
    const row = this.db.prepare('SELECT * FROM profiles WHERE name_key = ?').get(nameKey(name));
    return row ? toProfile(row as ProfileRow) : null;
  }

  profile(id: string): Profile | null {
    const row = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    return row ? toProfile(row as ProfileRow) : null;
  }

  addProfile(profile: Profile): void {
    const key = profile.guest ? guestKey(profile.id) : nameKey(profile.name);
    this.db
      .prepare('INSERT INTO profiles VALUES (?, ?, ?, ?, ?)')
      .run(profile.id, profile.name, key, profile.avatar, Date.now());
  }

  updateProfile(profile: Profile): void {
    const key = profile.guest ? guestKey(profile.id) : nameKey(profile.name);
    this.db
      .prepare('UPDATE profiles SET name = ?, name_key = ?, avatar = ? WHERE id = ?')
      .run(profile.name, key, profile.avatar, profile.id);
  }

  /** Small facts about this server. */
  meta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as
      { value: string } | undefined;
    return row?.value ?? null;
  }

  setMeta(key: string, value: string): void {
    this.db.prepare('INSERT OR REPLACE INTO meta VALUES (?, ?)').run(key, value);
  }

  /** Notes that a phone is still in use: `created` holds when it last said hello. */
  touchSession(tokenHash: string): void {
    this.db
      .prepare('UPDATE sessions SET created = ? WHERE token_hash = ?')
      .run(Date.now(), tokenHash);
  }

  /** Is a phone signed in as this person, that has been used since then? */
  hasPhone(profileId: string, since: number): boolean {
    return !!this.db
      .prepare('SELECT 1 FROM sessions WHERE profile_id = ? AND created >= ? LIMIT 1')
      .get(profileId, since);
  }

  dropSessions(profileId: string): void {
    this.db.prepare('DELETE FROM sessions WHERE profile_id = ?').run(profileId);
  }

  /** Signs every phone out and frees the name. The rest goes with `forgetGone`. */
  deleteProfile(id: string): void {
    this.together(() => {
      this.dropSessions(id);
      this.db.prepare('UPDATE profiles SET name_key = ? WHERE id = ?').run(goneKey(id), id);
    });
  }

  /** Removes deleted profiles for real, once no table has a seat of theirs. */
  forgetGone(isSeated: (id: string) => boolean): void {
    const gone = this.db
      .prepare("SELECT id FROM profiles WHERE name_key = 'gone ' || id")
      .all() as { id: string }[];
    for (const { id } of gone)
      if (!isSeated(id)) this.db.prepare('DELETE FROM profiles WHERE id = ?').run(id);
  }

  addSession(tokenHash: string, profileId: string): void {
    this.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(tokenHash, profileId, Date.now());
  }

  /** Whose phone this is, or null. */
  session(tokenHash: string): string | null {
    const row = this.db
      .prepare('SELECT profile_id FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { profile_id: string } | undefined;
    return row?.profile_id ?? null;
  }

  dropSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  // --- Rooms and running games

  rooms(): RoomRecord[] {
    const rows = this.db.prepare('SELECT data FROM rooms').all() as { data: string }[];
    return rows.map((row) => JSON.parse(row.data) as RoomRecord);
  }

  saveRoom(room: RoomRecord): void {
    this.db
      .prepare('INSERT OR REPLACE INTO rooms VALUES (?, ?, ?)')
      .run(room.code, JSON.stringify(room), room.updated);
  }

  /** Forgets a room and its game log. A finished game stays in the leaderboard. */
  dropRoom(room: RoomRecord): void {
    this.together(() => {
      this.db.prepare('DELETE FROM rooms WHERE code = ?').run(room.code);
      if (room.gameId) this.dropGame(room.gameId);
    });
  }

  addGame(id: string, config: GameConfig, seed: string): void {
    this.db.prepare('INSERT INTO games VALUES (?, ?, ?)').run(id, JSON.stringify(config), seed);
  }

  addAction(gameId: string, n: number, action: Action): void {
    this.db.prepare('INSERT INTO actions VALUES (?, ?, ?)').run(gameId, n, JSON.stringify(action));
  }

  game(id: string): GameRecord | null {
    const row = this.db.prepare('SELECT * FROM games WHERE id = ?').get(id) as
      { config: string; seed: string } | undefined;
    if (!row) return null;
    const actions = this.db
      .prepare('SELECT action FROM actions WHERE game_id = ? ORDER BY n')
      .all(id) as { action: string }[];
    return {
      id,
      config: JSON.parse(row.config) as GameConfig,
      seed: row.seed,
      actions: actions.map((it) => JSON.parse(it.action) as Action),
    };
  }

  dropGame(id: string): void {
    this.db.prepare('DELETE FROM actions WHERE game_id = ?').run(id);
    this.db.prepare('DELETE FROM games WHERE id = ?').run(id);
  }

  // --- Finished games

  finished(): FinishedGame[] {
    const rows = this.db.prepare('SELECT data FROM finished ORDER BY finished_at').all();
    return (rows as { data: string }[]).map((row) => JSON.parse(row.data) as FinishedGame);
  }

  /** Every game has its own ID, so saving one twice changes nothing. Says whether it was new. */
  addFinished(game: FinishedGame): boolean {
    const { changes } = this.db
      .prepare('INSERT OR IGNORE INTO finished VALUES (?, ?, ?)')
      .run(game.id, game.finishedAt, JSON.stringify(game));
    return changes > 0;
  }
}
