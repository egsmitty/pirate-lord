import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { info } from '@pirate/engine';
import type { HubOptions } from '../src/hub';
import { PROTOCOL, type RoomSnapshot } from '../src/protocol';
import { startServer } from '../src/server';
import { Store } from '../src/store';
import { autoplay, Phone } from './phone';

const FAST = {
  reveal: 0,
  flourish: 0,
  lord: 0,
  deal: 1,
  botMin: 1,
  botMax: 2,
  hold: 2,
  sweep: 1,
  nextRound: 400,
  handOver: 150,
};

/** Everything goes in here, and is removed after each test. */
let root: string;
let folder: string;
let store: Store;
let server: Awaited<ReturnType<typeof startServer>>;

const launch = async (options: Partial<HubOptions> = {}) => {
  store = new Store(join(folder, 'test.db'));
  server = await startServer({ store, port: 0, host: '127.0.0.1', timings: FAST, ...options });
};
const shutDown = async () => {
  await server.close();
  store.close();
};
beforeEach(async () => {
  root = folder = mkdtempSync(join(tmpdir(), 'pirate-'));
  await launch();
});
afterEach(async () => {
  await shutDown();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
});

const NAMES = ['Ana', 'Ben', 'Cleo', 'Dov'];

/** People at one table, the first being host, with the game started. */
async function table(people: number, bots = 0): Promise<Phone[]> {
  const phones = await Promise.all(
    NAMES.slice(0, people).map((name) => Phone.join(server.port, name)),
  );
  await phones[0]!.ask('createRoom', { vsBots: false });
  const { code } = phones[0]!.room!;
  for (const phone of phones.slice(1)) await phone.ask('joinRoom', { code });
  for (const character of (['finch', 'pip', 'ines'] as const).slice(0, bots))
    await phones[0]!.ask('lobby', { change: { type: 'addBot', character, level: 'deckhand' } });
  await phones[0]!.ask('start', {});
  await Promise.all(phones.map((phone) => phone.until((room) => room?.view?.phase === 'bidding')));
  return phones;
}

const isOver = (phone: Phone) => phone.room?.view?.phase === 'gameOver';
const myTurn = (room: RoomSnapshot | null) =>
  room?.view?.phase === 'playing' && room.view.turn === room.view.me;

