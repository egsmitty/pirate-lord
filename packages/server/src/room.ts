import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { CHARACTERS, chooseBid, choosePlay, type Brain } from '@pirate/bots';
import {
  applyAction,
  createGame,
  GHOST,
  hasGhost,
  info,
  IllegalAction,
  MAX_SEATS,
  MIN_SEATS,
  replay,
  ROUNDS,
  turnOf,
  viewFor,
  type Action,
  type GameState,
} from '@pirate/engine';
import { chatter } from './chatter';
import { LEARNING, SPEEDS } from './protocol';
import type {
  ErrorCode,
  GameMove,
  LobbyChange,
  Moment,
  Profile,
  RoomEvent,
  RoomSnapshot,
  SeatInfo,
  ServerMessage,
  Speed,
} from './protocol';
import type { FinishedSeat, RoomRecord, Seat, Store } from './store';
import type { Timings } from './timings';

/** Long enough that nobody can guess it. */
const newKey = (): string => randomBytes(9).toString('base64url');

/** Something the player should be told, in words they can act on. */
export class Refused extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** One phone looking at the room. */
export interface Viewer {
  send(message: ServerMessage): void;
}

/** What a room needs from the rest of the server. */
export interface RoomWorld {
  store: Store;
  timings: Timings;
  profile(id: string): Profile;
  /** The room is gone; forget it. */
  closed(room: Room): void;
}

/** Someone taking over a person's seat plays as a plain First Mate and says nothing. */
const STAND_IN: Brain = { level: 'mate', style: 'none', rivalWeight: 0.2 };

/**
 * One table: a lobby, then a game, then a lobby again. The room is the only thing that ever
 * moves the game forward. Every accepted action is on disk before anybody hears of it.
 */
export class Room {
  private state: GameState | null = null;
  private actionCount = 0;
  private readonly viewers = new Map<string, Viewer>();
  /** Since when each person has been away. */
  private readonly awaySince = new Map<string, number>();
  /** Who left on purpose, rather than locking a phone. */
  private readonly left = new Set<string>();
  private readonly ready = new Set<number>();
  /** The last action IDs of each person, to ignore a repeated tap. */
  private readonly recent = new Map<string, string[]>();
  private seq = 0;
  private events: RoomEvent[] = [];
  private step: NodeJS.Timeout | null = null;
  private watch: NodeJS.Timeout | null = null;
  private nextRoundAt: number | null = null;
  private dropped = false;
  /** The bids are on show: until when at most, and who has seen enough. Null while playing. */
  private reveal: { until: number; seen: Set<string> } | null = null;
  /** Until when the phones are busy with a big moment, which snapshot brought it, and who had enough. */
  private showUntil = 0;
  private showSeq = -1;
  private readonly skipped = new Set<string>();
  /** Kept in memory only: after a restart the phones simply show a new QR code. */
  private key = newKey();

  constructor(
    private readonly world: RoomWorld,
    readonly record: RoomRecord,
  ) {
    for (const id of this.people()) this.awaySince.set(id, Date.now());
    if (!record.gameId) return;
    const game = world.store.game(record.gameId);
    if (!game) {
      record.gameId = null;
      return;
    }
    this.state = replay(game.config, game.seed, game.actions);
    this.actionCount = game.actions.length;
  }

  // --- Facts

  get code(): string {
    return this.record.code;
  }
  get round(): number {
    return this.state?.round ?? 0;
  }
  get inLobby(): boolean {
    return this.state === null;
  }
  /** What the QR code carries. Only a table in its lobby can be joined, so only then is there one. */
  get invite(): string | null {
    return this.inLobby ? `${this.code}/${this.key}` : null;
  }
  get speed(): Speed {
    return this.record.speed ?? 'steady';
  }
  get finished(): boolean {
    return this.state?.phase === 'gameOver';
  }
  crew(): string[] {
    return this.record.seats.map((seat) => this.nameOf(seat));
  }
  seatOf(profileId: string): number {
    return this.record.seats.findIndex(
      (seat) => seat.kind === 'person' && seat.profileId === profileId,
    );
  }
  private people(): string[] {
    return this.record.seats.flatMap((seat) => (seat.kind === 'person' ? [seat.profileId] : []));
  }
  private nameOf(seat: Seat): string {
    return seat.kind === 'bot'
      ? CHARACTERS[seat.character].name
      : this.world.profile(seat.profileId).name;
  }
  private isPresent(seat: Seat): boolean {
    return seat.kind === 'bot' || this.viewers.has(seat.profileId);
  }

