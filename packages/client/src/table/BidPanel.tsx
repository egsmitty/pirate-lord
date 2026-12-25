import { useState } from 'react';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { bidWorth } from '../app/words';
import { Button } from '../app/ui';
import { seatName } from './names';

const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** Choose a number, see what it is worth, lock it in. */
export function BidPanel({ room, onBid }: { room: RoomSnapshot; onBid: (bid: number) => void }) {
  const view = room.view!;
  const mine = view.bids[view.me] ?? null;
  const [choice, setChoice] = useState<number | null>(mine);
  const waiting = room.seats.filter((_, i) => !view.hasBid[i]).map((seat) => seat.name);
  const locked = mine !== null && (choice === null || choice === mine);
  const leader = seatName(room, view.order[0]!);
  const place = view.order.indexOf(view.me) + 1;
  return (
    <section className="bid" aria-label="Your bid">
      <h2>{locked ? `You bid ${mine}` : 'How many tricks will you take?'}</h2>
      {/* Who goes first matters for the bid, so it can't wait for the reveal. */}
      <p className="leads">
        <svg viewBox="-50 -50 100 100" aria-hidden>
          <circle r="44" />
          <path d="M0-34 11 0 0 34-11 0Z" />
        </svg>
        <span>
          <b>{place === 1 ? 'You go first' : `${leader} goes first`}</b>
          {place > 1 && `, you play ${place === view.order.length ? 'last' : NTH[place]}`}
        </span>
      </p>
      {view.round <= 2 && (
        <p className="lesson">A trick = one card from everyone; best card wins.</p>
      )}
      <div className="numbers" role="radiogroup" aria-label="Tricks" data-wide={view.dealt > 5}>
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
            ? 'Guess exactly how many tricks you’ll win'
            : locked
              ? `Waiting for ${waiting.length > 2 ? `${waiting.length} more` : waiting.join(' and ')}. You can still change it.`
              : bidWorth(choice!, view.dealt)}
        </p>
        <Button kind="main" disabled={choice === null || locked} onClick={() => onBid(choice!)}>
          {locked ? 'Locked in' : 'Lock it in'}
        </Button>
      </div>
      {!locked && <p className="bid-warning">You can change it until everyone has bid.</p>}
    </section>
  );
}
