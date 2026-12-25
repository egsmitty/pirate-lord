import { info, SUITS, type Card, type Declared } from '@pirate/engine';

/**
 * A fast copy of one round, for bots that think by playing thousands of rounds in their head.
 *
 * The engine's version is written to be read; this one is written to be quick. It works on
 * "kinds" (all five Escapes are the same thing), keeps each suit as 14 bits, and changes in
 * place. A test plays both side by side and checks that they never disagree.
 */

/** 0-55 are the numbered cards, exactly as in the engine. */
export const ESCAPE = 56;
export const PIRATE = 57;
export const TIGRESS = 58;
export const LORD = 59;
/** An option rather than a card: the Tigress, declared as an Escape. (58 is "as a Pirate".) */
export const TIGRESS_AS_ESCAPE = 60;

const JOLLY = 3;
const GHOST_SEAT = 2;
/** The extra "hand" that holds every card nobody has seen played. */
export const OUT = 8;
const HOLDERS = 9;

/** `led` when the trick has no suit yet, or never will. Otherwise 0 to 3. */
export const LED_OPEN = -1;
export const LED_NONE = 4;

export function kindOf(card: Card): number {
  const it = info(card);
  switch (it.kind) {
    case 'number':
      return SUITS.indexOf(it.suit) * 14 + it.rank - 1;
    case 'escape':
      return ESCAPE;
    case 'pirate':
      return PIRATE;
    case 'tigress':
      return TIGRESS;
    case 'lord':
      return LORD;
  }
}

export const optionOf = (card: Card, as?: Declared): number =>
  as === 'escape' ? TIGRESS_AS_ESCAPE : kindOf(card);

/** How many bits are set, for every 14-bit number. */
export const BITS = new Uint8Array(1 << 14);
for (let i = 1; i < BITS.length; i++) BITS[i] = BITS[i >> 1]! + (i & 1);

export class Sim {
  private readonly buffer = new Int32Array(HOLDERS * 12);
  private readonly row = (i: number, size = 1) =>
    this.buffer.subarray(i * HOLDERS, (i + size) * HOLDERS);
  /** suit[holder * 4 + suit]: the ranks held, bit 0 being the 1. */
  readonly suit = this.row(0, 4);
  readonly escapes = this.row(4);
  readonly pirates = this.row(5);
  readonly tigress = this.row(6);
  readonly lord = this.row(7);
  /** Cards in hand. */
  readonly left = this.row(8);
  /** Suits a player has shown they lack, one bit each. */
  readonly voids = this.row(9);
  readonly bid = this.row(10);
  readonly took = this.row(11);
  /** Bonus points captured. */
  readonly bonus = new Int32Array(HOLDERS);

  /** Players in a trick, the Ghost included. */
  players = 0;
  seats = 0;
  ghost = false;
  starter = 0;
  dealt = 0;

  leader = 0;
  played = 0;
  led = LED_OPEN;
  /** The option winning the trick, or -1. */
  best = -1;
  bestSeat = -1;
  private pot = 0;
  private potPirates = 0;

  /** An empty table with all 68 cards out. */
  reset(seats: number, dealt: number, starter: number, leader: number): void {
    this.buffer.fill(0);
    this.bonus.fill(0);
    this.seats = seats;
    this.ghost = seats === 2;
    this.players = this.ghost ? 3 : seats;
    this.dealt = dealt;
    this.starter = starter;
    this.leader = leader;
    this.clearTrick();
    for (let s = 0; s < 4; s++) this.suit[OUT * 4 + s] = (1 << 14) - 1;
    this.escapes[OUT] = 5;
    this.pirates[OUT] = 5;
    this.tigress[OUT] = 1;
    this.lord[OUT] = 1;
    this.left[OUT] = 68;
  }

  copy(from: Sim): void {
    this.buffer.set(from.buffer);
    this.bonus.set(from.bonus);
    this.players = from.players;
    this.seats = from.seats;
    this.ghost = from.ghost;
    this.starter = from.starter;
    this.dealt = from.dealt;
    this.leader = from.leader;
    this.played = from.played;
    this.led = from.led;
    this.best = from.best;
    this.bestSeat = from.bestSeat;
    this.pot = from.pot;
    this.potPirates = from.potPirates;
  }

  private clearTrick(): void {
    this.played = 0;
    this.led = LED_OPEN;
    this.best = -1;
    this.bestSeat = -1;
    this.pot = 0;
    this.potPirates = 0;
  }

