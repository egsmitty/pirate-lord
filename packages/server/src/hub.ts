import { randomUUID } from 'node:crypto';
import { hashToken, Limiter, newToken, sameText, slowHash } from './auth';
import { newCode } from './codes';
import { Doorman } from './doorman';
import { buildLeaderboard } from './leaderboard';
import {
  NAME_MAX,
  NAME_MIN,
  PROTOCOL,
  type ClientMessage,
  type Home,
  type Knock,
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
/** A phone unused for so long no longer guards a name: it may well be gone. */
const PHONE_COUNTS = 30 * DAY;

export interface HubOptions {
  store: Store;
  timings?: Partial<Timings>;
  /** Asked for before a new profile or room. Always set online. */
  passphrase?: string;
  /** The name of whoever becomes captain, the first time there is somebody of that name. */
  captain?: string;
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

  /** Has given the family passphrase. */
  trusted = false;
}

function cleanName(typed: string): string {
  const name = typed.normalize('NFC').trim().replace(/\s+/g, ' ');
  const length = [...name].length;
  if (length < NAME_MIN || length > NAME_MAX || /\p{C}/u.test(name))
    throw new Refused('invalid', `A name has ${NAME_MIN} to ${NAME_MAX} characters.`);
  return name;
}

const isFamily = ({ profile }: Connection): boolean => profile !== null && !profile.guest;

/** Knows every room and every open page, and answers what the pages ask. */
export class Hub {
  readonly rooms = new Map<string, Room>();
  /** The one page that counts for each person: the newest. */
  private readonly pages = new Map<string, Connection>();
  private readonly codeTries = new Limiter(10);
  private readonly passphraseTries = new Limiter(5);
  private readonly doorman = new Doorman<Connection>();
  private readonly knockTries = new Limiter(5);
  private readonly profiles = new Map<string, Profile>();
  private readonly world: RoomWorld;
  private readonly sweeper: NodeJS.Timeout;

  constructor(private readonly options: HubOptions) {
    const { store } = options;
    this.world = {
      store,
      timings: { ...TIMINGS, ...options.timings },
      profile: (id) => this.profileById(id),
      closed: (room, reason) => {
        this.rooms.delete(room.code);
        for (const page of this.pages.values())
          if (page.room === room) {
            page.room = null;
            // Also a locked phone is told, or it would wake up at a table that isn't there.
            if (reason) page.send({ type: 'closed', reason });
          }
      },
    };
    for (const record of store.rooms()) this.rooms.set(record.code, new Room(this.world, record));
    this.checkPassphrase();
    this.clearOldRooms();
    this.sweeper = setInterval(() => this.clearOldRooms(), 60_000);
    this.sweeper.unref();
  }

  close(): void {
    clearInterval(this.sweeper);
    for (const room of this.rooms.values()) room.stop();
  }

  /** A game untouched for 7 days is dropped, a finished one after a day, and a lobby after minutes. */
  clearOldRooms(now = Date.now()): void {
    for (const room of [...this.rooms.values()]) {
      const { idleLobby } = this.world.timings;
      const limit = room.inLobby ? idleLobby : room.finished ? DAY : 7 * DAY;
      if (now - room.record.updated > limit) room.drop('idle');
    }
    this.forgetGone();
    this.tellOfKnocks();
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
        if (owner) {
          this.options.store.touchSession(tokenHash);
          this.settle(page, owner, tokenHash);
        }
        return {
          ...this.home(page),
          me: page.profile,
          shareUrl: this.options.shareUrl ?? null,
        };
      }
      case 'unlock':
        this.checkInvited(page, message);
        return this.home(page);
      case 'stopKnocking':
        this.doorman.stop(message.ticket);
        this.tellOfKnocks();
        return null;
      case 'signUp':
        return this.signUp(page, message);
      case 'signIn':
        return this.signIn(page, message);
      case 'home':
        return this.home(page);
      case 'leaderboard':
        if (this.locked(page)) throw new Refused('signedOut', 'Please sign in first.');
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
        page.trusted = false; // Whoever picks up this phone next has to know the passphrase.
        return null;
      case 'answerKnock':
        this.answerKnock(me, message.knock, message.yes);
        return null;
      case 'freeName':
        this.signOutEverywhere(this.crewMember(me, message.name));
        return null;
      case 'removeFromCrew':
        this.remove(this.crewMember(me, message.name));
        return null;
      case 'editProfile':
        return this.editProfile(page, me, message);
      case 'deleteProfile':
        this.deleteProfile(page, me);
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

  /** Strangers with the address learn no names, and nor do guests. */
  private locked(page: Connection): boolean {
    return this.options.passphrase !== undefined && !page.trusted && !isFamily(page);
  }

  private home(page: Connection): Home {
    const me = page.profile;
    const locked = this.locked(page);
    const crew = (locked ? [] : this.options.store.profiles()).map(({ id, name, avatar }) => ({
      name,
      avatar,
      here: this.pages.has(id),
    }));
    const games = [...this.rooms.values()]
      .filter((room) => me && !room.finished && room.seatOf(me.id) >= 0)
      .sort((a, b) => b.record.updated - a.record.updated)
      .map((room) => ({ code: room.code, round: room.round, crew: room.crew() }));
    const captain = locked ? null : this.captain();
    return { crew, locked, captain: captain?.name ?? null, games };
  }

  // --- Who you are

  /** Ties a page to a person. An older page of the same person is told, and stops. */
  private settle(page: Connection, profileId: string, tokenHash: string): void {
    if (page.profile && page.profile.id !== profileId) this.gone(page);
    const profile = this.profileById(profileId);
    const { id } = profile;
    const older = this.pages.get(id);
    if (older && older !== page) {
      this.gone(older);
      older.profile = null;
      older.send({ type: 'replaced' });
    }
    page.profile = profile;
    page.tokenHash = tokenHash;
    this.pages.set(id, page);
    if (this.knocksFor(page).length) page.send({ type: 'knocks', knocks: this.knocksFor(page) });
  }

  private openSession(page: Connection, profileId: string) {
    const token = newToken();
    const tokenHash = hashToken(token);
    this.options.store.addSession(tokenHash, profileId);
    this.settle(page, profileId, tokenHash);
    return { token, me: page.profile! };
  }

  private signUp(page: Connection, ask: Requests['signUp']['ask']) {
    const name = cleanName(ask.name);
    this.checkInvited(page, ask);
    if (this.options.store.profileByName(name))
      throw new Refused('nameTaken', `There's already a ${name} in the crew. Is that you?`);
    const profile: Profile = {
      id: randomUUID(),
      name,
      avatar: ask.avatar,
      ...(ask.guest && { guest: true }),
    };
    this.options.store.addProfile(profile);
    return this.openSession(page, profile.id);
  }

  private editProfile(page: Connection, me: Profile, ask: Requests['editProfile']['ask']): Profile {
    const name = cleanName(ask.name);
    const other = this.options.store.profileByName(name);
    if (other && other.id !== me.id)
      throw new Refused('nameTaken', `There's already a ${name} in the crew.`);
    const profile: Profile = { ...me, name, avatar: ask.avatar };
    this.options.store.updateProfile(profile);
    this.profiles.set(me.id, profile);
    page.profile = profile;
    for (const room of this.rooms.values()) if (room.seatOf(me.id) >= 0) room.refresh();
    return profile;
  }

  private deleteProfile(page: Connection, me: Profile): void {
    if (this.isCaptain(me)) throw new Refused('notAllowed', 'The captain can’t leave the ship.');
    this.gone(page);
    page.profile = null;
    page.trusted = false;
    this.remove(me);
  }

  private remove({ id }: Profile): void {
    this.signOutEverywhere({ id });
    this.options.store.deleteProfile(id);
    for (const room of [...this.rooms.values()]) if (room.seatOf(id) >= 0) room.quit(id);
    this.forgetGone();
  }

  // --- Whose phone is whose. Only online: at home a name is enough.

  /** Remembered by ID, so that another name or a new namesake changes nothing. */
  private captain(): Profile | null {
    const { store, captain, passphrase } = this.options;
    if (passphrase === undefined) return null;
    const crew = store.profiles();
    const known = crew.find((it) => it.id === store.meta('captain'));
    if (known) return known;
    const named = captain ? store.profileByName(captain) : null;
    if (named) store.setMeta('captain', named.id);
    return named;
  }

  private isCaptain(who: Profile): boolean {
    return this.captain()?.id === who.id;
  }

  /**
   * Whoever can change the passphrase owns this server. Doing so signs the captain out everywhere,
   * which is the way back in after losing the captain's only phone.
   */
  private checkPassphrase(): void {
    const { store, passphrase } = this.options;
    if (passphrase === undefined) return;
    const [salt, before] = store.meta('passphrase')?.split(':') ?? [];
    if (salt && before === slowHash(passphrase, salt)) return;
    const captain = this.captain();
    if (before && captain) store.dropSessions(captain.id);
    const fresh = newToken();
    store.setMeta('passphrase', `${fresh}:${slowHash(passphrase, fresh)}`);
  }

  private isGuarded(profile: Profile): boolean {
    if (this.options.passphrase === undefined) return false;
    // Nobody could let the captain in, so that name is never free by itself.
    const since = this.isCaptain(profile) ? 0 : Date.now() - PHONE_COUNTS;
    return this.options.store.hasPhone(profile.id, since);
  }

  /** Lets a phone in that was approved. Otherwise asks the owner and the captain, and refuses. */
  private askOwner(page: Connection, profile: Profile, ticket: string | undefined): void {
    const answer = this.doorman.collect(ticket, profile.id, page);
    if (answer === true) return;
    if (answer === false)
      throw new Refused('turnedAway', 'They said no. Is that really your name?');
    if (answer === 'none' && ticket) {
      const wait = this.knockTries.blocked(page.address);
      if (wait) throw new Refused('tooManyTries', `Too many tries. Wait ${wait} seconds.`);
      this.knockTries.spend(page.address);
      this.doorman.knock(ticket, profile.id, page);
      this.tellOfKnocks();
    }
    const captain = this.captain();
    const other =
      captain && captain.id !== profile.id ? ` Or ask ${captain.name}, the captain.` : '';
    throw new Refused(
      'askOwner',
      `Open the game where ${profile.name} is signed in, and tap “Yes”.${other}`,
    );
  }

  private knocksFor({ profile }: Connection): Knock[] {
    if (!profile) return [];
    const all = this.isCaptain(profile);
    return this.doorman
      .open()
      .filter((it) => all || it.profileId === profile.id)
      .map(({ id, profileId }) => ({
        id,
        name: this.profileById(profileId).name,
        mine: profileId === profile.id,
      }));
  }

  /** Remembers who has something on screen, so that it can be taken away again. */
  private readonly told = new WeakSet<Connection>();
  private tellOfKnocks(): void {
    for (const page of this.pages.values()) {
      const knocks = this.knocksFor(page);
      if (!knocks.length && !this.told.has(page)) continue;
      if (knocks.length) this.told.add(page);
      else this.told.delete(page);
      page.send({ type: 'knocks', knocks });
    }
  }

  private answerKnock(me: Profile, id: string, yes: boolean): void {
    const knock = this.doorman.open().find((it) => it.id === id);
    if (!knock) return; // Somebody else was quicker, or it is too late.
    if (knock.profileId !== me.id && !this.isCaptain(me))
      throw new Refused('notAllowed', 'Only the captain can do that.');
    this.doorman.answer(id, yes);
    if (yes) this.knockTries.forgive(knock.page.address);
    knock.page.send({ type: 'knockAnswered' });
    this.tellOfKnocks();
  }

  /** Somebody the captain may deal with: anyone but the captain. */
  private crewMember(me: Profile, name: string): Profile {
    if (!this.isCaptain(me)) throw new Refused('notAllowed', 'Only the captain can do that.');
    const profile = this.options.store.profileByName(name);
    if (!profile) throw new Refused('noSuchName', 'Nobody in the crew has that name.');
    if (profile.id === me.id) throw new Refused('notAllowed', 'The captain can’t leave the ship.');
    return profile;
  }

  private signOutEverywhere({ id }: { id: string }): void {
    this.options.store.dropSessions(id);
    const page = this.pages.get(id);
    if (!page) return;
    this.gone(page);
    page.profile = null;
    page.trusted = false;
    page.send({ type: 'signedOut' });
  }

  private forgetGone(): void {
    const rooms = [...this.rooms.values()];
    this.options.store.forgetGone((id) => rooms.some((room) => room.seatOf(id) >= 0));
  }

  private signIn(page: Connection, ask: Requests['signIn']['ask']) {
    const known = this.options.store.profileByName(ask.name.trim());
    // A ticket was only given to a phone that knew the passphrase then.
    if (!known || !this.doorman.has(ask.ticket, known.id)) this.checkInvited(page, ask);
    const profile = known;
    if (!profile) throw new Refused('noSuchName', 'Nobody in the crew has that name.');
    if (this.isGuarded(profile)) {
      this.askOwner(page, profile, ask.ticket);
      return this.openSession(page, profile.id);
    }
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
    if (given !== undefined && sameText(given.trim().toLowerCase(), passphrase.toLowerCase())) {
      page.trusted = true;
      return;
    }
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
    if (!room && back) throw new Refused('noSuchRoom', 'That table has closed.');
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
