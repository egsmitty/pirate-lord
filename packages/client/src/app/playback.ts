import { SPEEDS, SWEEP, trickHold, type RoomSnapshot } from '@pirate/server/protocol';
import { anticsIn, isLord } from '../table/show';

/** How long a card or a finished trick stays on screen, not counting what the card itself does. */
function paceOf(room: RoomSnapshot): number {
  let pace = 0;
  for (const event of room.events) {
    if (event.type === 'trickWon')
      pace = Math.max(pace, trickHold(room.view?.round ?? 99, room.speed) + SWEEP);
    else if (event.type === 'dealt') pace = Math.max(pace, 1400);
    else if (event.type === 'played') pace = Math.max(pace, 350 * SPEEDS[room.speed]);
  }
  return pace;
}

/** How long a snapshot stays on screen before the next may replace it. */
export function holdFor(room: RoomSnapshot): number {
  const antics = anticsIn(room);
  // A special card may also finish a trick, which then still needs its own time.
  const over = room.events.some((event) => event.type === 'trickWon');
  return antics && !over ? antics : antics + paceOf(room);
}

/** The later snapshot, with the remark of the earlier one if it has none of its own. */
function keepRemark(earlier: RoomSnapshot, later: RoomSnapshot): RoomSnapshot {
  const said = earlier.events.filter((event) => event.type === 'says');
  if (!said.length || later.events.some((event) => event.type === 'says')) return later;
  return { ...later, events: [...later.events, ...said] };
}

/** Further behind than this, the phone stops telling the story and shows how things stand. */
const MOST_BEHIND = 2600;

/**
 * Shows snapshots one after the other so that every card is seen, but never lags: too far
 * behind, just woken up, or tapped by an impatient player, and it jumps ahead. This is only
 * presentation; the newest snapshot is always the truth.
 */
export class Playback {
  private queue: RoomSnapshot[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly show: (room: RoomSnapshot) => void) {}

  add(room: RoomSnapshot): void {
    this.queue.push(room);
    // A show in the queue is something to look forward to, not a delay.
    const waiting = this.queue.reduce((sum, it) => sum + paceOf(it), 0);
    if (document.hidden) this.jumpToEnd();
    else if (waiting - paceOf(room) > MOST_BEHIND * SPEEDS[room.speed]) this.jump();
    else if (!this.timer) this.next();
  }

  private next = (): void => {
    this.timer = null;
    const room = this.queue.shift();
    if (!room) return;
    const hold = holdFor(room);
    // Replaced before anyone could see it: skip it, but don't lose what a pirate said.
    if (!hold && this.queue[0]) {
      this.queue[0] = keepRemark(room, this.queue[0]);
      return this.next();
    }
    this.show(room);
    if (hold) this.timer = setTimeout(this.next, hold);
    else this.next();
  };

  /** Skips ahead to the newest snapshot, or to a big moment nobody should miss. */
  jump(): void {
    const show = this.queue.findIndex(isLord);
    if (show < 0) return this.jumpToEnd();
    const rest = this.queue.slice(show);
    this.clear();
    this.queue = rest;
    this.next();
  }

  /** Straight to how things stand. */
  jumpToEnd(): void {
    const last = this.queue.length ? this.queue.reduce(keepRemark) : null;
    this.clear();
    if (last) this.show(last);
  }

  /** Is this snapshot already here, waiting its turn? */
  has(seq: number): boolean {
    return this.queue.some((room) => room.seq === seq);
  }

  clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
  }
}