  /** Adds (+1) or takes away (-1) a card. */
  change(holder: number, kind: number, by: 1 | -1): void {
    if (kind < ESCAPE) this.suit[holder * 4 + ((kind / 14) | 0)]! ^= 1 << (kind % 14);
    else if (kind === ESCAPE) this.escapes[holder]! += by;
    else if (kind === PIRATE) this.pirates[holder]! += by;
    else if (kind === LORD) this.lord[holder]! += by;
    else this.tigress[holder]! += by;
    this.left[holder]! += by;
  }

  /** Who plays at a position of the current trick, with the Ghost's own order at two seats. */
  seatAt(position: number): number {
    if (!this.ghost) {
      const seat = this.leader + position;
      return seat >= this.players ? seat - this.players : seat;
    }
    if (this.leader === GHOST_SEAT)
      return position === 0 ? GHOST_SEAT : position === 1 ? this.starter : 1 - this.starter;
    return position === 0 ? this.leader : position === 1 ? GHOST_SEAT : 1 - this.leader;
  }

  isGhost(seat: number): boolean {
    return this.ghost && seat === GHOST_SEAT;
  }

  /** Would this option be winning if it were played now? */
  beats(option: number): boolean {
    const { best } = this;
    if (best < 0) return true;
    if (option === ESCAPE || option === TIGRESS_AS_ESCAPE || best === LORD) return false;
    if (option === LORD) return true;
    if (best === PIRATE || best === TIGRESS) return false;
    if (option === PIRATE || option === TIGRESS) return true;
    if (best === ESCAPE || best === TIGRESS_AS_ESCAPE) return true;
    const suit = (option / 14) | 0;
    const bestSuit = (best / 14) | 0;
    return suit === bestSuit ? option > best : suit === JOLLY;
  }

  /** Fills `into` with what this hand may play and returns how many options there are. */
  options(seat: number, into: Int32Array): number {
    let count = 0;
    const { led } = this;
    const follow = led >= 0 && led < 4 && this.suit[seat * 4 + led] !== 0;
    for (let s = 0; s < 4; s++) {
      if (follow && s !== led) continue;
      let ranks = this.suit[seat * 4 + s]!;
      while (ranks) {
        const bit = 31 - Math.clz32(ranks);
        ranks ^= 1 << bit;
        into[count++] = s * 14 + bit;
      }
    }
    if (this.escapes[seat]) into[count++] = ESCAPE;
    if (this.pirates[seat]) into[count++] = PIRATE;
    if (this.tigress[seat]) {
      into[count++] = TIGRESS;
      into[count++] = TIGRESS_AS_ESCAPE;
    }
    if (this.lord[seat]) into[count++] = LORD;
    return count;
  }

  play(seat: number, option: number): void {
    if (this.beats(option)) {
      this.best = option;
      this.bestSeat = seat;
    }
    if (option < ESCAPE) {
      const suit = (option / 14) | 0;
      if (this.led === LED_OPEN) this.led = suit;
      else if (this.led < 4 && suit !== this.led && !this.isGhost(seat))
        this.voids[seat]! |= 1 << this.led;
      if (option % 14 === 13) this.pot += suit === JOLLY ? 20 : 10;
    } else if (option !== ESCAPE && option !== TIGRESS_AS_ESCAPE) {
      if (this.led === LED_OPEN) this.led = LED_NONE;
      // Whoever comes after the Pirate Lord is not captured.
      if (option !== LORD && this.best !== LORD) this.potPirates++;
    }
    const kind = option === TIGRESS_AS_ESCAPE ? TIGRESS : option;
    this.change(seat, kind, -1);
    this.change(OUT, kind, -1);
    if (++this.played < this.players) return;
    const winner = this.bestSeat;
    this.took[winner]!++;
    this.bonus[winner]! += this.pot + (this.best === LORD ? 30 * this.potPirates : 0);
    this.leader = winner;
    this.clearTrick();
  }

  /** Points for a finished round. */
  points(seat: number): number {
    const bid = this.bid[seat]!;
    const took = this.took[seat]!;
    if (bid === 0) return took === 0 ? 10 * this.dealt : -10 * this.dealt;
    return bid === took ? 20 * bid + this.bonus[seat]! : -10 * Math.abs(bid - took);
  }
}
