import type { Declared, PlayerView } from '@pirate/engine';
import type { CharacterId, Level } from '@pirate/bots/characters';

/**
 * What the phones and the server say to each other, as JSON over one WebSocket.
 * Raise PROTOCOL when a message changes shape: older pages then reload themselves.
 */
export const PROTOCOL = 5;

/** How long the big moments last on the phones, in milliseconds. Bots wait for them too. */
export const SHOW = { reveal: 5000, lord: 2600 } as const;

/** In the first rounds a finished trick stays a little longer, to see who won it and why. */
export const LEARNING = { rounds: 2, extra: 500 } as const;
export const extraHold = (round: number): number => (round <= LEARNING.rounds ? LEARNING.extra : 0);

export const AVATARS = [
  'parrot',
  'crab',
  'octopus',
  'whale',
  'turtle',
  'cat',
  'monkey',
  'gull',
] as const;
export type AvatarId = (typeof AVATARS)[number];

export const NAME_MIN = 2;
export const NAME_MAX = 14;

export interface Profile {
  id: string;
  name: string;
  avatar: AvatarId;
}

export type SeatInfo = {
  name: string;
  /** Here and looking at the game. Bots always are. */
  present: boolean;
  /** Away long enough that the host may hand the seat to a First Mate. */
  canHandOver: boolean;
} & (
  | { kind: 'person'; profileId: string; avatar: AvatarId; standIn: boolean }
  | { kind: 'bot'; character: CharacterId; level: Level }
);

/** Something that just happened, for animation and speech bubbles only. */
export type RoomEvent =
  | { type: 'dealt' }
  | { type: 'bidIn'; seat: number }
  | { type: 'revealed' }
  | { type: 'played'; seat: number }
  | { type: 'trickWon'; seat: number }
  | { type: 'swept' }
  | { type: 'roundOver' }
  | { type: 'says'; seat: number; text: string };

/** Everything about a room that one seat may see. Sent whole after every change. */
export interface RoomSnapshot {
  code: string;
  /** For the QR code while in the lobby: the room code, a slash and a long secret key. */
  invite: string | null;
  /** Goes up with every snapshot. */
  seq: number;
  /** How things stand, for a phone that lost track: show it at once instead of queueing it. */
  fresh: boolean;
  gameId: string | null;
  seats: SeatInfo[];
  me: number;
  host: number;
  /** null while in the lobby. */
  view: PlayerView | null;
  events: RoomEvent[];
  /** At the end of a round: who tapped "Next round", and when it moves on by itself. */
  ready: boolean[];
  nextInMs: number | null;
}

export interface GameInProgress {
  code: string;
  /** 0 while still in the lobby. */
  round: number;
  crew: string[];
}

export interface Home {
  crew: { name: string; avatar: AvatarId }[];
  games: GameInProgress[];
}

export interface Welcome extends Home {
  me: Profile | null;
  /** The address to share when the page itself was opened as localhost. */
  shareUrl: string | null;
  /** This server asks for the family passphrase before anyone signs in on a new phone. */
  passphrase: boolean;
}

/** Says which moment of the game an action was meant for. */
export interface Moment {
  gameId: string;
  round: number;
  phase: 'bidding' | 'playing' | 'roundEnd';
  /** How many tricks were finished. */
  trick: number;
}

export type GameMove =
  { type: 'bid'; bid: number } | { type: 'play'; card: number; as?: Declared } | { type: 'next' };

export type LobbyChange =
  | { type: 'addBot'; character: CharacterId; level: Level }
  | { type: 'setBot'; seat: number; character: CharacterId; level: Level }
  | { type: 'remove'; seat: number }
  | { type: 'move'; seat: number; to: number };

export interface Requests {
  hello: { ask: { protocol: number; token?: string }; answer: Welcome };
  signUp: {
    ask: { name: string; avatar: AvatarId; passphrase?: string; invite?: string };
    answer: { token: string; me: Profile };
  };
  /**
   * Naming yourself is enough: this is a family. Online it takes the family
   * passphrase too, or the `invite` of a table still in its lobby: whoever scanned that was invited.
   */
  signIn: {
    ask: { name: string; passphrase?: string; invite?: string };
    answer: { token: string; me: Profile };
  };
  signOut: { ask: object; answer: null };
  home: { ask: object; answer: Home };
  createRoom: { ask: { vsBots: boolean }; answer: null };
  /**
   * `here` is false for a page that reconnects while its phone is locked. `back` asks only for a
   * seat this person already has: someone taken off the table must not be seated again by that.
   */
  joinRoom: { ask: { code: string; here?: boolean; back?: boolean }; answer: null };
  leaveRoom: { ask: object; answer: null };
  lobby: { ask: { change: LobbyChange }; answer: null };
  start: { ask: object; answer: null };
  act: { ask: { actionId: string; at: Moment; move: GameMove }; answer: null };
  /** Tapped away the show that came with snapshot `seq`; the table needn't wait for this person. */
  skipShow: { ask: { seq: number }; answer: null };
  handOver: { ask: { seat: number }; answer: null };
  endGame: { ask: object; answer: null };
  playAgain: { ask: object; answer: null };
  leaderboard: { ask: { humansOnly: boolean }; answer: Leaderboard };
  presence: { ask: { here: boolean }; answer: null };
  ping: { ask: object; answer: null };
}
export type RequestType = keyof Requests;

export type ClientMessage = {
  [T in RequestType]: { type: T; id: string } & Requests[T]['ask'];
}[RequestType];

export type ErrorCode =
  | 'tooManyTries'
  | 'nameTaken'
  | 'noSuchName'
  | 'wrongPassphrase'
  | 'noSuchRoom'
  | 'alreadyStarted'
  | 'roomFull'
  | 'notAllowed'
  | 'stale'
  | 'signedOut'
  | 'invalid';

export type ServerMessage =
  | { type: 'answer'; id: string; ok: true; data: unknown }
  | { type: 'answer'; id: string; ok: false; code: ErrorCode; message: string }
  | { type: 'room'; room: RoomSnapshot }
  | { type: 'closed'; reason: 'ended' | 'removed' }
  | { type: 'replaced' }
  | { type: 'reload' };

export interface LeaderboardRow {
  profileId: string;
  name: string;
  avatar: AvatarId;
  games: number;
  wins: number;
  winRate: number;
  average: number;
  bestRound: number;
  /** Wins compared with an even chance at each table: 1 is exactly average luck and skill. */
  edge: number;
  exactRate: number | null;
  zeroBids: number;
  zeroRate: number | null;
  piratesCaptured: number;
}

export interface Leaderboard {
  rows: LeaderboardRow[];
  /** For two people who finished a game together: how often each came out above the other. */
  pairs: { a: string; b: string; aAbove: number; bAbove: number; level: number }[];
}
