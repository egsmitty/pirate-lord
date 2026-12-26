import { randomUUID } from 'node:crypto';
import { hashToken, Limiter, newToken, sameText } from './auth';
import { newCode } from './codes';
import { buildLeaderboard } from './leaderboard';
import {
  NAME_MAX,
  NAME_MIN,
  PROTOCOL,
  type ClientMessage,
  type Home,
  type Profile,
  type RequestType,
  type Requests,
  type ServerMessage,
} from './protocol';
import { Refused, Room, type RoomWorld, type Viewer } from './room';
import { parseMessage } from './schema';
import type { Store } from './store';
import { TIMINGS, type Timings } from './timings';

const DAY = 24 * 60 * 60 * 1000;

export interface HubOptions {
  store: Store;
  timings?: Partial<Timings>;
  /** Asked for before a new profile or room. Always set online. */
  passphrase?: string;
  /** What to share when the page was opened as localhost. */
  shareUrl?: string;
}

/** One open page. */
export class Connection implements Viewer {
  profile: Profile | null = null;
  tokenHash = '';
  room: Room | null = null;

  constructor(
    readonly address: string,
    readonly send: (message: ServerMessage) => void,
  ) {}
}

/** Knows every room and every open page, and answers what the pages ask. */
export class Hub {
  readonly rooms = new Map<string, Room>();
  /** The one page that counts for each person: the newest. */
  private readonly pages = new Map<string, Connection>();
  private readonly codeTries = new Limiter(10);
  private readonly passphraseTries = new Limiter(5);
  private readonly profiles = new Map<string, Profile>();
  private readonly world: RoomWorld;
  private readonly sweeper: NodeJS.Timeout;

  constructor(private readonly options: HubOptions) {
    const { store } = options;
    this.world = {
      store,
      timings: { ...TIMINGS, ...options.timings },
      profile: (id) => this.profileById(id),
      closed: (room) => {
        this.rooms.delete(room.code);
        for (const page of this.pages.values()) if (page.room === room) page.room = null;
      },
    };
    for (const record of store.rooms()) this.rooms.set(record.code, new Room(this.world, record));
    this.clearOldRooms();
    this.sweeper = setInterval(() => this.clearOldRooms(), DAY / 24);
    this.sweeper.unref();
  }

  close(): void {
    clearInterval(this.sweeper);
    for (const room of this.rooms.values()) room.stop();
  }

  /** A game untouched for 7 days is dropped; an empty lobby or a finished game after one. */
  clearOldRooms(now = Date.now()): void {
    for (const room of [...this.rooms.values()]) {
      const limit = room.inLobby || room.finished ? DAY : 7 * DAY;
      if (now - room.record.updated > limit) room.drop();
    }
  }

  private profileById(id: string): Profile {
    const known = this.profiles.get(id) ?? this.options.store.profile(id);
    if (!known) throw new Error(`No profile ${id}`);
    this.profiles.set(id, known);
    return known;
  }

  // --- Messages

  async receive(page: Connection, raw: string): Promise<void> {
    const message = parseMessage(raw);
    if (!message) {
      const id = idOf(raw);
      if (id)
        page.send({
          type: 'answer',
          id,
          ok: false,
          code: 'invalid',
          message: "The server didn't understand that.",
        });
      return;
    }
    try {
      const data = await this.answer(page, message);
      page.send({ type: 'answer', id: message.id, ok: true, data });
    } catch (error) {
      if (!(error instanceof Refused)) {
        console.error(error);
        page.send({
          type: 'answer',
          id: message.id,
          ok: false,
          code: 'invalid',
          message: 'Something went wrong on the server.',
        });
        return;
      }
      const { code } = error;
      page.send({ type: 'answer', id: message.id, ok: false, code, message: error.message });
      // Out of step: a fresh snapshot puts the phone right.
      if (code === 'stale' && page.profile) page.room?.sendTo(page.profile.id);
    }
  }

  /** The page closed or its phone went silent. */
  gone(page: Connection): void {
    if (page.profile && this.pages.get(page.profile.id) === page) {
      this.pages.delete(page.profile.id);
      page.room?.away(page.profile.id, page);
    }
    page.room = null;
  }

