import {
  PROTOCOL,
  type ErrorCode,
  type RequestType,
  type Requests,
  type ServerMessage,
} from '@pirate/server/protocol';

/** An answer of "no" from the server, or no answer at all ("offline"). */
export class NetError extends Error {
  constructor(
    readonly code: ErrorCode | 'offline',
    message: string,
  ) {
    super(message);
  }
}

interface Waiting {
  resolve(data: unknown): void;
  reject(error: NetError): void;
}

export interface NetEvents {
  /** The socket is open: introduce yourself. */
  opened(): void;
  message(message: ServerMessage): void;
  lost(): void;
}

const RETRY = [200, 500, 1000, 2000, 4000];
const HEARTBEAT = 10_000;

/** crypto.randomUUID doesn't exist on plain http, but getRandomValues does. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * One WebSocket that keeps coming back. Phones drop connections whenever they lock, often
 * without telling the page, so every wake-up checks that the server really answers.
 */
export class Net {
  private socket: WebSocket | null = null;
  private readonly waiting = new Map<string, Waiting>();
  private attempt = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(private readonly events: NetEvents) {}

  start(): void {
    this.stopped = false;
    this.connect();
    const wake = () => {
      if (!document.hidden) this.check(1500);
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', wake);
    setInterval(() => {
      if (!document.hidden) this.check(5000);
    }, HEARTBEAT);
  }

  /** For good, because another page has taken over. */
  stop(): void {
    this.stopped = true;
    this.drop();
  }

  resume(): void {
    this.stopped = false;
    this.attempt = 0;
    this.connect();
  }

  private connect(): void {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    if (this.stopped) return;
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${scheme}://${location.host}/ws`);
    this.socket = socket;
    // Anything from a socket that has been given up on is ignored.
    const current = (work: () => void) => () => {
      if (this.socket === socket) work();
    };
    socket.onopen = current(() => {
      this.attempt = 0;
      this.events.opened();
    });
    socket.onclose = current(() => this.drop());
    socket.onmessage = (event) => {
      if (this.socket === socket) this.hear(JSON.parse(String(event.data)) as ServerMessage);
    };
  }

  private hear(message: ServerMessage): void {
    if (message.type !== 'answer') return this.events.message(message);
    const waiting = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    if (message.ok) waiting?.resolve(message.data);
    else waiting?.reject(new NetError(message.code, message.message));
  }

  /** Gives up on this socket and, unless stopped, tries a new one soon. */
  private drop(): void {
    const { socket } = this;
    this.socket = null;
    socket?.close();
    for (const { reject } of this.waiting.values())
      reject(new NetError('offline', 'The connection dropped. Trying again…'));
    this.waiting.clear();
    if (this.stopped) return;
    this.events.lost();
    const wait = RETRY[Math.min(this.attempt++, RETRY.length - 1)]!;
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => this.connect(), wait);
  }

  /** Is the server still there? If it doesn't answer in time, start over. */
  private check(patience: number): void {
    if (this.stopped) return;
    const { socket } = this;
    if (!socket) return this.connect(); // Waiting to retry: there's no reason to wait now.
    if (socket.readyState === WebSocket.CONNECTING) return;
    const timer = setTimeout(() => {
      if (this.socket === socket) this.drop();
    }, patience);
    this.ask('ping', {}).then(
      () => clearTimeout(timer),
      () => clearTimeout(timer),
    );
  }

  ask<T extends RequestType>(type: T, ask: Requests[T]['ask']): Promise<Requests[T]['answer']> {
    return new Promise((resolve, reject) => {
      if (this.socket?.readyState !== WebSocket.OPEN)
        return reject(new NetError('offline', 'No connection right now. Trying again…'));
      const id = newId();
      this.waiting.set(id, { resolve: resolve as (data: unknown) => void, reject });
      this.socket.send(JSON.stringify({ type, id, ...ask }));
    });
  }

  hello(token: string | null) {
    return this.ask('hello', token ? { protocol: PROTOCOL, token } : { protocol: PROTOCOL });
  }
}
