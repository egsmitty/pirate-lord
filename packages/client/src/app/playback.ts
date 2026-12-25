import { SHOW, type RoomSnapshot } from '@pirate/server/protocol';
import { showIn } from '../table/show';

/** How long a snapshot stays on screen before the next may replace it. */
export function holdFor(room: RoomSnapshot): number {
  let hold = 0;
  for (const event of room.events) {
    if (event.type === 'trickWon') hold = Math.max(hold, 1700);
    else if (event.type === 'dealt') hold = Math.max(hold, 900);
    else if (event.type === 'played') hold = Math.max(hold, 260);
  }
  const show = showIn(room);
  // The Pirate Lord may also finish a trick, which then still needs its own time.
  return show ? SHOW[show] + (hold >= 1700 ? hold : 0) : hold;
}

/** The later snapshot, with the remark of the earlier one if it has none of its own. */
function keepRemark(earlier: RoomSnapshot, later: RoomSnapshot): RoomSnapshot {
  const said = earlier.events.filter((event) => event.type === 'says');
  if (!said.length || later.events.some((event) => event.type === 'says')) return later;
  return { ...later, events: [...later.events, ...said] };
}

/** Further behind than this, the phone stops telling the story and shows how things stand. */
const MOST_BEHIND = 2500;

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
    const waiting = this.queue.reduce((sum, it) => sum + holdFor(it), 0);
    if (document.hidden || waiting - holdFor(room) > MOST_BEHIND) this.jump();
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

  /** Skips to the newest snapshot. */
  jump(): void {
    const last = this.queue.length ? this.queue.reduce(keepRemark) : null;
    this.clear();
    if (last) this.show(last);
  }

  clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
  }
}
