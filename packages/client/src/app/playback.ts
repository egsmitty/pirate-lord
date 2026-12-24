import type { RoomSnapshot } from '@pirate/server/protocol';

/** How long a snapshot stays on screen before the next may replace it. */
export function holdFor(room: RoomSnapshot): number {
  let hold = 0;
  for (const event of room.events) {
    if (event.type === 'trickWon') hold = Math.max(hold, 1700);
    else if (event.type === 'revealed') hold = Math.max(hold, 1000);
    else if (event.type === 'dealt') hold = Math.max(hold, 900);
    else if (event.type === 'played') hold = Math.max(hold, 260);
  }
  return hold;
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
    // A snapshot without events is an answer to "where are we?", not part of a story.
    if (document.hidden || waiting - holdFor(room) > MOST_BEHIND) this.jump();
    else if (!this.timer) this.next();
  }

  private next = (): void => {
    this.timer = null;
    const room = this.queue.shift();
    if (!room) return;
    this.show(room);
    const hold = holdFor(room);
    if (hold) this.timer = setTimeout(this.next, hold);
    else this.next();
  };

  /** Skips to the newest snapshot. */
  jump(): void {
    const last = this.queue.at(-1);
    this.clear();
    if (last) this.show(last);
  }

  clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
  }
}
