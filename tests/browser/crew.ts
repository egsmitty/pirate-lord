import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

export { expect };

/** Quick bots and short pauses; everything else is the real thing. */
const TIMINGS = {
  deal: 30,
  reveal: 60_000,
  lord: 30,
  flourish: 30,
  botMin: 10,
  botMax: 20,
  hold: 150,
  sweep: 30,
  nextRound: 30_000,
  handOver: 1500,
};

/** The built server in its own process with its own database, so that it can really be killed. */
export class Server {
  private readonly dir = mkdtempSync(join(tmpdir(), 'pirate-lord-'));
  private process: ChildProcess | null = null;
  constructor(
    readonly port: number,
    readonly host = 'localhost',
  ) {}

  get url(): string {
    return `http://${this.host}:${this.port}`;
  }

  async start(env: NodeJS.ProcessEnv = {}): Promise<void> {
    const child = spawn(process.execPath, ['packages/server/dist/main.js'], {
      env: {
        ...process.env,
        PORT: String(this.port),
        DATA_DIR: this.dir,
        TIMINGS: JSON.stringify(TIMINGS),
        ...env,
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    this.process = child;
    await new Promise<void>((resolve, reject) => {
      child.stdout!.on('data', (text) => /localhost|listening/.test(String(text)) && resolve());
      child.once('exit', () => reject(new Error('The server did not start')));
    });
  }

  /** No goodbye, like a power cut. */
  async kill(): Promise<void> {
    const { process: child } = this;
    this.process = null;
    if (!child || child.exitCode !== null) return;
    const gone = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGKILL');
    await gone;
  }

  async stop(): Promise<void> {
    await this.kill();
    rmSync(this.dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

export type Reading = Awaited<ReturnType<Phone['read']>>;

/** One person with one phone, who does everything through the screen. */
export class Phone {
  /** Sockets of this phone, so that a test can cut the line. */
  private line: { close(): Promise<void> }[] = [];
  cut = false;

  private constructor(
    readonly name: string,
    readonly context: BrowserContext,
    readonly page: Page,
    readonly server: Server,
    private readonly errors: string[],
  ) {}

  static async open(browser: Browser, server: Server, name: string, path = '/'): Promise<Phone> {
    const context = await browser.newContext();
    context.setDefaultTimeout(5000);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${name}: ${error.message}`));
    const phone = new Phone(name, context, page, server, errors);
    await page.routeWebSocket(/\/ws$/, async (socket) => {
      if (phone.cut) return socket.close();
      socket.connectToServer();
      phone.line.push(socket);
    });
    await page.goto(server.url + path);
    return phone;
  }

  /** The signal drops, and stays away until `cut` is false again. */
  async loseSignal(): Promise<void> {
    this.cut = true;
    await Promise.all(this.line.splice(0).map((socket) => socket.close().catch(() => {})));
  }

  button(name: string | RegExp) {
    return this.page.getByRole('button', { name });
  }

  async unlock(passphrase: string): Promise<void> {
    await this.page.getByLabel('Family passphrase').fill(passphrase);
    await this.button('Go on').tap();
  }

  async signUp(): Promise<this> {
    const { page } = this;
    await expect(page.locator('.signin')).toBeVisible();
    // Right after the passphrase, the next screen may still be on its way.
    await expect(
      this.button('I’m new here').or(page.getByLabel('Your name')).first(),
    ).toBeVisible();
    if (await this.button('I’m new here').isVisible()) await this.button('I’m new here').tap();
    await page.getByLabel('Your name').fill(this.name);
    await this.button('Climb aboard').tap();
    await expect(page.locator('.signin')).toBeHidden();
    return this;
  }

  async signIn(): Promise<this> {
    await this.page.locator('.names').getByText(this.name, { exact: true }).tap();
    await expect(this.page.locator('.home')).toBeVisible();
    return this;
  }

  /** Turns the coins over at once, and says these bids have been seen. */
  async startRound(): Promise<void> {
    await this.page.locator('.reveal .yoho').waitFor({ state: 'attached' });
    if (!(await this.button('Start round').isVisible()))
      await this.page.locator('.reveal').tap({ position: { x: 5, y: 5 } });
    // It comes by itself too, once the compass is still.
    await expect(this.button('Start round')).toBeVisible();
    await this.button('Start round').tap();
  }

  async create(): Promise<string> {
    await this.button('Create game').tap();
    return (await this.page.locator('.ship-code strong').textContent())!;
  }

  async join(code: string): Promise<void> {
    await this.button('Join game').tap();
    await this.page.locator('.code-input').fill(code.toLowerCase());
    await this.button(/^Join$/).tap();
    await expect(this.page.locator('.lobby')).toBeVisible();
  }

  async addBot(): Promise<void> {
    const seats = this.page.locator('.ship li');
    const before = await seats.count();
    await this.button('Add a bot').tap();
    await this.button('Welcome aboard').tap();
    await expect(seats).toHaveCount(before + 1);
  }

  async bid(tricks: number): Promise<void> {
    await this.page.locator('.numbers').getByText(String(tricks), { exact: true }).tap();
    await this.button('Lock it in').tap();
  }

  /** What the screen says about the game, read in one go so that it belongs together. */
  async read() {
    const now = await this.look();
    if (now.lost) this.errors.push(`${this.name}: a card on the table can't be seen: ${now.lost}`);
    return now;
  }

  private look() {
    return this.page.evaluate(() => {
      const text = (query: string) => document.querySelector(query)?.textContent ?? '';
      return {
        phase: /phase-(\w+)/.exec(document.querySelector('.table')?.className ?? '')?.[1] ?? '',
        round: Number(/Round (\d+)/.exec(text('.table-bar strong'))?.[1] ?? 0),
        cards: [...document.querySelectorAll('[data-card]')].map((it) =>
          Number((it as HTMLElement).dataset.card),
        ),
        // A card flying to its winner fades, but only once the trick is over.
        lost: document.querySelector('.phase-playing')
          ? [...document.querySelectorAll<HTMLElement>('[data-played]')]
              .filter((it) => Number(getComputedStyle(it).opacity) < 0.9)
              .map((it) => it.dataset.played)
              .join()
          : '',
        show: document.querySelector('.show') !== null,
        canStart: document.querySelector('.begin .main:not(:disabled)') !== null,
        // Nothing can be played while a big moment covers the hand.
        playable: document.querySelector('.show, .shield')
          ? []
          : [...document.querySelectorAll('.hand.active .hand-card:not(.dim)')].map((it) =>
              Number((it as HTMLElement).dataset.card),
            ),
        canBid: document.querySelector('.bid h2')?.textContent?.startsWith('How many') ?? false,
        canGoOn: document.querySelector('.round-card footer .main:not(:disabled)') !== null,
        over: document.querySelector('.podium') !== null,
      };
    });
  }

  async tapCard(card: number): Promise<void> {
    // Cards in the back row are half covered: tap where a finger would, near the top.
    await this.page
      .locator(`[data-card="${card}"]`)
      .tap({ position: { x: 20, y: 12 }, timeout: 3000 });
  }

  async play(card: number): Promise<void> {
    const it = this.page.locator(`[data-card="${card}"]`);
    if ((await it.getAttribute('aria-pressed')) !== 'true') await this.tapCard(card);
    if (card === 66) await this.button('As Pirate').tap({ timeout: 3000 });
    else await this.tapCard(card);
  }

  /** Does whatever the screen asked for in this reading, if anything. */
  private async step(now: Reading): Promise<'over' | 'acted' | 'waited'> {
    if (now.over) return 'over';
    try {
      if (now.canStart) await this.button('Start round').tap({ timeout: 1000 });
      else if (now.show) await this.page.locator('.show').tap({ timeout: 1000 });
      else if (now.canBid) {
        await this.page.locator('.numbers button').nth(1).tap({ timeout: 1000 });
        await this.button('Lock it in').tap({ timeout: 1000 });
      } else if (now.canGoOn)
        await this.page.locator('.round-card footer .main').tap({ timeout: 3000 });
      else if (now.playable.length) await this.play(now.playable.at(-1)!);
      else if (now.phase === 'trickEnd') await this.page.locator('.trick').tap({ timeout: 1000 });
      else {
        await this.page.waitForTimeout(40);
        return 'waited';
      }
      return 'acted';
    } catch (error) {
      // The table moved on between looking and tapping. That's what a person would see too.
      if (/Timeout|detached|intercepts/i.test(String(error))) return 'waited';
      throw error;
    }
  }

  /**
   * Plays until `done`, and fails if the table stands still. It decides and acts on one and the same
   * reading: with two, the next round could start in between and get a bid nobody asked for.
   */
  async playUntil(done: (now: Reading) => boolean | Promise<boolean>): Promise<void> {
    let last = Date.now();
    for (;;) {
      const now = await this.read();
      if (await done(now)) return;
      const did = await this.step(now);
      if (did === 'over') return;
      if (did === 'acted') last = Date.now();
      if (Date.now() - last > 30_000)
        throw new Error(`${this.name} has had nothing to do for 30 s`);
    }
  }

  check(): void {
    expect(this.errors).toEqual([]);
  }
}

interface Crew {
  server: Server;
  phone: (name: string, path?: string) => Promise<Phone>;
}

export const test = base.extend<Crew>({
  // Playwright insists on a pattern here, even without anything to take from it.
  // eslint-disable-next-line no-empty-pattern
  server: async ({}, use, info) => {
    const server = new Server(3100 + info.parallelIndex);
    await server.start();
    await use(server);
    await server.stop();
  },
  phone: async ({ browser, server }, use) => {
    const phones: Phone[] = [];
    await use(async (name, path) => {
      const phone = await Phone.open(browser, server, name, path);
      phones.push(phone);
      return phone;
    });
    for (const phone of phones) {
      phone.check();
      await phone.context.close();
    }
  },
});

/** Everyone signed up at one table, with `bots` bots, and the game started. */
export async function setSail(
  phone: Crew['phone'],
  names: string[],
  bots = 0,
): Promise<{ crew: Phone[]; code: string }> {
  const host = await (await phone(names[0]!)).signUp();
  const code = await host.create();
  const crew = [host];
  for (const name of names.slice(1)) {
    const guest = await (await phone(name)).signUp();
    await guest.join(code);
    crew.push(guest);
  }
  for (let i = 0; i < bots; i++) await host.addBot();
  // At a pace for people, ten rounds outlast the patience of a test.
  await host.page.getByRole('radio', { name: 'Quick' }).tap();
  await host.button('Set sail!').tap();
  for (const it of crew) await expect(it.page.locator('.table')).toBeVisible();
  return { crew, code };
}
