import { randomUUID } from 'node:crypto';

/** How long a request to be let in stands, answered or not. */
const PATIENCE = 10 * 60_000;

interface Waiting<Page> {
  id: string;
  ticket: string;
  profileId: string;
  page: Page;
  at: number;
  answer: boolean | null;
}

/**
 * Phones that want to sign in as somebody whose own phone is still in use. The phone keeps a secret
 * ticket, so it may drop its connection, as phones do, and ask again later.
 */
export class Doorman<Page> {
  private readonly waiting = new Map<string, Waiting<Page>>();

  /** What became of this ticket. An answer can be used once. */
  collect(ticket: string | undefined, profileId: string, page: Page): 'none' | 'wait' | boolean {
    const it = this.find(ticket, profileId);
    if (!it) return 'none';
    it.page = page;
    if (it.answer === null) return 'wait';
    this.waiting.delete(it.ticket);
    return it.answer;
  }

  knock(ticket: string, profileId: string, page: Page): void {
    const it = { id: randomUUID(), ticket, profileId, page, at: Date.now(), answer: null };
    // One at a time from each phone.
    for (const old of this.open()) if (old.page === page) this.waiting.delete(old.ticket);
    this.waiting.set(ticket, it);
  }

  open(): Waiting<Page>[] {
    this.tidy();
    return [...this.waiting.values()].filter((it) => it.answer === null);
  }

  answer(id: string, yes: boolean): void {
    for (const it of this.open()) if (it.id === id) it.answer = yes;
  }

  has(ticket: string | undefined, profileId: string): boolean {
    return this.find(ticket, profileId) !== undefined;
  }

  stop(ticket: string): void {
    this.waiting.delete(ticket);
  }

  private find(ticket: string | undefined, profileId: string): Waiting<Page> | undefined {
    this.tidy();
    const it = ticket === undefined ? undefined : this.waiting.get(ticket);
    return it?.profileId === profileId ? it : undefined;
  }

  private tidy(): void {
    for (const it of this.waiting.values())
      if (Date.now() - it.at > PATIENCE) this.waiting.delete(it.ticket);
  }
}