  // --- Coming and going

  /** Seats someone new, or welcomes back someone who already has a seat. */
  enter(profileId: string, viewer: Viewer): void {
    if (this.seatOf(profileId) < 0) {
      if (!this.inLobby)
        throw new Refused('alreadyStarted', 'That game has already set sail without you.');
      if (this.record.seats.length >= MAX_SEATS)
        throw new Refused('roomFull', 'That table is full: 8 is the most.');
      this.record.seats.push({ kind: 'person', profileId, standIn: false, botBids: [] });
    }
    this.viewers.set(profileId, viewer);
    this.left.delete(profileId);
    this.awaySince.delete(profileId);
    const seat = this.record.seats[this.seatOf(profileId)]!;
    // Coming back takes the seat back from the First Mate at once.
    if (seat.kind === 'person') seat.standIn = false;
    this.save();
    this.publish(profileId);
    this.arm();
  }

  /** The phone is locked, gone or looking at something else. The seat stays theirs. */
  away(profileId: string, viewer: Viewer): void {
    if (this.viewers.get(profileId) !== viewer) return;
    this.viewers.delete(profileId);
    this.awaySince.set(profileId, Date.now());
    this.publish();
    this.arm();
  }

  /** Leaving on purpose: gives up the seat in a lobby, keeps it in a game. */
  leave(profileId: string): void {
    this.viewers.delete(profileId);
    this.left.add(profileId);
    const seat = this.seatOf(profileId);
    if (seat < 0) return;
    if (this.inLobby) this.record.seats.splice(seat, 1);
    else this.awaySince.set(profileId, Date.now());
    if (this.people().length === 0) return this.drop();
    // A locked phone may still come back to the podium.
    if (this.finished && this.people().every((id) => this.left.has(id))) return this.drop();
    if (this.record.hostId === profileId) this.passHat();
    this.save();
    this.publish();
    this.arm();
  }

  /** Makes the next present person clockwise the host. */
  private passHat(): boolean {
    const { seats, hostId } = this.record;
    const from = Math.max(0, this.seatOf(hostId));
    for (let i = 0; i < seats.length; i++) {
      const seat = seats[(from + i) % seats.length]!;
      if (seat.kind !== 'person' || seat.profileId === hostId || !this.isPresent(seat)) continue;
      this.record.hostId = seat.profileId;
      return true;
    }
    // Nobody is here. A lobby whose host left still needs an owner for when someone returns.
    if (this.seatOf(hostId) < 0) this.record.hostId = this.people()[0]!;
    return false;
  }

  // --- The lobby

  change(profileId: string, change: LobbyChange): void {
    this.needHost(profileId);
    if (!this.inLobby) throw new Refused('notAllowed', 'The game has already started.');
    const { seats } = this.record;
    if (change.type === 'addBot') {
      if (seats.length >= MAX_SEATS) throw new Refused('roomFull', 'The table is full.');
      this.needFree(change.character, -1);
      seats.push({ kind: 'bot', character: change.character, level: change.level });
    } else {
      const seat = seats[change.seat];
      if (!seat) throw new Refused('invalid', 'That seat is empty.');
      if (change.type === 'setBot') {
        if (seat.kind !== 'bot') throw new Refused('invalid', "That's a person!");
        this.needFree(change.character, change.seat);
        seat.character = change.character;
        seat.level = change.level;
      } else if (change.type === 'move') {
        if (change.to >= seats.length) throw new Refused('invalid', 'That seat is empty.');
        seats.splice(change.seat, 1);
        seats.splice(change.to, 0, seat);
      } else {
        if (seat.kind === 'person') {
          if (seat.profileId === profileId)
            throw new Refused('invalid', 'To leave, use the Leave button.');
          this.viewers.delete(seat.profileId);
        }
        seats.splice(change.seat, 1);
      }
    }
    this.save();
    this.publish();
  }