describe('signing in', () => {
  it('names are unique ignoring case, and 2 to 14 characters long', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const other = await Phone.open(server.port);
    const signUp = (name: string) => other.ask('signUp', { name, avatar: 'cat' });
    await expect(signUp('aNA')).rejects.toMatchObject({ code: 'nameTaken' });
    await expect(signUp('A')).rejects.toMatchObject({ code: 'invalid' });
    await expect(signUp('A name far too long')).rejects.toMatchObject({ code: 'invalid' });
    await expect(signUp('José')).resolves.toMatchObject({ me: { name: 'José' } });
    expect(ana.token).toHaveLength(64);
  });

  it('at home a name is enough, and tokens are stored only as hashes', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const other = await Phone.open(server.port);
    await expect(other.ask('signIn', { name: 'Nobody' })).rejects.toMatchObject({
      code: 'noSuchName',
    });
    const { me, token } = await other.ask('signIn', { name: 'ana', takeOver: true });
    expect(me.name).toBe('Ana');
    expect(token).not.toBe(ana.token);
    expect(store.session(token)).toBeNull();
    // Both phones stay signed in.
    for (const known of [ana.token, token]) {
      const again = await Phone.open(server.port, known);
      expect((await again.ask('hello', { protocol: PROTOCOL, token: known })).me).toEqual(me);
    }
  });

  it('online, nobody gets in on a new phone without the family passphrase', async () => {
    await shutDown();
    await launch({ passphrase: 'Kraken Soup' });
    const phone = await Phone.open(server.port);
    const me = { name: 'Ana', avatar: 'cat' } as const;
    await expect(phone.ask('signUp', me)).rejects.toMatchObject({ code: 'wrongPassphrase' });
    const { token } = await phone.ask('signUp', { ...me, passphrase: 'kraken soup' });
    await phone.ask('createRoom', { vsBots: false });
    const elsewhere = await Phone.open(server.port);
    await expect(elsewhere.ask('signIn', { name: 'Ana' })).rejects.toMatchObject({
      code: 'wrongPassphrase',
    });
    await expect(elsewhere.ask('createRoom', { vsBots: false })).rejects.toBeTruthy();
    await elsewhere.ask('signIn', { name: 'Ana', passphrase: ' Kraken soup', takeOver: true });
    await elsewhere.ask('createRoom', { vsBots: false });
    // A phone that is signed in is never asked again.
    const back = await Phone.open(server.port, token);
    await back.ask('createRoom', { vsBots: false });
  });

  it('online, the code of a lobby stands in for the passphrase, until the ship sails', async () => {
    await shutDown();
    await launch({ passphrase: 'Kraken Soup' });
    const ana = await Phone.open(server.port);
    await ana.ask('signUp', { name: 'Ana', avatar: 'cat', passphrase: 'Kraken Soup' });
    await ana.ask('createRoom', { vsBots: true });
    const code = ana.room!.code;
    const invite = ana.room!.invite!;
    expect(invite).toMatch(new RegExp(`^${code}/[\\w-]{12}$`));
    const ben = await Phone.open(server.port);
    const me = { name: 'Ben', avatar: 'crab' } as const;
    // The four letters alone could be guessed, so they are not enough.
    for (const wrong of [code, `${code}/`, `${code}/undefined`, 'ZZZZ/null', ''])
      await expect(ben.ask('signUp', { ...me, invite: wrong })).rejects.toMatchObject({
        code: 'wrongPassphrase',
      });
    await ben.ask('signUp', { ...me, invite });
    await ben.ask('joinRoom', { code });
    await ana.ask('start', {});
    expect(ana.room!.invite).toBeNull();
    const late = await Phone.open(server.port);
    await expect(late.ask('signIn', { name: 'Ben', invite })).rejects.toMatchObject({
      code: 'wrongPassphrase',
    });
  });

  it('online, many wrong passphrases at the same moment do not slip past the limit', async () => {
    await shutDown();
    await launch({ passphrase: 'Kraken Soup' });
    const ana = await Phone.open(server.port);
    await ana.ask('signUp', { name: 'Ana', avatar: 'cat', passphrase: 'Kraken Soup' });
    const thief = await Phone.open(server.port);
    const tries = await Promise.allSettled(
      Array.from({ length: 20 }, () => thief.ask('signIn', { name: 'Ana', passphrase: 'rum' })),
    );
    const codes = tries.map((t) => (t as PromiseRejectedResult).reason.code as string);
    expect(codes.filter((code) => code === 'wrongPassphrase')).toHaveLength(5);
    await expect(
      thief.ask('signIn', { name: 'Ana', passphrase: 'Kraken Soup' }),
    ).rejects.toMatchObject({ code: 'tooManyTries' });
  });

  it('a name in use on another phone is not taken without asking', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const dad = await Phone.open(server.port);
    await expect(dad.ask('signIn', { name: 'Ana' })).rejects.toMatchObject({ code: 'nameInUse' });
    expect(ana.messages.some((message) => message.type === 'replaced')).toBe(false);
    await dad.ask('signIn', { name: 'Ana', takeOver: true });
    await ana.until(() => ana.messages.some((message) => message.type === 'replaced'));
  });

  it('the newest page of a profile wins and the other is told', async () => {
    const first = await Phone.join(server.port, 'Ana');
    await first.ask('createRoom', { vsBots: true });
    const second = await Phone.open(server.port, first.token);
    await first.until(() => first.messages.some((message) => message.type === 'replaced'));
    await second.ask('joinRoom', { code: first.room!.code });
    expect(second.room!.seats[0]).toMatchObject({ name: 'Ana', present: true });
  });

  it('an old page is told to reload', async () => {
    const phone = await Phone.open(server.port);
    await phone.ask('hello', { protocol: -1 });
    expect(phone.messages).toContainEqual({ type: 'reload' });
  });
});

