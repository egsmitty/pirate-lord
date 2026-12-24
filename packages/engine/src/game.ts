import { DECK_SIZE, info, sortHand, type Card } from './cards';
import { below, seedRng, shuffle, type RngState } from './rng';
import {
  bidPoints,
  bonusPoints,
  handSize,
  MAX_SEATS,
  MIN_SEATS,
  ROUNDS,
  scoreRound,
} from './scoring';
import {
  addBonus,
  bonusInTrick,
  legalPlays,
  NO_BONUS,
  winnerIndex,
  type Bonus,
  type Declared,
  type Play,
} from './trick';

/**
 * The game as a state machine. `applyAction` is the only way forward: it takes a state and
 * an action and returns a new state, never changing the old one. So config + seed + the list
 * of actions replays any game exactly, which is how the server restores one after a restart.
 *
 *   lobby -start-> dealing -deal-> bidding -last bid-> playing -last card-> trickEnd
 *   trickEnd -sweep-> playing (more cards) or roundEnd -next-> dealing or gameOver
 */
export type Phase =
  'lobby' | 'dealing' | 'bidding' | 'playing' | 'trickEnd' | 'roundEnd' | 'gameOver';

export interface GameConfig {
  /** Players who bid and score. The Ghost at a two-seat table is not one of them. */
  readonly seats: number;
}

/** At two seats, the Ghost's hand and plays use this seat number. */
export const GHOST = 2;

export const hasGhost = (seats: number): boolean => seats === 2;

export interface FinishedTrick {
  readonly plays: readonly Play[];
  readonly winner: number;
}

export interface SeatResult {
  readonly bid: number;
  readonly took: number;
  readonly bidPoints: number;
  /** What was captured, whether or not it scored. */
  readonly bonus: Bonus;
  /** What it was worth: 0 unless the bid was exact. */
  readonly bonusPoints: number;
  readonly points: number;
  /** Running total after this round. */
  readonly total: number;
}

export interface RoundResult {
  readonly round: number;
  readonly dealt: number;
  readonly seats: readonly SeatResult[];
}

export interface GameState {
  readonly config: GameConfig;
  readonly rng: RngState;
  readonly phase: Phase;
  /** 1 to 10; 0 before the start. */
  readonly round: number;
  readonly dealer: number;
  /** One per seat, plus the Ghost's at two seats (top card first). */
  readonly hands: readonly (readonly Card[])[];
  readonly bids: readonly (number | null)[];
  readonly leader: number;
  readonly trick: readonly Play[];
  /** Finished tricks of this round. The last one is still on the table during `trickEnd`. */
  readonly tricks: readonly FinishedTrick[];
  readonly results: readonly RoundResult[];
}

export type Action =
  | { readonly type: 'start' }
  | { readonly type: 'deal' }
  | { readonly type: 'bid'; readonly seat: number; readonly bid: number }
  | {
      readonly type: 'play';
      readonly seat: number;
      readonly card: Card;
      readonly as?: Declared;
    }
  | { readonly type: 'ghostPlay' }
  | { readonly type: 'sweep' }
  | { readonly type: 'next' };

/** Thrown for anything the rules don't allow. The state stays as it was. */
export class IllegalAction extends Error {}

export function createGame(config: GameConfig, seed: string): GameState {
  const { seats } = config;
  if (!Number.isInteger(seats) || seats < MIN_SEATS || seats > MAX_SEATS)
    throw new Error(`A game has ${MIN_SEATS} to ${MAX_SEATS} seats`);
  return {
    config,
    rng: seedRng(seed),
    phase: 'lobby',
    round: 0,
    dealer: 0,
    hands: [],
    bids: [],
    leader: 0,
    trick: [],
    tricks: [],
    results: [],
  };
}

export function applyAction(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'start':
      return start(state);
    case 'deal':
      return deal(state);
    case 'bid':
      return bid(state, action.seat, action.bid);
    case 'play':
      return play(state, action);
    case 'ghostPlay':
      return ghostPlay(state);
    case 'sweep':
      return sweep(state);
    case 'next':
      return nextRound(state);
  }
}

export const replay = (config: GameConfig, seed: string, actions: readonly Action[]): GameState =>
  actions.reduce(applyAction, createGame(config, seed));

// --- What the state implies -------------------------------------------------------------

/** The player left of the dealer leads first and is the "round starter" of the Ghost rules. */
export const starterOf = (state: GameState): number => (state.dealer + 1) % state.config.seats;

/** Everyone in the order they play this trick, the Ghost included. */
export function trickOrder(state: GameState): number[] {
  const { seats } = state.config;
  if (!hasGhost(seats)) return Array.from({ length: seats }, (_, i) => (state.leader + i) % seats);
  const starter = starterOf(state);
  return state.leader === GHOST
    ? [GHOST, starter, 1 - starter]
    : [state.leader, GHOST, 1 - state.leader];
}

/** Whose card is awaited, or null when nobody's is. */
export const turnOf = (state: GameState): number | null =>
  state.phase === 'playing' ? trickOrder(state)[state.trick.length]! : null;