  private needFree(character: string, except: number): void {
    if (
      this.record.seats.some(
        (seat, i) => i !== except && seat.kind === 'bot' && seat.character === character,
      )
    )
      throw new Refused('invalid', 'That pirate is already aboard.');
  }

  start(profileId: string): void {
    this.needHost(profileId);
    if (!this.inLobby) return; // A second tap on Start.
    const { seats } = this.record;
    if (seats.length < MIN_SEATS) throw new Refused('notAllowed', 'You need at least 2 pirates.');
    const id = randomUUID();
    const config = { seats: seats.length };
    const seed = randomBytes(16).toString('hex');
    for (const seat of seats) if (seat.kind === 'person') seat.botBids = [];
    this.record.gameId = id;
    this.record.said = [];
    this.world.store.together(() => {
      this.world.store.addGame(id, config, seed);
      this.save();
    });
    this.state = createGame(config, seed);
    this.actionCount = 0;
    this.commit({ type: 'start' }, { type: 'deal' });
  }

  /** Back to the lobby with the same crew. */
  playAgain(): void {
    if (!this.finished) return; // Someone else tapped it first.
    const { gameId } = this.record;
    this.state = null;
    this.record.gameId = null;
    this.key = newKey();
    this.ready.clear();
    this.nextRoundAt = null;
    this.world.store.together(() => {
      this.world.store.dropGame(gameId!);
      this.save();
    });
    this.publish();
    this.arm();
  }

  endGame(profileId: string): void {
    this.needHost(profileId);
    this.tellAll({ type: 'closed', reason: 'ended' });
    this.drop();
  }

  handOver(profileId: string, seatNumber: number): void {
    this.needHost(profileId);
    const seat = this.record.seats[seatNumber];
    if (seat?.kind !== 'person' || !this.mayHandOver(seat))
      throw new Refused('notAllowed', 'They need to be away for a minute first.');
    seat.standIn = true;
    this.save();
    this.publish();
    this.arm();
  }

  private mayHandOver(seat: Seat): boolean {
    if (seat.kind === 'bot' || seat.standIn || !this.state || this.finished) return false;
    const since = this.awaySince.get(seat.profileId);
    return since !== undefined && Date.now() - since >= this.world.timings.handOver;
  }

  private needHost(profileId: string): void {
    if (this.record.hostId !== profileId)
      throw new Refused('notAllowed', 'Only the host can do that.');
  }

  /** Also in the middle of a game: a table notices only then that it wants more time. */
  setSpeed(profileId: string, speed: Speed): void {
    this.needHost(profileId);
    this.record.speed = speed;
    this.save();
    this.publish();
    this.arm();
  }

  // --- Playing

  act(profileId: string, actionId: string, at: Moment, move: GameMove): void {
    const recent = this.recent.get(profileId) ?? [];
    if (recent.includes(actionId)) return; // The same tap, sent twice.
    this.recent.set(profileId, [...recent.slice(-30), actionId]);

    const { state } = this;
    const seat = this.seatOf(profileId);
    if (!state || seat < 0 || at.gameId !== this.record.gameId) throw this.stale();
    if (move.type === 'next') return this.tapNext(seat, at);
    if (at.round !== state.round) throw this.stale();
    try {
      if (move.type === 'bid') {
        if (at.phase !== 'bidding' || state.phase !== 'bidding') throw this.stale();
        return this.bidMyself(seat, move.bid);
      }
      if (at.phase !== 'playing' || at.trick !== state.tricks.length) throw this.stale();
      const play: Action = { type: 'play', seat, card: move.card, ...(move.as && { as: move.as }) };
      // The winner may lead the next trick without waiting for the sweep.
      const early = state.phase === 'trickEnd' && state.tricks.at(-1)!.winner === seat;
      if (early && state.hands[seat]!.length > 0) this.commit({ type: 'sweep' }, play);
      else this.commit(play);
    } catch (error) {
      if (error instanceof IllegalAction) throw this.stale(error.message);
      throw error;
    }
  }

  /** A person's own bid also undoes the mark that a First Mate had bid for them this round. */
  private bidMyself(seatNumber: number, bid: number): void {
    const seat = this.record.seats[seatNumber]!;
    if (seat.kind !== 'person') return;
    const { botBids } = seat;
    seat.botBids = botBids.filter((round) => round !== this.round);
    try {
      this.commit({ type: 'bid', seat: seatNumber, bid });
    } catch (error) {
      seat.botBids = botBids;
      throw error;
    }
  }