describe('the lobby', () => {
  it('codes work in any case and wrong guesses are limited', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const ben = await Phone.join(server.port, 'Ben');
    await ana.ask('createRoom', { vsBots: false });
    const { code } = ana.room!;
    expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
    await ben.ask('joinRoom', { code: code.toLowerCase() });
    expect(ben.room!.seats.map((seat) => seat.name)).toEqual(['Ana', 'Ben']);
    for (let i = 0; i < 10; i++)
      await expect(ben.ask('joinRoom', { code: 'AAAA' })).rejects.toMatchObject({
        code: 'noSuchRoom',
      });
    await expect(ben.ask('joinRoom', { code })).rejects.toMatchObject({ code: 'tooManyTries' });
  });

  it('the host adds, changes, moves and removes; nobody else can', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const ben = await Phone.join(server.port, 'Ben');
    await ana.ask('createRoom', { vsBots: true });
    await ben.ask('joinRoom', { code: ana.room!.code });
    await expect(ben.ask('lobby', { change: { type: 'remove', seat: 1 } })).rejects.toMatchObject({
      code: 'notAllowed',
    });
    await ana.ask('lobby', {
      change: { type: 'setBot', seat: 1, character: 'vance', level: 'captain' },
    });
    await ana.ask('lobby', { change: { type: 'move', seat: 4, to: 0 } });
    await ana.until((room) => room?.seats[0]?.name === 'Ben');
    expect(ana.room!.seats[2]).toMatchObject({ character: 'vance', level: 'captain' });
    expect(ana.room!.host).toBe(1);
    await ana.ask('lobby', { change: { type: 'remove', seat: 0 } });
    await ben.until((room) => room === null);
    expect(ben.messages.at(-1)).toEqual({ type: 'closed', reason: 'removed' });
  });

  it('a started game cannot be joined by someone new', async () => {
    const [ana] = await table(2);
    const eve = await Phone.join(server.port, 'Eve');
    await expect(eve.ask('joinRoom', { code: ana!.room!.code })).rejects.toMatchObject({
      code: 'alreadyStarted',
    });
  });
});

describe('playing', () => {
  it('three people and two bots finish a game, and it reaches the leaderboard', async () => {
    const phones = await table(3, 2);
    await autoplay(phones, isOver);
    const board = await phones[0]!.ask('leaderboard', { humansOnly: false });
    expect(board.rows.map((row) => row.games)).toEqual([1, 1, 1]);
    expect((await phones[0]!.ask('leaderboard', { humansOnly: true })).rows).toEqual([]);
    await expect(phones[1]!.ask('playAgain', {})).rejects.toMatchObject({ code: 'notAllowed' });
    await phones[0]!.ask('playAgain', {});
    await phones[2]!.until((room) => room?.view === null);
    expect(phones[2]!.room!.seats).toHaveLength(5);
  }, 60_000);

  it('two people and the Ghost finish a game', async () => {
    const phones = await table(2);
    await autoplay(phones, isOver);
    expect(phones[0]!.room!.view!.results).toHaveLength(10);
  }, 60_000);

  it('bids that arrive at the same moment all count', async () => {
    const phones = await table(4);
    const at = phones.map((phone) => phone.at());
    await Promise.all(phones.map((phone, i) => phone.act({ type: 'bid', bid: i % 2 }, 'x', at[i])));
    await phones[0]!.until((room) => room?.view?.phase === 'playing');
    expect(phones[0]!.room!.view!.bids).toEqual([0, 1, 0, 1]);
  });

  it('a repeated action is ignored; an outdated one gets a fresh snapshot', async () => {
    const [ana, ben] = await table(2);
    const early = ana!.at();
    await ana!.act({ type: 'bid', bid: 1 }, 'tap');
    await ana!.act({ type: 'bid', bid: 1 }, 'tap');
    await ben!.act({ type: 'bid', bid: 0 });
    await ana!.until((room) => room?.view?.phase === 'playing');
    const { length } = ana!.messages;
    await expect(ana!.act({ type: 'bid', bid: 0 }, 'late', early)).rejects.toMatchObject({
      code: 'stale',
    });
    await ana!.until(() => ana!.messages.slice(length).some((m) => m.type === 'room'));
    expect(ana!.room!.view!.bids).toEqual([1, 0]);
  });

  it('a card out of turn is refused', async () => {
    const phones = await table(3);
    await Promise.all(phones.map((phone) => phone.act({ type: 'bid', bid: 0 })));
    await Promise.all(phones.map((p) => p.until((room) => room?.view?.phase === 'playing')));
    const waiting = phones.find((phone) => !myTurn(phone.room))!;
    const card = waiting.room!.view!.hand[0]!;
    await expect(
      waiting.act({ type: 'play', card, ...(card === 66 && { as: 'pirate' as const }) }),
    ).rejects.toMatchObject({ code: 'stale' });
  });

  it('nonsense messages are refused and do no harm', async () => {
    const [ana] = await table(2);
    ana!.raw('not json');
    ana!.raw('{"type":"act","id":"z"}');
    ana!.raw(
      JSON.stringify({ type: 'lobby', id: 'y', change: { type: 'move', seat: -1, to: 99 } }),
    );
    await ana!.ask('ping', {});
    await ana!.act({ type: 'bid', bid: 1 });
  });

  it('two people tapping "Next round" move on by one round only', async () => {
    const phones = await table(2);
    await autoplay(phones, (phone) => phone.room?.view?.phase === 'roundEnd');
    const at = phones[0]!.at();
    await Promise.all(phones.map((phone) => phone.act({ type: 'next' }, 'n', at)));
    await phones[0]!.act({ type: 'next' }, 'again', at);
    await phones[0]!.until((room) => room?.view?.phase === 'bidding');
    expect(phones[0]!.room!.view!.round).toBe(2);
  });

  it('the scorecard moves on by itself', async () => {
    const phones = await table(2);
    await autoplay(phones, (phone) => phone.room?.view?.phase === 'roundEnd');
    await phones[0]!.until((room) => (room?.nextInMs ?? 0) > 0);
    await phones[0]!.until((room) => room?.view?.round === 2);
  });
});

