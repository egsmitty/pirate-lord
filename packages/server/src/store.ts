import Database from 'better-sqlite3';
import type { Action, GameConfig, RoundResult } from '@pirate/engine';
import type { CharacterId, Level } from '@pirate/bots';
import type { AvatarId, Profile } from './protocol';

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

export interface StoredProfile extends Profile {
  pinHash: string;
}

export const nameKey = (name: string): string => name.normalize('NFC').toLocaleLowerCase('en');

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
    avatar TEXT NOT NULL, pin_hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES profiles(id),
    trusted INTEGER NOT NULL, created INTEGER NOT NULL);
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
  avatar: AvatarId;
  pin_hash: string;
}

const toProfile = (row: ProfileRow): StoredProfile => ({
  id: row.id,
  name: row.name,
  avatar: row.avatar,
  pinHash: row.pin_hash,
});

/** All reading and writing of the SQLite file. Calls are synchronous: once one returns, it's saved. */
export class Store {
  private readonly db: Database.Database;

  constructor(file: string) {
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(SCHEMA);
  }

  close(): void {
    this.db.close();
  }

  /** Everything inside happens, or none of it. */
  together<T>(work: () => T): T {
    return this.db.transaction(work)();
  }

  // --- Profiles and sessions

  profiles(): StoredProfile[] {
    const rows = this.db.prepare('SELECT * FROM profiles ORDER BY name_key').all() as ProfileRow[];
    return rows.map(toProfile);
  }

  profileByName(name: string): StoredProfile | null {
    const row = this.db.prepare('SELECT * FROM profiles WHERE name_key = ?').get(nameKey(name));
    return row ? toProfile(row as ProfileRow) : null;
  }

  profile(id: string): StoredProfile | null {
    const row = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    return row ? toProfile(row as ProfileRow) : null;
  }

  addProfile(profile: StoredProfile): void {
    this.db
      .prepare('INSERT INTO profiles VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        profile.id,
        profile.name,
        nameKey(profile.name),
        profile.avatar,
        profile.pinHash,
        Date.now(),
      );
  }

  /** A new PIN also signs every device out. */
  setPin(profileId: string, pinHash: string): void {
    this.together(() => {
      this.db.prepare('UPDATE profiles SET pin_hash = ? WHERE id = ?').run(pinHash, profileId);
      this.db.prepare('DELETE FROM sessions WHERE profile_id = ?').run(profileId);
    });
  }

  addSession(tokenHash: string, profileId: string, trusted: boolean): void {
    this.db
      .prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)')
      .run(tokenHash, profileId, trusted ? 1 : 0, Date.now());
  }

  /** `trusted` means the family passphrase was given on this device. */
  session(tokenHash: string): { profileId: string; trusted: boolean } | null {
    const row = this.db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(tokenHash) as
      { profile_id: string; trusted: number } | undefined;
    return row ? { profileId: row.profile_id, trusted: row.trusted === 1 } : null;
  }

  trustSession(tokenHash: string): void {
    this.db.prepare('UPDATE sessions SET trusted = 1 WHERE token_hash = ?').run(tokenHash);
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