  private stale = (message = 'The game had already moved on.') => new Refused('stale', message);

  private tapNext(seat: number, at: Moment): void {
    if (this.state?.phase !== 'roundEnd' || at.round !== this.state.round) return;
    this.ready.add(seat);
    if (this.everyoneReady()) this.goOn();
    else {
      this.publish();
      this.arm();
    }
  }

  private everyoneReady(): boolean {
    return this.record.seats.every(
      (seat, i) => seat.kind === 'bot' || !this.isPresent(seat) || this.ready.has(i),
    );
  }

  private goOn(): void {
    this.ready.clear();
    this.nextRoundAt = null;
    if (this.state!.round === ROUNDS) this.commit({ type: 'next' });
    else this.commit({ type: 'next' }, { type: 'deal' });
  }

  /** Seen the bids. Play begins when everyone here has. */
  startRound(profileId: string, round: number): void {
    if (!this.reveal || round !== this.round || this.reveal.seen.has(profileId)) return;
    this.reveal.seen.add(profileId);
    if (!this.everyoneHasSeen()) this.publish();
    this.arm();
  }

  private everyoneHasSeen(): boolean {
    // With nobody looking there is no hurry: a phone may only have blinked off.
    return (
      this.viewers.size > 0 && [...this.viewers.keys()].every((id) => this.reveal!.seen.has(id))
    );
  }

  private endReveal(): void {
    this.reveal = null;
    this.publish();
    this.arm();
  }

  /** Applies actions, saves them, and only then tells everyone. All of them happen, or none. */
  private commit(...actions: Action[]): void {
    const before = this.state!;
    const steps: [Action, GameState][] = [];
    let state = before;
    for (const action of actions) steps.push([action, (state = applyAction(state, action))]);

    const { store } = this.world;
    const events = steps.flatMap(([action, after]) => describe(action, after));
    const line = chatter(state, this.record.seats, events, this.record.said);
    store.together(() => {
      steps.forEach(([action], i) =>
        store.addAction(this.record.gameId!, this.actionCount + i, action),
      );
      if (state.phase === 'roundEnd' && state.round === ROUNDS) this.recordResult(state);
      this.save();
    });
    this.actionCount += steps.length;
    this.state = state;
    this.events.push(...events, ...(line ? [line] : []));
    if (events.some((event) => event.type === 'revealed'))
      this.reveal = { until: Date.now() + this.world.timings.reveal, seen: new Set() };
    else if (state.phase !== 'playing' || events.some((event) => event.type === 'played'))
      this.reveal = null;
    this.publish();
    this.startShow(state, events);
    this.arm();
  }

  /** The tenth round is scored: the game counts, even if nobody looks at the podium. */
  private recordResult(state: GameState): void {
    const seats = this.record.seats.map((seat): FinishedSeat =>
      seat.kind === 'person'
        ? {
            kind: 'person',
            profileId: seat.profileId,
            name: this.nameOf(seat),
            botBids: seat.botBids,
          }
        : {
            kind: 'bot',
            name: this.nameOf(seat),
            character: seat.character,
            level: seat.level,
            botBids: [],
          },
    );
    this.world.store.addFinished({
      id: this.record.gameId!,
      finishedAt: Date.now(),
      seats,
      rounds: state.results,
    });
  }

  // --- What happens by itself

