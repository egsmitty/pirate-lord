import type { Declared, PlayerView } from '@pirate/engine';
import type { CharacterId, Level } from '@pirate/bots/characters';

/**
 * What the phones and the server say to each other, as JSON over one WebSocket.
 * Raise PROTOCOL when a message changes shape: older pages then reload themselves.
 */
export const PROTOCOL = 9;

/** How long the Pirate Lord's entrance lasts on the phones, in milliseconds. Bots wait for it too. */
export const SHOW = { lord: 4200 } as const;
/** And the antics of any other special card. */
export const FLOURISH = 2000;

/** How long cards stay and bots think, chosen by the host. Steady is the normal game. */
export const SPEEDS = { calm: 2.3, steady: 1.5, quick: 1 } as const;
export type Speed = keyof typeof SPEEDS;

/** A finished trick stays this long at the quickest speed, and is then swept away. */
export const HOLD = 1400;
export const SWEEP = 300;

/** In the first rounds a finished trick stays a little longer, to see who won it and why. */
export const LEARNING = { rounds: 2, extra: 500 } as const;
/** How long a finished trick stays to be looked at. */
export const trickHold = (round: number, speed: Speed): number =>
  (HOLD + (round <= LEARNING.rounds ? LEARNING.extra : 0)) * SPEEDS[speed];

export const AVATARS = [
  'parrot',
  'crab',
  'octopus',
  'whale',
  'turtle',
  'cat',
  'monkey',
  'gull',
  'shark',
  'penguin',
  'puffer',
  'dog',
] as const;
export type AvatarId = (typeof AVATARS)[number];

export const NAME_MIN = 2;
export const NAME_MAX = 14;

export interface Profile {
  id: string;
  name: string;
  avatar: AvatarId;
  /** A friend who drops by: plays like anyone, but is on no list and no leaderboard. */
  guest?: true;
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
  speed: Speed;
  /** The bids are being shown, and nobody plays until everyone has tapped "Start round". */
  starting: boolean;
  /** Who tapped "Start round" or "Next round", and when the scorecard moves on by itself. */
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
  /** `here` is someone playing at this moment: only they themselves should tap that name. */
  crew: { name: string; avatar: AvatarId; here: boolean }[];
  /** The names are kept back until this page gives the family passphrase. */
  locked: boolean;
  /** Who may let anyone in and manage the crew. Only online, and only if there is one. */
  captain: string | null;
  games: GameInProgress[];
}

export interface Welcome extends Home {
  me: Profile | null;
  /** The address to share when the page itself was opened as localhost. */
  shareUrl: string | null;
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
  /** Shows the names, for whoever knows the family passphrase. */
  unlock: { ask: { passphrase: string }; answer: Home };
  signUp: {
    ask: {
      name: string;
      avatar: AvatarId;
      guest?: boolean;
      passphrase?: string;
      invite?: string;
    };
    answer: { token: string; me: Profile };
  };
  /**
   * Naming yourself is enough: this is a family. Online it takes the family
   * passphrase too, or the `invite` of a table still in its lobby: whoever scanned that was invited.
   */
  signIn: {
    /** `takeOver` confirms that a name in use on another page is really yours. */
    ask: {
      name: string;
      passphrase?: string;
      invite?: string;
      takeOver?: boolean;
      /** A secret this phone made up. With it, it asks again whether it was let in. */
      ticket?: string;
    };
    answer: { token: string; me: Profile };
  };
  /** The answer of a profile's owner, or of the captain, to a phone that wants to sign in as them. */
  answerKnock: { ask: { knock: string; yes: boolean }; answer: null };
  stopKnocking: { ask: { ticket: string }; answer: null };
  /** For the captain: signs somebody out everywhere, so that their name is free to sign in to. */
  freeName: { ask: { name: string }; answer: null };
  removeFromCrew: { ask: { name: string }; answer: null };
  signOut: { ask: object; answer: null };
  /** Another name or picture; games and scores stay. */
  editProfile: { ask: { name: string; avatar: AvatarId }; answer: Profile };
  /** Off every list for good. */
  deleteProfile: { ask: object; answer: null };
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
  setSpeed: { ask: { speed: Speed }; answer: null };
  /** Seen enough of the bids of this round. */
  startRound: { ask: { round: number }; answer: null };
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

/** Another phone wants to sign in as `name`. */
export interface Knock {
  id: string;
  name: string;
  mine: boolean;
}

/** Why a whole table is gone. */
export type ClosedReason = 'ended' | 'hostLeft' | 'idle';

export type ErrorCode =
  | 'tooManyTries'
  | 'nameTaken'
  | 'noSuchName'
  | 'nameInUse'
  | 'wrongPassphrase'
  | 'askOwner'
  | 'turnedAway'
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
  | { type: 'closed'; reason: 'removed' | ClosedReason }
  | { type: 'replaced' }
  | { type: 'knocks'; knocks: Knock[] }
  /** Somebody said yes or no: sign in again to find out. */
  | { type: 'knockAnswered' }
  | { type: 'signedOut' }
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
