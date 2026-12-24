import type { Card, Suit } from './cards';
import {
  GHOST,
  hasGhost,
  starterOf,
  totals,
  trickOrder,
  tricksTaken,
  turnOf,
  type FinishedTrick,
  type GameState,
  type Phase,
  type RoundResult,
} from './game';
import { handSize } from './scoring';
import { ledSuit, legalPlays, winnerIndex, type Play } from './trick';

/**
 * Everything one seat may know, and nothing else. This is all that phones and bots ever get,
 * so a cheat has nothing to read: no other hand, no deck, no seed, no unrevealed bid.
 */
export interface PlayerView {
  readonly me: number;
  readonly seats: number;
  readonly phase: Phase;
  readonly round: number;
  /** Cards dealt to each hand this round. */
  readonly dealt: number;
  readonly dealer: number;
  readonly starter: number;
  readonly leader: number;
  /** Everyone in the order they play this trick, the Ghost included. */
  readonly order: readonly number[];
  readonly turn: number | null;
  readonly hand: readonly Card[];
  /** The cards I may play right now; empty when it isn't my turn. */
  readonly legal: readonly Card[];
  /** Cards that would break follow-suit in the trick as it stands, whoever's turn it is. */
  readonly blocked: readonly Card[];
  /** All of them once revealed. Until then only my own; the others are null. */
  readonly bids: readonly (number | null)[];
  readonly hasBid: readonly boolean[];
  readonly took: readonly number[];
  readonly totals: readonly number[];
  readonly trick: readonly Play[];
  readonly led: Suit | null;
  /** Position in `trick` of the card winning so far. */
  readonly winning: number | null;
  /** Finished tricks of this round, which everyone saw. */
  readonly tricks: readonly FinishedTrick[];
  readonly results: readonly RoundResult[];
}

export function viewFor(state: GameState, me: number): PlayerView {
  const { seats } = state.config;
  const seatList = Array.from({ length: seats }, (_, seat) => seat);
  const revealed = !state.bids.includes(null);
  const hand = state.hands[me] ?? [];
  const turn = turnOf(state);
  const allowed = state.phase === 'playing' ? legalPlays(state.trick, hand) : hand;
  return {
    me,
    seats,
    phase: state.phase,
    round: state.round,
    dealt: state.round ? handSize(state.round, seats) : 0,
    dealer: state.dealer,
    starter: starterOf(state),
    leader: state.leader,
    order: trickOrder(state),
    turn,
    hand,
    legal: turn === me ? allowed : [],
    blocked: hand.filter((card) => !allowed.includes(card)),
    bids: state.bids.map((bid, seat) => (revealed || seat === me ? bid : null)),
    hasBid: state.bids.map((bid) => bid !== null),
    took: (hasGhost(seats) ? [...seatList, GHOST] : seatList).map((s) => tricksTaken(state, s)),
    totals: totals(state),
    trick: state.trick,
    led: ledSuit(state.trick),
    winning: state.trick.length ? winnerIndex(state.trick) : null,
    tricks: state.tricks,
    results: state.results,
  };
}