describe('the big moments', () => {
  const REVEAL = 700;
  const bids = async (phones: Phone[]) => {
    for (const [i, phone] of phones.entries()) {
      const { gameId, view } = phone.room!;
      await phone.ask('act', {
        actionId: `bid${i}`,
        at: { gameId: gameId!, round: view!.round, phase: 'bidding', trick: 0 },
        move: { type: 'bid', bid: 0 },
      });
    }
  };
  const shown = (phone: Phone) =>
    phone.messages.find(
      (it) => it.type === 'room' && it.room.events.some(({ type }) => type === 'revealed'),
    ) as { room: RoomSnapshot } | undefined;
  const cardOut = (room: RoomSnapshot | null) =>
    (room?.view?.trick.length ?? 0) > 0 || (room?.view?.tricks.length ?? 0) > 0;
  /** A table where a bot leads the first round. */
  const botLeads = async (people: number) => {
    for (;;) {
      await shutDown();
      folder = mkdtempSync(join(folder, 'next-'));
      await launch({ timings: { ...FAST, reveal: REVEAL } });
      const phones = await table(people, 2);
      await bids(phones);
      await phones[0]!.until(() => shown(phones[0]!) !== undefined);
      if (phones[0]!.room!.view!.order[0]! >= people) return phones;
    }
  };

  it('bots wait until the bids have been seen, but no longer when everybody is ready', async () => {
    const patient = await botLeads(1);
    let since = Date.now();
    await patient[0]!.until(cardOut);
    expect(Date.now() - since).toBeGreaterThan(REVEAL - 150);

    const [ana, ben] = (await botLeads(2)) as [Phone, Phone];
    since = Date.now();
    const { round } = ana.room!.view!;
    expect(ana.room).toMatchObject({ starting: true, ready: [false, false, true, true] });
    await ana.ask('startRound', { round });
    await ben.until((room) => room?.ready[0] === true);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(cardOut(ana.room)).toBe(false); // Ben is still reading the bids.
    expect(ana.room!.starting).toBe(true);
    await ben.ask('startRound', { round });
    await ana.until(cardOut);
    expect(ana.room!.starting).toBe(false);
    expect(Date.now() - since).toBeLessThan(REVEAL - 100);
  });

  it('only the host sets the speed, and it survives a restart', async () => {
    const [ana, ben] = (await table(2)) as [Phone, Phone];
    expect(ana.room!.speed).toBe('steady');
    await expect(ben.ask('setSpeed', { speed: 'quick' })).rejects.toMatchObject({
      code: 'notAllowed',
    });
    await ana.ask('setSpeed', { speed: 'calm' });
    await ben.until((room) => room?.speed === 'calm');
    const { code } = ana.room!;
    await shutDown();
    await launch();
    const back = await Phone.open(server.port, ana.token);
    await back.ask('joinRoom', { code });
    expect(back.room!.speed).toBe('calm');
  });

  it('a phone that blinks on and off does not make the table wait again', async () => {
    const [ana, ben] = (await botLeads(2)) as [Phone, Phone];
    const since = Date.now();
    const blink = setInterval(() => {
      void ben.ask('presence', { here: false });
      void ben.ask('presence', { here: true });
    }, 200);
    await ana.until(cardOut);
    clearInterval(blink);
    expect(Date.now() - since).toBeLessThan(REVEAL + 400);
  });
});

