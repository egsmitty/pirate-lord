import WebSocket from 'ws';
import type { GameMove, RequestType, Requests, RoomSnapshot, ServerMessage } from '../src/protocol';
import { PROTOCOL } from '../src/protocol';

/** A pretend phone that talks to a real server over a real socket and keeps all it was sent. */
export class Phone {
  readonly heard: string[] = [];
  readonly messages: ServerMessage[] = [];
  room: RoomSnapshot | null = null;
  token = '';
  private n = 0;
  private readonly waiting = new Map<string, (message: ServerMessage) => void>();
  private watchers: (() => void)[] = [];

  private constructor(private readonly socket: WebSocket) {
    socket.on('message', (data) => {
      const text = String(data);
      const message = JSON.parse(text) as ServerMessage;
      this.heard.push(text);
      this.messages.push(message);
      if (message.type === 'room') this.room = message.room;
      if (message.type === 'closed') this.room = null;
      if (message.type === 'answer') this.waiting.get(message.id)?.(message);
      const { watchers } = this;
      this.watchers = [];
      watchers.forEach((watch) => watch());
    });
  }

  static async open(port: number, token?: string): Promise<Phone> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    await new Promise((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    const phone = new Phone(socket);
    await phone.ask('hello', token ? { protocol: PROTOCOL, token } : { protocol: PROTOCOL });
    phone.token = token ?? '';
    return phone;
  }

  static async join(port: number, name: string, pin = '1234'): Promise<Phone> {
    const phone = await Phone.open(port);
    phone.token = (await phone.ask('signUp', { name, avatar: 'crab', pin })).token;
    return phone;
  }

  ask<T extends RequestType>(type: T, ask: Requests[T]['ask']): Promise<Requests[T]['answer']> {
    const id = `m${++this.n}`;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, (message) => {
        if (message.type !== 'answer') return;
        if (message.ok) resolve(message.data as Requests[T]['answer']);
        else reject(Object.assign(new Error(message.message), { code: message.code }));
      });
      this.socket.send(JSON.stringify({ type, id, ...ask }));
    });
  }

  raw(text: string): void {
    this.socket.send(text);
  }

  /** The moment this phone believes the game is at. */
  at() {
    const { gameId, view } = this.room!;
    const phase = view!.phase === 'trickEnd' ? 'playing' : view!.phase;
    return {
      gameId: gameId!,
      round: view!.round,
      phase: phase as 'bidding' | 'playing' | 'roundEnd',
      trick: view!.tricks.length,
    };
  }

  act(move: GameMove, actionId = `a${++this.n}`, at = this.at()) {
    return this.ask('act', { actionId, at, move });
  }

  /** Plays the first legal card, declaring the Tigress an Escape. */
  playAny() {
    const card = this.room!.view!.legal[0]!;
    return this.act(card === 66 ? { type: 'play', card, as: 'escape' } : { type: 'play', card });
  }

  async until(test: (room: RoomSnapshot | null) => boolean, ms = 8000): Promise<void> {
    const end = Date.now() + ms;
    while (!test(this.room)) {
      const left = end - Date.now();
      if (left <= 0) throw new Error(`Waited too long. Last seen: ${JSON.stringify(this.room)}`);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, Math.min(left, 100));
        this.watchers.push(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
  }

  /** Drops without saying goodbye, like a phone losing its signal. */
  drop(): void {
    this.socket.terminate();
  }
}

/** Answers everything a game asks, until it ends. */
export async function autoplay(phones: Phone[], until: (phone: Phone) => boolean): Promise<void> {
  await Promise.all(
    phones.map(async (phone) => {
      while (!until(phone)) {
        const view = phone.room?.view;
        const seq = phone.room?.seq;
        try {
          if (view?.phase === 'bidding' && !view.hasBid[view.me])
            await phone.act({ type: 'bid', bid: Math.min(1, view.dealt) });
          else if (view?.phase === 'playing' && view.turn === view.me) await phone.playAny();
          else if (view?.phase === 'roundEnd' && !phone.room!.ready[view.me])
            await phone.act({ type: 'next' });
        } catch (error) {
          if ((error as { code?: string }).code !== 'stale') throw error;
        }
        if (phone.room?.seq === seq && !until(phone))
          await phone.until((room) => room?.seq !== seq || until(phone), 15_000);
      }
    }),
  );
}
