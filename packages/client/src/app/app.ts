import { useSyncExternalStore } from 'react';
import type {
  AvatarId,
  GameMove,
  Home,
  Knock,
  Profile,
  RequestType,
  Requests,
  RoomSnapshot,
  ServerMessage,
  Welcome,
} from '@pirate/server/protocol';
import { Net, NetError, newId } from './net';
import { Playback } from './playback';
import { load, save } from './storage';

/** Everything the screens are drawn from. */
export interface AppState {
  /** False until the server has answered for the first time. */
  ready: boolean;
  /** Without a connection for more than 2 seconds. */
  offline: boolean;
  /** This person opened the game on another page, which now has the seat. */
  replaced: boolean;
  me: Profile | null;
  welcome: Welcome | null;
  room: RoomSnapshot | null;
  /**
   * An invitation was opened on a phone that already belongs to someone (their name, if known). It asks
   * first: a link must never quietly play as whoever used this phone before.
   */
  returning: string | null;
  /** The code from a scanned or tapped link, until it has been used. */
  invite: string | null;
  /** The secret part of that link. With it nobody asks for the passphrase. */
  inviteKey: string | null;
  /** Phones that want to sign in as this person, or as anyone if this is the captain. */
  knocks: Knock[];
  /** This phone is waiting to be let in as `name`, and how that can happen. */
  outside: { name: string; how: string } | null;
  /** A short message at the bottom of the screen. */
  note: string | null;
  banter: boolean;
}

const [, linkCode, linkKey] = /^\/j\/([a-z]{4})(?:\/([\w-]+))?\/?$/i.exec(location.pathname) ?? [];

const CLOSED: Record<Extract<ServerMessage, { type: 'closed' }>['reason'], string> = {
  ended: 'The host ended the game. Nothing was recorded.',
  removed: 'The host took you off the table.',
  hostLeft: 'The host left, so the table is closed.',
  idle: 'Nothing happened for a while, so the table is closed.',
};

class App {
  private state: AppState = {
    ready: false,
    offline: false,
    replaced: false,
    me: null,
    welcome: null,
    returning: linkCode && load('token') ? (load('name') ?? '') : null,
    room: null,
    invite: linkCode?.toUpperCase() ?? null,
    inviteKey: linkKey ?? null,
    note: null,
    knocks: [],
    outside: null,
    banter: load('banter') !== 'off',
  };
  private readonly listeners = new Set<() => void>();
  private readonly playback = new Playback((room) => this.set({ room }));
  private readonly net = new Net({
    opened: () => void this.introduce(),
    message: (message) => this.hear(message),
    lost: () => this.lost(),
  });
  /** Only until somebody is signed in, and never on the phone itself. */
  private passphrase: string | null = null;
  /** Proves to the server that it is this phone which is waiting to be let in. */
  private ticket: { name: string; ticket: string } | null = null;
  private offlineTimer: ReturnType<typeof setTimeout> | null = null;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  /** The next snapshot comes after a break and replaces whatever was here. */
  private startOver = true;
  /** A move the server hasn't confirmed yet, to send again after a dropped connection. */
  private unsent: Requests['act']['ask'] | null = null;

  start(): void {
    save('passphrase', null); // Phones used to keep it, where the next person could read it.
    this.net.start();
    this.lost();
    document.addEventListener('visibilitychange', () => {
      // Tell the table at once; the server would only notice a locked phone later.
      this.net.ask('presence', { here: !document.hidden }).catch(() => {});
      if (!document.hidden) this.playback.jumpToEnd();
    });
  }