  /** Works out the next automatic step and sets one timer for it. With no person here, none. */
  private arm(): void {
    if (this.step) clearTimeout(this.step);
    this.step = null;
    this.armWatch();
    const { state } = this;
    if (this.dropped || !state || this.viewers.size === 0) {
      this.nextRoundAt = null;
      return;
    }
    const { timings } = this.world;
    const slow = SPEEDS[this.speed];
    // Everybody should have seen what the last card does.
    const last = state.trick.at(-1);
    const antics = last && ['pirate', 'tigress', 'escape'].includes(info(last.card).kind);
    const flourish = antics ? timings.flourish : 0;
    const pause = () => slow * randomInt(timings.botMin, timings.botMax + 1);
    const later = (ms: number, work: () => void) => {
      this.step = setTimeout(work, ms);
    };
    switch (state.phase) {
      case 'lobby':
        // Only after a crash between two writes: carry on where it stopped.
        return later(0, () => this.commit({ type: 'start' }, { type: 'deal' }));
      case 'dealing':
        return later(0, () => this.commit({ type: 'deal' }));
      case 'bidding': {
        const seat = state.bids.findIndex((bid, i) => bid === null && this.brainOf(i));
        if (seat < 0) return;
        const first = state.bids.every((bid) => bid === null);
        return later(pause() + (first ? timings.deal : 0), () => this.botBid(seat));
      }
      case 'playing': {
        if (this.reveal) {
          const left = this.everyoneHasSeen() ? 0 : Math.max(0, this.reveal.until - Date.now());
          return later(left, () => this.endReveal());
        }
        const seat = turnOf(state)!;
        const watch = this.showLeft() + flourish;
        if (hasGhost(state.config.seats) && seat === GHOST)
          return later(watch + pause(), () => this.commit({ type: 'ghostPlay' }));
        if (this.brainOf(seat)) later(watch + pause(), () => this.botPlay(seat));
        return;
      }
      case 'trickEnd': {
        const learning = state.round <= LEARNING.rounds ? timings.learning : 0;
        const hold = this.showLeft() + flourish + slow * (timings.hold + learning);
        return later(hold + timings.sweep, () => this.commit({ type: 'sweep' }));
      }
      case 'roundEnd': {
        if (this.ready.size > 0 && this.everyoneReady()) return later(0, () => this.goOn());
        const fresh = this.nextRoundAt === null;
        this.nextRoundAt ??= Date.now() + timings.nextRound;
        later(this.nextRoundAt - Date.now(), () => this.goOn());
        if (fresh) this.publish();
        return;
      }
      case 'gameOver':
    }
  }

  private startShow(state: GameState, events: RoomEvent[]): void {
    const last = state.trick.at(-1);
    const called = events.some((event) => event.type === 'played') && last;
    if (!called || info(called.card).kind !== 'lord') return;
    // Someone may still be watching the show before this one.
    this.showUntil = Date.now() + this.showLeft() + this.world.timings.lord;
    this.showSeq = this.seq;
    this.skipped.clear();
  }

  /** How long somebody here is still watching. */
  private showLeft(): number {
    if ([...this.viewers.keys()].every((id) => this.skipped.has(id))) return 0;
    return Math.max(0, this.showUntil - Date.now());
  }

  skipShow(profileId: string, seq: number): void {
    if (seq !== this.showSeq) return;
    this.skipped.add(profileId);
    if (this.showLeft() === 0) this.arm();
  }

  /** Wakes up when somebody has been away long enough to change what the host can do. */
  private armWatch(): void {
    if (this.watch) clearTimeout(this.watch);
    this.watch = null;
    if (this.dropped || this.viewers.size === 0) return;
    const { hostGrace, handOver } = this.world.timings;
    const waits = this.people().flatMap((id) => {
      const since = this.awaySince.get(id);
      if (since === undefined) return [];
      const away = Date.now() - since;
      const limits = id === this.record.hostId ? [hostGrace, handOver] : [handOver];
      return limits.filter((limit) => limit > away).map((limit) => limit - away);
    });
    const host = this.awaySince.get(this.record.hostId);
    if (host !== undefined && Date.now() - host >= hostGrace && this.passHat()) {
      this.save();
      this.publish();
      return this.armWatch();
    }
    if (waits.length)
      this.watch = setTimeout(
        () => {
          this.publish();
          this.armWatch();
        },
        Math.min(...waits) + 5,
      );
  }

  private brainOf(seatNumber: number): Brain | null {
    const seat = this.record.seats[seatNumber]!;
    if (seat.kind === 'person') return seat.standIn ? STAND_IN : null;
    const { style, rivalWeight } = CHARACTERS[seat.character];
    return { level: seat.level, style, rivalWeight };
  }

  /** A bot gets the view of its seat and a random seed of its own, never the game's. */
  private think<T>(work: (seed: string) => T): T {
    const started = performance.now();
    const result = work(randomBytes(16).toString('hex'));
    const took = performance.now() - started;
    if (took > 50) console.warn(`A bot thought for ${took.toFixed(0)} ms`);
    return result;
  }