  private async answer(
    page: Connection,
    message: ClientMessage,
  ): Promise<Requests[RequestType]['answer']> {
    switch (message.type) {
      case 'ping':
        return null;
      case 'hello': {
        if (message.protocol !== PROTOCOL) {
          page.send({ type: 'reload' });
          return null;
        }
        const tokenHash = message.token ? hashToken(message.token) : '';
        const owner = tokenHash ? this.options.store.session(tokenHash) : null;
        if (owner) this.settle(page, owner, tokenHash);
        return {
          ...this.home(page.profile),
          me: page.profile,
          shareUrl: this.options.shareUrl ?? null,
          passphrase: this.options.passphrase !== undefined,
        };
      }
      case 'signUp':
        return this.signUp(page, message);
      case 'signIn':
        return this.signIn(page, message);
      case 'home':
        return this.home(page.profile);
      case 'leaderboard':
        return buildLeaderboard(
          this.options.store.finished(),
          this.options.store.profiles().map(({ id, name, avatar }) => ({ id, name, avatar })),
          message.humansOnly,
        );
    }

    const me = page.profile;
    if (!me) throw new Refused('signedOut', 'Please sign in first.');
    switch (message.type) {
      case 'signOut':
        this.options.store.dropSession(page.tokenHash);
        this.gone(page);
        page.profile = null;
        return null;
      case 'createRoom':
        this.createRoom(page, me, message.vsBots);
        return null;
      case 'joinRoom':
        this.joinRoom(page, me, message);
        return null;
      case 'leaveRoom': {
        const { room } = page;
        page.room = null;
        room?.leave(me.id);
        return null;
      }
      case 'presence':
        if (!message.here) page.room?.away(me.id, page);
        else if (page.room && page.room.seatOf(me.id) >= 0) page.room.enter(me.id, page);
        return null;
    }

    const { room } = page;
    if (!room) throw new Refused('noSuchRoom', 'That table is gone.');
    switch (message.type) {
      case 'lobby':
        room.change(me.id, message.change);
        // Whoever was taken off the table is told, also when their phone is locked.
        for (const it of this.pages.values())
          if (it.room === room && it.profile && room.seatOf(it.profile.id) < 0) {
            it.room = null;
            it.send({ type: 'closed', reason: 'removed' });
          }
        return null;
      case 'start':
        room.start(me.id);
        return null;
      case 'act':
        room.act(me.id, message.actionId, message.at, message.move);
        return null;
      case 'setSpeed':
        room.setSpeed(me.id, message.speed);
        return null;
      case 'startRound':
        room.startRound(me.id, message.round);
        return null;
      case 'skipShow':
        room.skipShow(me.id, message.seq);
        return null;
      case 'handOver':
        room.handOver(me.id, message.seat);
        return null;
      case 'endGame':
        room.endGame(me.id);
        return null;
      case 'playAgain':
        room.playAgain(me.id);
        return null;
    }
  }

  private home(me: Profile | null): Home {
    const crew = this.options.store
      .profiles()
      .map(({ id, name, avatar }) => ({ name, avatar, here: this.pages.has(id) }));
    const games = [...this.rooms.values()]
      .filter((room) => me && !room.finished && room.seatOf(me.id) >= 0)
      .sort((a, b) => b.record.updated - a.record.updated)
      .map((room) => ({ code: room.code, round: room.round, crew: room.crew() }));
    return { crew, games };
  }

  // --- Who you are

  /** Ties a page to a person. An older page of the same person is told, and stops. */
  private settle(page: Connection, profileId: string, tokenHash: string): void {
    if (page.profile && page.profile.id !== profileId) this.gone(page);
    const { id, name, avatar } = this.profileById(profileId);
    const older = this.pages.get(id);
    if (older && older !== page) {
      this.gone(older);
      older.profile = null;
      older.send({ type: 'replaced' });
    }
    page.profile = { id, name, avatar };
    page.tokenHash = tokenHash;
    this.pages.set(id, page);
  }

  private openSession(page: Connection, profileId: string) {
    const token = newToken();
    const tokenHash = hashToken(token);
    this.options.store.addSession(tokenHash, profileId);
    this.settle(page, profileId, tokenHash);
    return { token, me: page.profile! };
  }

  private signUp(page: Connection, ask: Requests['signUp']['ask']) {
    const name = ask.name.normalize('NFC').trim().replace(/\s+/g, ' ');
    const length = [...name].length;
    if (length < NAME_MIN || length > NAME_MAX || /\p{C}/u.test(name))
      throw new Refused('invalid', `A name has ${NAME_MIN} to ${NAME_MAX} characters.`);
    this.checkInvited(page, ask);
    if (this.options.store.profileByName(name))
      throw new Refused('nameTaken', `There's already a ${name} in the crew. Is that you?`);
    const profile = { id: randomUUID(), name, avatar: ask.avatar };
    this.options.store.addProfile(profile);
    return this.openSession(page, profile.id);
  }