  read = (): AppState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private set(change: Partial<AppState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  // --- The connection

  private async introduce(): Promise<void> {
    try {
      const welcome = await this.net.hello(this.state.returning === null ? load('token') : null);
      if (!welcome) return; // An outdated page, about to reload.
      if (this.offlineTimer) clearTimeout(this.offlineTimer);
      this.offlineTimer = null;
      this.startOver = true;
      if (welcome.me) save('name', welcome.me.name);
      else if (this.state.returning === null) save('token', null);
      const home = await this.unlocked(welcome);
      this.set({ welcome: { ...welcome, ...home }, me: welcome.me, ready: true, offline: false });
      if (welcome.me) await this.returnToTable();
      else if (this.state.returning === null) await this.knockAgain();
    } catch {
      // The socket dropped again; the next one starts over.
    }
  }

  /** After a dropped connection nobody has to type the passphrase twice. */
  private async unlocked(home: Home): Promise<Home> {
    const { passphrase } = this;
    if (!home.locked || !passphrase) return home;
    try {
      return await this.net.ask('unlock', { passphrase });
    } catch (error) {
      if (!(error instanceof NetError)) throw error;
      if (error.code === 'wrongPassphrase') this.passphrase = null;
      return home;
    }
  }

  /** Straight back to the seat after a reload or a drop, then finish what was interrupted. */
  private async returnToTable(): Promise<void> {
    const { invite } = this.state;
    const code = invite ?? load('room');
    if (!code) return;
    try {
      await this.net.ask('joinRoom', { code, here: !document.hidden, back: !invite });
      this.usedInvite();
      save('room', code);
      const { unsent } = this;
      const now = this.state.room?.view;
      if (unsent && now?.round === unsent.at.round) await this.send(unsent);
    } catch (error) {
      if (!(error instanceof NetError) || error.code === 'offline') return;
      this.usedInvite();
      save('room', null);
      this.playback.clear();
      this.set({ room: null });
      this.note(error.message);
    }
  }

  /** The answer to "Is that you?" on an invitation. */
  async comeBack(itsMe: boolean): Promise<void> {
    this.set({ returning: null });
    if (itsMe) await this.introduce();
  }

  private usedInvite(): void {
    if (!this.state.invite) return;
    this.set({ invite: null, inviteKey: null });
    history.replaceState(null, '', '/');
  }

  private lost(): void {
    this.offlineTimer ??= setTimeout(() => this.set({ offline: true }), 2000);
  }

  private hear(message: ServerMessage): void {
    switch (message.type) {
      case 'room': {
        const { room } = message;
        const { gameId, code, seq } = this.state.room ?? {};
        const same = code === room.code && gameId === room.gameId;
        // Told once more how things stand, in the middle of showing exactly that.
        if (
          same &&
          !this.startOver &&
          room.fresh &&
          (seq === room.seq || this.playback.has(room.seq))
        )
          return;
        // The first snapshot after a break or of a new table is shown at once.
        if (room.fresh || !same) {
          this.startOver = false;
          this.playback.clear();
          this.set({ room });
        } else this.playback.add(room);
        return;
      }
      case 'closed':
        this.forgetTable();
        this.note(CLOSED[message.reason]);
        return void this.refreshHome();
      case 'knocks':
        return this.set({ knocks: message.knocks });
      case 'knockAnswered':
        return void this.knockAgain();
      case 'signedOut':
        void this.forgetMe();
        return this.note('You were signed out by the captain.');
      case 'replaced':
        this.net.stop();
        return this.set({ replaced: true });
      case 'reload':
        return reloadOnce();
      case 'answer':
    }
  }

  /** Take the seat back from the other page. */
  takeOver(): void {
    this.set({ replaced: false });
    this.net.resume();
  }

  // --- What screens can do. Refusals are shown as a note, and false is returned.

  async try<T extends RequestType>(type: T, ask: Requests[T]['ask']): Promise<boolean> {
    try {
      await this.net.ask(type, ask);
      return true;
    } catch (error) {
      this.note((error as Error).message);
      return false;
    }
  }

  ask<T extends RequestType>(type: T, ask: Requests[T]['ask']): Promise<Requests[T]['answer']> {
    return this.net.ask(type, ask);
  }

  /** A scanned code stands in for the passphrase while its table is in the lobby. */
  private invited(): { invite?: string } {
    const { invite, inviteKey } = this.state;
    return invite && inviteKey ? { invite: `${invite}/${inviteKey}` } : {};
  }

  /** The passphrase opens the list of names. */
  async unlock(passphrase: string): Promise<void> {
    const home = await this.net.ask('unlock', { passphrase });
    this.passphrase = passphrase;
    const { welcome } = this.state;
    if (welcome) this.set({ welcome: { ...welcome, ...home } });
  }

  /** Online this takes the family passphrase. The phone stays signed in, but never keeps that. */
  async signIn(name: string, typed?: string, takeOver = false): Promise<void> {
    const passphrase = typed ?? this.passphrase;
    // Phones lose their connection, and a home screen app may even start over, while the owner is asked.
    const knock = JSON.parse(load('knock') ?? 'null') as { name: string; ticket: string } | null;
    const ticket =
      this.ticket?.name === name
        ? this.ticket.ticket
        : knock?.name === name
          ? knock.ticket
          : newId();
    this.ticket = { name, ticket };
    const answer = this.net.ask('signIn', {
      name,
      ticket,
      ...(passphrase && { passphrase }),
      ...this.invited(),
      ...(takeOver && { takeOver }),
    });
    try {
      await this.enter(answer);
      this.stopKnocking();
    } catch (error) {
      if (!(error instanceof NetError) || error.code === 'offline') throw error;
      if (error.code !== 'askOwner') {
        this.stopKnocking();
        throw error;
      }
      save('knock', JSON.stringify(this.ticket));
      this.set({ outside: { name, how: error.message } });
    }
  }

  /** Was this phone let in meanwhile? */
  private async knockAgain(): Promise<void> {
    const knock = JSON.parse(load('knock') ?? 'null') as { name: string } | null;
    const name = this.state.outside?.name ?? knock?.name;
    if (!name || this.state.me) return;
    try {
      await this.signIn(name);
    } catch (error) {
      if (error instanceof NetError && error.code === 'turnedAway') this.note(error.message);
    }
  }

  /** No longer waiting: let in, turned away, or it was the wrong name. */
  stopKnocking(): void {
    if (this.state.outside && this.ticket)
      this.net.ask('stopKnocking', { ticket: this.ticket.ticket }).catch(() => {});
    this.ticket = null;
    save('knock', null);
    this.set({ outside: null });
  }

  answerKnock(knock: string, yes: boolean): void {
    void this.try('answerKnock', { knock, yes });
  }

  async signUp(name: string, avatar: AvatarId, guest: boolean, typed: string): Promise<void> {
    const passphrase = typed || this.passphrase;
    await this.enter(
      this.net.ask('signUp', {
        name,
        avatar,
        ...(guest && { guest }),
        ...(passphrase && { passphrase }),
        ...this.invited(),
      }),
    );
  }

  private async enter(answer: Promise<{ token: string; me: Profile }>): Promise<void> {
    const { token, me } = await answer;
    this.passphrase = null;
    save('token', token);
    save('name', me.name);
    this.set({ me });
    await this.refreshHome();
    if (this.state.invite) await this.returnToTable();
  }

  async signOut(): Promise<void> {
    if (await this.try('signOut', {})) await this.forgetMe();
  }

  async editProfile(name: string, avatar: AvatarId): Promise<void> {
    const me = await this.net.ask('editProfile', { name, avatar });
    save('name', me.name);
    this.set({ me });
    await this.refreshHome();
  }

  async deleteProfile(): Promise<void> {
    if (!(await this.try('deleteProfile', {}))) return;
    await this.forgetMe();
    this.note('Your profile is gone. Fair winds!');
  }

  private async forgetMe(): Promise<void> {
    save('token', null);
    save('name', null);
    this.set({ knocks: [] });
    this.forgetTable();
    await this.refreshHome(); // First, so that a guest never sees the names on the way out.
    this.set({ me: null });
  }

  async refreshHome(): Promise<void> {
    try {
      const home = await this.unlocked(await this.net.ask('home', {}));
      const { welcome } = this.state;
      if (welcome) this.set({ welcome: { ...welcome, ...home } });
    } catch {
      // The old list stays until the connection is back.
    }
  }

  async createRoom(vsBots: boolean): Promise<void> {
    await this.net.ask('createRoom', { vsBots });
    this.rememberTable();
  }

  async joinRoom(code: string): Promise<void> {
    await this.net.ask('joinRoom', { code });
    this.rememberTable();
  }

  private rememberTable(): void {
    if (this.state.room) save('room', this.state.room.code);
  }

  private forgetTable(): void {
    save('room', null);
    this.unsent = null;
    this.playback.clear();
    this.set({ room: null });
  }

  async leaveTable(): Promise<void> {
    if (!(await this.try('leaveRoom', {}))) return;
    this.forgetTable();
    await this.refreshHome();
  }

  /** Sends a move for the moment on screen. The ID makes a repeat harmless. */
  async act(move: GameMove): Promise<boolean> {
    const { room } = this.state;
    if (!room?.view || !room.gameId) return false;
    const { round, phase, tricks } = room.view;
    // The winner may already lead while the last trick is still on the table.
    const meant = phase === 'trickEnd' ? 'playing' : phase;
    if (meant !== 'bidding' && meant !== 'playing' && meant !== 'roundEnd') return false;
    this.playback.jump();
    return this.send({
      actionId: newId(),
      at: { gameId: room.gameId, round, phase: meant, trick: tricks.length },
      move,
    });
  }

  private async send(ask: Requests['act']['ask']): Promise<boolean> {
    this.unsent = ask;
    try {
      await this.net.ask('act', ask);
      this.unsent = null;
      return true;
    } catch (error) {
      if (!(error instanceof NetError)) throw error;
      // Offline: kept, and sent again on return. Stale: the fresh snapshot explains itself.
      if (error.code !== 'offline') this.unsent = null;
      if (error.code !== 'offline' && error.code !== 'stale') this.note(error.message);
      return error.code === 'offline';
    }
  }

  /** Impatient tap: finish the animation now. */
  hurry(): void {
    this.playback.jump();
  }

  startRound(round: number): void {
    this.net.ask('startRound', { round }).catch(() => {});
  }

  /** The table waits for a big moment only as long as somebody is watching. */
  skipShow(seq: number): void {
    this.net.ask('skipShow', { seq }).catch(() => {});
  }

  note(note: string): void {
    if (this.noteTimer) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => this.set({ note: null }), 3500);
    this.set({ note });
  }

  setBanter(on: boolean): void {
    save('banter', on ? null : 'off');
    this.set({ banter: on });
  }
}

/** The server was updated. Reload, but never in a loop if that doesn't help. */
function reloadOnce(): void {
  const key = 'pirate-lord.reloaded';
  try {
    if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 20_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  location.reload();
}

export const app = new App();
export const useApp = (): AppState => useSyncExternalStore(app.subscribe, app.read);
