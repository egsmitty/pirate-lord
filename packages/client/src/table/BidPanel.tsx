import { useState } from 'react';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { bidWorth } from '../app/words';
import { Button } from '../app/ui';

/** Choose a number, see what it is worth, lock it in. */
export function BidPanel({ room, onBid }: { room: RoomSnapshot; onBid: (bid: number) => void }) {
  const view = room.view!;
  const mine = view.bids[view.me] ?? null;
  const [choice, setChoice] = useState<number | null>(mine);
  const waiting = room.seats.filter((_, i) => !view.hasBid[i]).map((seat) => seat.name);
  const locked = mine !== null && (choice === null || choice === mine);
  return (
    <section className="bid" aria-label="Your bid">
      <h2>{locked ? `You bid ${mine}` : 'How many tricks will you take?'}</h2>
      <div className="numbers" role="radiogroup" aria-label="Tricks" data-count={view.dealt + 1}>
        {Array.from({ length: view.dealt + 1 }, (_, bid) => (
          <button
            key={bid}
            type="button"
            role="radio"
            aria-checked={(choice ?? mine) === bid}
            onClick={() => setChoice(bid)}
          >
            {bid}
          </button>
        ))}
      </div>
      <div className="bid-foot">
        <p>
          {choice === null && !locked
            ? 'Tap a number'
            : locked
              ? `Waiting for ${waiting.length > 2 ? `${waiting.length} more` : waiting.join(' and ')}. You can still change it.`
              : bidWorth(choice!, view.dealt)}
        </p>
        <Button kind="main" disabled={choice === null || locked} onClick={() => onBid(choice!)}>
          {locked ? 'Locked in' : 'Lock it in'}
        </Button>
      </div>
      {!locked && (
        <p className="bid-warning">Yours may be the last bid, and then it can’t be undone.</p>
      )}
    </section>
  );
}