  private signIn(page: Connection, ask: Requests['signIn']['ask']) {
    this.checkInvited(page, ask);
    const profile = this.options.store.profileByName(ask.name.trim());
    if (!profile) throw new Refused('noSuchName', 'Nobody in the crew has that name.');
    // Someone who just tapped the only name on the list must not push its owner off their seat.
    const owner = this.pages.get(profile.id);
    if (owner && owner !== page && !ask.takeOver)
      throw new Refused('nameInUse', `${profile.name} is playing on another phone right now.`);
    return this.openSession(page, profile.id);
  }

  /** Online only: without it a stranger with the address could play as one of the family. */
  private checkInvited(page: Connection, ask: { passphrase?: string; invite?: string }): void {
    const { passphrase } = this.options;
    if (passphrase === undefined || this.holdsInvite(ask.invite)) return;
    const given = ask.passphrase;
    const wait = this.passphraseTries.blocked(page.address);
    if (wait) throw new Refused('tooManyTries', `Too many tries. Wait ${wait} seconds.`);
    if (given !== undefined && sameText(given.trim().toLowerCase(), passphrase.toLowerCase()))
      return;
    if (given !== undefined) this.passphraseTries.spend(page.address);
    throw new Refused('wrongPassphrase', 'Please enter the family passphrase.');
  }

  /** Someone at the table showed them the QR code. It stops working once the ship has sailed. */
  private holdsInvite(invite: string | undefined): boolean {
    const real = this.rooms.get(invite?.split('/')[0]?.toUpperCase() ?? '')?.invite;
    // The key is far too long to guess, so wrong ones need no counting.
    return invite !== undefined && !!real && sameText(invite, real);
  }

  // --- Rooms

  /** You sit at one table at a time; a lobby you walk away from forgets you. */
  private stepOut(page: Connection, me: Profile, except?: Room): void {
    if (page.room && page.room !== except) page.room.away(me.id, page);
    page.room = null;
    for (const room of [...this.rooms.values()])
      if (room !== except && room.inLobby && room.seatOf(me.id) >= 0) room.leave(me.id);
  }

  private createRoom(page: Connection, me: Profile, vsBots: boolean): void {
    this.stepOut(page, me);
    const code = newCode((it) => this.rooms.has(it));
    const crew = (['tobias', 'finch', 'ines'] as const).map(
      (character) => ({ kind: 'bot', character, level: 'deckhand' }) as const,
    );
    const room = new Room(this.world, {
      code,
      gameId: null,
      hostId: me.id,
      seats: [
        { kind: 'person', profileId: me.id, standIn: false, botBids: [] },
        ...(vsBots ? crew : []),
      ],
      said: [],
      updated: Date.now(),
    });
    this.rooms.set(code, room);
    page.room = room;
    room.enter(me.id, page);
  }

  private joinRoom(page: Connection, me: Profile, ask: Requests['joinRoom']['ask']): void {
    const { code: typed, here = true, back = false } = ask;
    const wait = this.codeTries.blocked(me.id);
    if (wait) throw new Refused('tooManyTries', `Too many tries. Wait ${wait} seconds.`);
    const room = this.rooms.get(typed.trim().toUpperCase());
    if (!room) {
      this.codeTries.spend(me.id);
      throw new Refused('noSuchRoom', 'No table has that code. Check it with the host.');
    }
    if (room.seatOf(me.id) < 0 && !room.inLobby)
      throw new Refused('alreadyStarted', 'That game has already set sail without you.');
    if (room.seatOf(me.id) < 0 && back)
      throw new Refused('noSuchRoom', 'You no longer have a seat at that table.');
    this.stepOut(page, me, room);
    page.room = room;
    // A locked phone may reconnect by itself. That doesn't mean anyone is looking at it.
    if (here || room.seatOf(me.id) < 0) room.enter(me.id, page);
    if (!here) room.away(me.id, page);
  }
}

function idOf(raw: string): string | null {
  try {
    const { id } = JSON.parse(raw) as { id?: unknown };
    return typeof id === 'string' ? id.slice(0, 64) : null;
  } catch {
    return null;
  }
}