  private botBid(seatNumber: number): void {
    const view = viewFor(this.state!, seatNumber);
    const bid = this.think((seed) => chooseBid(view, this.brainOf(seatNumber)!, seed));
    const seat = this.record.seats[seatNumber]!;
    if (seat.kind === 'person') seat.botBids.push(view.round);
    this.commit({ type: 'bid', seat: seatNumber, bid });
  }

  private botPlay(seat: number): void {
    const view = viewFor(this.state!, seat);
    const choice = this.think((seed) => choosePlay(view, this.brainOf(seat)!, seed));
    this.commit({ type: 'play', seat, ...choice });
  }

  // --- Telling people

  private seatInfo(seat: Seat): SeatInfo {
    const shared = {
      name: this.nameOf(seat),
      present: this.isPresent(seat),
      canHandOver: this.mayHandOver(seat),
    };
    if (seat.kind === 'bot')
      return { ...shared, kind: 'bot', character: seat.character, level: seat.level };
    const { avatar } = this.world.profile(seat.profileId);
    return {
      ...shared,
      kind: 'person',
      profileId: seat.profileId,
      avatar,
      standIn: seat.standIn,
    };
  }

  snapshotFor(profileId: string, events: RoomEvent[] = [], fresh = true): RoomSnapshot {
    const me = this.seatOf(profileId);
    return {
      code: this.code,
      invite: this.invite,
      seq: this.seq,
      fresh,
      gameId: this.record.gameId,
      seats: this.record.seats.map((seat) => this.seatInfo(seat)),
      me,
      host: this.seatOf(this.record.hostId),
      view: this.state && viewFor(this.state, me),
      events,
      speed: this.speed,
      starting: this.reveal !== null,
      ready: this.record.seats.map(
        (seat, i) =>
          seat.kind === 'bot' ||
          (this.reveal ? this.reveal.seen.has(seat.profileId) : this.ready.has(i)),
      ),
      nextInMs: this.nextRoundAt === null ? null : Math.max(0, this.nextRoundAt - Date.now()),
    };
  }

  sendTo(profileId: string): void {
    this.viewers.get(profileId)?.send({ type: 'room', room: this.snapshotFor(profileId) });
  }

  /** `returning` has just come back, and needs the whole picture at once. */
  private publish(returning?: string): void {
    this.seq++;
    const events = this.events;
    this.events = [];
    for (const [profileId, viewer] of this.viewers)
      viewer.send({
        type: 'room',
        room: this.snapshotFor(profileId, events, profileId === returning),
      });
  }

  private tellAll(message: ServerMessage): void {
    for (const viewer of this.viewers.values()) viewer.send(message);
  }

  // --- The end

  private save(): void {
    this.record.updated = Date.now();
    this.world.store.saveRoom(this.record);
  }

  drop(): void {
    this.world.store.dropRoom(this.record);
    this.stop();
    this.world.closed(this);
  }

  /** Stops the clocks. Everything needed to go on later is already on disk. */
  stop(): void {
    this.dropped = true;
    if (this.step) clearTimeout(this.step);
    if (this.watch) clearTimeout(this.watch);
  }
}

/** The public story of an action: what happened, never anything secret. */
function describe(action: Action, after: GameState): RoomEvent[] {
  switch (action.type) {
    case 'start':
    case 'next':
      return [];
    case 'deal':
      return [{ type: 'dealt' }];
    case 'bid': {
      const placed: RoomEvent = { type: 'bidIn', seat: action.seat };
      return after.phase === 'playing' ? [placed, { type: 'revealed' }] : [placed];
    }
    case 'play':
    case 'ghostPlay': {
      const { seat } = after.trick.at(-1)!;
      const played: RoomEvent = { type: 'played', seat };
      return after.phase === 'trickEnd'
        ? [played, { type: 'trickWon', seat: after.tricks.at(-1)!.winner }]
        : [played];
    }
    case 'sweep':
      return after.phase === 'roundEnd'
        ? [{ type: 'swept' }, { type: 'roundOver' }]
        : [{ type: 'swept' }];
  }
}