export const tricksTaken = (state: GameState, seat: number): number =>
  state.tricks.filter((trick) => trick.winner === seat).length;

export const totals = (state: GameState): number[] => {
  const last = state.results.at(-1);
  return Array.from({ length: state.config.seats }, (_, seat) => last?.seats[seat]!.total ?? 0);
};

// --- The transitions --------------------------------------------------------------------

function need(condition: boolean, message: string): asserts condition {
  if (!condition) throw new IllegalAction(message);
}

function start(state: GameState): GameState {
  need(state.phase === 'lobby', 'The game has already started');
  const [dealer, rng] = below(state.rng, state.config.seats);
  return { ...state, rng, dealer, round: 1, phase: 'dealing' };
}

function deal(state: GameState): GameState {
  need(state.phase === 'dealing', 'Not time to deal');
  const { seats } = state.config;
  const size = handSize(state.round, seats);
  const [deck, rng] = shuffle(
    Array.from({ length: DECK_SIZE }, (_, card) => card),
    state.rng,
  );
  const hands = Array.from({ length: seats }, (_, seat) =>
    sortHand(deck.slice(seat * size, (seat + 1) * size)),
  );
  // The Ghost's hand stays in deck order: it plays from the top without looking.
  if (hasGhost(seats)) hands.push(deck.slice(GHOST * size, (GHOST + 1) * size));
  return {
    ...state,
    rng,
    hands,
    phase: 'bidding',
    bids: Array.from({ length: seats }, () => null),
    leader: starterOf(state),
    trick: [],
    tricks: [],
  };
}

function bid(state: GameState, seat: number, amount: number): GameState {
  need(state.phase === 'bidding', 'Bidding is closed');
  need(seat >= 0 && seat < state.config.seats, 'No such seat');
  const most = handSize(state.round, state.config.seats);
  need(Number.isInteger(amount) && amount >= 0 && amount <= most, `Bid from 0 to ${most}`);
  const bids = state.bids.map((old, i) => (i === seat ? amount : old));
  return { ...state, bids, phase: bids.includes(null) ? 'bidding' : 'playing' };
}

function play(state: GameState, action: { seat: number; card: Card; as?: Declared }): GameState {
  const { seat, card, as } = action;
  need(turnOf(state) === seat && seat < state.config.seats, 'Not your turn');
  const hand = state.hands[seat]!;
  need(hand.includes(card), "You don't hold that card");
  need(legalPlays(state.trick, hand).includes(card), 'You must follow suit');
  need((info(card).kind === 'tigress') === (as !== undefined), 'Only the Tigress is declared');
  return putDown(state, as ? { seat, card, as } : { seat, card });
}

function ghostPlay(state: GameState): GameState {
  need(hasGhost(state.config.seats) && turnOf(state) === GHOST, "Not the Ghost's turn");
  const card = state.hands[GHOST]![0]!;
  const tigress = info(card).kind === 'tigress';
  return putDown(state, tigress ? { seat: GHOST, card, as: 'escape' } : { seat: GHOST, card });
}

/** Moves a card from a hand to the table, and ends the trick if it was the last one. */
function putDown(state: GameState, played: Play): GameState {
  const hands = state.hands.map((hand, seat) =>
    seat === played.seat ? hand.filter((card) => card !== played.card) : hand,
  );
  const trick = [...state.trick, played];
  if (trick.length < trickOrder(state).length) return { ...state, hands, trick };
  const winner = trick[winnerIndex(trick)]!.seat;
  return {
    ...state,
    hands,
    trick,
    phase: 'trickEnd',
    tricks: [...state.tricks, { plays: trick, winner }],
  };
}

function sweep(state: GameState): GameState {
  need(state.phase === 'trickEnd', 'No finished trick to sweep');
  const cleared = { ...state, trick: [], leader: state.tricks.at(-1)!.winner };
  if (state.hands[0]!.length > 0) return { ...cleared, phase: 'playing' };
  return { ...cleared, phase: 'roundEnd', results: [...state.results, scoreTable(state)] };
}

function scoreTable(state: GameState): RoundResult {
  const dealt = state.tricks.length;
  const before = totals(state);
  const seats = state.bids.map((bid, seat): SeatResult => {
    const won = state.tricks.filter((trick) => trick.winner === seat);
    const bonus = won.map((trick) => bonusInTrick(trick.plays)).reduce(addBonus, NO_BONUS);
    const forBid = bidPoints(bid!, won.length, dealt);
    const points = scoreRound(bid!, won.length, dealt, bonusPoints(bonus));
    return {
      bid: bid!,
      took: won.length,
      bidPoints: forBid,
      bonus,
      bonusPoints: points - forBid,
      points,
      total: before[seat]! + points,
    };
  });
  return { round: state.round, dealt, seats };
}

function nextRound(state: GameState): GameState {
  need(state.phase === 'roundEnd', 'The round is not over');
  if (state.round === ROUNDS) return { ...state, phase: 'gameOver' };
  return {
    ...state,
    phase: 'dealing',
    round: state.round + 1,
    dealer: (state.dealer + 1) % state.config.seats,
    hands: [],
    bids: [],
    tricks: [],
  };
}