describe('phones that come and go', () => {
  it('a new phone reclaims the seat by name', async () => {
    const [ana, ben] = await table(2, 1);
    const hand = ben!.room!.view!.hand;
    const { code } = ben!.room!;
    ben!.drop();
    await ana!.until((room) => room?.seats[1]?.present === false);
    const fresh = await Phone.open(server.port);
    const { me } = await fresh.ask('signIn', { name: 'ben' });
    expect(me.name).toBe('Ben');
    const { games } = await fresh.ask('home', {});
    expect(games).toEqual([{ code, round: 1, crew: ['Ana', 'Ben', 'Finch'] }]);
    await fresh.ask('joinRoom', { code });
    expect(fresh.room!.view).toMatchObject({ me: 1, hand });
  });

  it('a dropped phone is shown as away, and can be handed over and taken back', async () => {
    const [ana, ben] = await table(2);
    ben!.drop();
    await ana!.until((room) => room?.seats[1]?.present === false);
    await expect(ana!.ask('handOver', { seat: 1 })).rejects.toMatchObject({ code: 'notAllowed' });
    await ana!.until((room) => room?.seats[1]?.canHandOver === true);
    await ana!.act({ type: 'bid', bid: 0 });
    await ana!.ask('handOver', { seat: 1 });
    await ana!.until((room) => room?.view?.phase === 'playing');
    expect(ana!.room!.seats[1]).toMatchObject({ standIn: true, name: 'Ben' });
    const back = await Phone.open(server.port, ben!.token);
    await back.ask('joinRoom', { code: ana!.room!.code });
    expect(back.room!.seats[1]).toMatchObject({ standIn: false, present: true });
  });

  it('whoever made the table stays host, however long they are away', async () => {
    const [ana, ben] = await table(2);
    ana!.drop();
    await ben!.until((room) => room?.seats[0]?.canHandOver === true);
    expect(ben!.room!.host).toBe(0);
    await expect(ben!.ask('setSpeed', { speed: 'quick' })).rejects.toMatchObject({
      code: 'notAllowed',
    });
    await expect(ben!.ask('endGame', {})).rejects.toMatchObject({ code: 'notAllowed' });
    // But the table is not stuck: anyone may let a First Mate play for the missing host.
    await ben!.ask('handOver', { seat: 0 });
    await ben!.until((room) => {
      const host = room?.seats[0];
      return host?.kind === 'person' && host.standIn;
    });
    expect(ben!.room!.host).toBe(0);
  });

  it('nobody else can start while the host is off sharing the link', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    await ana.ask('createRoom', { vsBots: false });
    const { code } = ana.room!;
    const ben = await Phone.join(server.port, 'Ben');
    await ben.ask('joinRoom', { code });
    await ana.ask('presence', { here: false });
    await new Promise((resolve) => setTimeout(resolve, 3 * FAST.handOver));
    expect(ben.room!.host).toBe(0);
    await expect(ben.ask('start', {})).rejects.toMatchObject({ code: 'notAllowed' });
    // Giving up the seat in the lobby is another matter.
    await ana.ask('leaveRoom', {});
    await ben.until((room) => room?.host === 0 && room.seats.length === 1);
    expect(ben.room!.seats[0]!.name).toBe('Ben');
  });

  it('with nobody there, nothing advances', async () => {
    const [ana] = await table(1, 3);
    await ana!.act({ type: 'bid', bid: 0 });
    ana!.drop();
    const room = server.hub.rooms.get(ana!.room!.code)!;
    await new Promise((resolve) => setTimeout(resolve, 60));
    const actions = () => store.game(room.record.gameId!)!.actions.length;
    const before = actions();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(actions()).toBe(before);
    const back = await Phone.open(server.port, ana!.token);
    await back.ask('joinRoom', { code: room.code });
    await back.until(myTurn);
  });

  it('someone taken off the table does not wander back in when their phone wakes up', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const ben = await Phone.join(server.port, 'Ben');
    await ana.ask('createRoom', { vsBots: false });
    await ben.ask('joinRoom', { code: ana.room!.code });
    await ana.ask('lobby', { change: { type: 'remove', seat: 1 } });
    await ben.until((room) => room === null);
    await ben.ask('presence', { here: false });
    await ben.ask('presence', { here: true });
    await ana.ask('ping', {});
    expect(ana.room!.seats).toHaveLength(1);
    expect(ben.room).toBeNull();
  });

  it('someone taken off the table while their phone is locked is told, and stays off', async () => {
    const ana = await Phone.join(server.port, 'Ana');
    const ben = await Phone.join(server.port, 'Ben');
    await ana.ask('createRoom', { vsBots: false });
    const { code } = ana.room!;
    await ben.ask('joinRoom', { code });
    await ben.ask('presence', { here: false });
    await ana.ask('lobby', { change: { type: 'remove', seat: 1 } });
    await ben.until((room) => room === null);
    ben.drop();
    // The locked phone, and later the unlocked one, ask for the old seat by themselves.
    for (const here of [false, true]) {
      const again = await Phone.open(server.port, ben.token);
      await expect(again.ask('joinRoom', { code, here, back: true })).rejects.toMatchObject({
        code: 'noSuchRoom',
      });
    }
    expect(ana.room!.seats).toHaveLength(1);
    // Typing the code is a fresh start, and the host can say no again.
    const wanted = await Phone.open(server.port, ben.token);
    await wanted.ask('joinRoom', { code });
    await ana.until((room) => room!.seats.length === 2);
  });

  it('a phone that reconnects while locked still counts as away', async () => {
    const [ana, ben] = (await table(2)) as [Phone, Phone];
    ben.drop();
    await ana.until((room) => room!.seats[1]!.canHandOver);
    const again = await Phone.open(server.port, ben.token);
    await again.ask('joinRoom', { code: ana.room!.code, here: false });
    await ana.ask('ping', {});
    expect(ana.room!.seats[1]).toMatchObject({ present: false, canHandOver: true });
    await ana.ask('handOver', { seat: 1 });
    await ana.until((room) => (room!.seats[1] as { standIn: boolean }).standIn);
    await again.ask('presence', { here: true });
    await ana.until((room) => room!.seats[1]!.present);
    expect(ana.room!.seats[1]).toMatchObject({ standIn: false });
    expect(again.room!.fresh).toBe(true);
    expect(ana.room!.fresh).toBe(false);
  });

  it('the podium waits for a locked phone, and goes when everyone has left', async () => {
    const [ana, ben] = (await table(2)) as [Phone, Phone];
    const { code } = ana.room!;
    await autoplay([ana, ben], isOver);
    await ben.ask('presence', { here: false });
    await ana.ask('leaveRoom', {});
    await ben.ask('presence', { here: true });
    await ben.until((room) => room?.view?.phase === 'gameOver');
    await ben.ask('leaveRoom', {});
    await expect(ben.ask('joinRoom', { code })).rejects.toMatchObject({ code: 'noSuchRoom' });
  }, 40_000);

  it('replacing the bid of a First Mate makes the round your own again', async () => {
    const [ana, ben] = (await table(2)) as [Phone, Phone];
    const { code } = ana.room!;
    const botBids = () => store.rooms().find((room) => room.code === code)!.seats[1]!;
    await ben.ask('presence', { here: false });
    await ana.until((room) => room!.seats[1]!.canHandOver);
    await ana.ask('handOver', { seat: 1 });
    await ana.until((room) => room!.view!.hasBid[1]!);
    expect(botBids()).toMatchObject({ botBids: [1] });
    await ben.ask('presence', { here: true });
    await ben.act({ type: 'bid', bid: 1 });
    expect(botBids()).toMatchObject({ botBids: [] });
  });

  it('ending early records nothing', async () => {
    const [ana, ben] = await table(2);
    await expect(ben!.ask('endGame', {})).rejects.toMatchObject({ code: 'notAllowed' });
    await ana!.ask('endGame', {});
    await ben!.until((room) => room === null);
    expect(ben!.messages.at(-1)).toEqual({ type: 'closed', reason: 'ended' });
    expect(store.finished()).toEqual([]);
    expect(store.rooms()).toEqual([]);
  });

  it('a game survives a server restart with the same hands, bids and tricks', async () => {
    const phones = await table(2, 1);
    const [ana] = phones;
    await autoplay(phones, () => (ana!.room?.view?.round ?? 0) >= 3 && myTurn(ana!.room));
    const { code } = ana!.room!;
    const saved = store.game(ana!.room!.gameId!)!;
    await shutDown();
    await launch();
    const back = await Phone.open(server.port, ana!.token);
    await back.ask('joinRoom', { code });
    const again = store.game(back.room!.gameId!)!;
    expect(again.actions.slice(0, saved.actions.length)).toEqual(saved.actions);
    expect(back.room!.view).toMatchObject({ round: 3, hand: ana!.room!.view!.hand });
    const ben = await Phone.open(server.port, phones[1]!.token);
    await ben.ask('joinRoom', { code });
    await autoplay([back, ben], isOver);
  }, 60_000);

  it('the leaderboard survives a restart', async () => {
    const phones = await table(2);
    await autoplay(phones, isOver);
    const before = await phones[0]!.ask('leaderboard', { humansOnly: true });
    expect(before.rows).toHaveLength(2);
    await shutDown();
    await launch();
    const later = await Phone.open(server.port);
    expect(await later.ask('leaderboard', { humansOnly: true })).toEqual(before);
  }, 60_000);

  it('a game untouched for 7 days is dropped and not recorded', async () => {
    await table(2);
    const DAY = 24 * 60 * 60 * 1000;
    server.hub.clearOldRooms(Date.now() + 6 * DAY);
    expect(server.hub.rooms.size).toBe(1);
    server.hub.clearOldRooms(Date.now() + 8 * DAY);
    expect(server.hub.rooms.size).toBe(0);
    expect(store.finished()).toEqual([]);
  });
});

describe('privacy on the wire', () => {
  it('no message ever holds another hand, the deck, the seed or an unrevealed bid', async () => {
    const phones = await table(3, 1);
    const { gameId } = phones[0]!.room!;
    await autoplay(phones, (phone) => (phone.room?.view?.round ?? 0) >= 7 || isOver(phone));
    const { seed } = store.game(gameId!)!;
    const allowed = new Set([
      ...['me', 'seats', 'phase', 'round', 'dealt', 'dealer', 'starter', 'leader', 'order', 'turn'],
      ...['hand', 'legal', 'blocked', 'bids', 'hasBid', 'took', 'totals', 'trick', 'led'],
      ...['winning', 'tricks', 'results'],
    ]);
    let checked = 0;
    phones.forEach((phone) => {
      // What each other phone held in each round, from its own first snapshot of it.
      for (const text of phone.heard) {
        expect(text).not.toContain(seed);
        const message = JSON.parse(text) as { type: string; room?: RoomSnapshot };
        const view = message.room?.view;
        if (!view) continue;
        checked++;
        expect(Object.keys(view).filter((key) => !allowed.has(key))).toEqual([]);
        if (view.phase === 'bidding')
          view.bids.forEach((bid, seat) => {
            if (seat !== view.me) expect(bid).toBeNull();
          });
        const visible = new Set([
          ...view.hand,
          ...view.trick.map((play) => play.card),
          ...view.tricks.flatMap((trick) => trick.plays.map((play) => play.card)),
        ]);
        for (const other of phones) {
          if (other === phone) continue;
          const theirs = other.messages.flatMap((m) =>
            m.type === 'room' &&
            m.room.view?.round === view.round &&
            m.room.seq === message.room!.seq
              ? [m.room.view.hand]
              : [],
          );
          for (const card of theirs.flat())
            expect(visible.has(card), `${info(card).kind} leaked`).toBe(false);
        }
      }
    });
    expect(checked).toBeGreaterThan(300);
  }, 60_000);
});
