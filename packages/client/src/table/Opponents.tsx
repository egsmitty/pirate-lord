import type { CSSProperties } from 'react';
import { CHARACTERS } from '@pirate/bots/characters';
import { GHOST, STRINGS } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { total } from '../app/words';
import { faceOf, Portrait } from '../art/Portrait';
import type { Speech } from './speech';

/**
 * Everyone in playing order, from my left round to me, and what they have to say. I am in it too, so
 * that the turn can be followed all the way round.
 */
export function Opponents({
  room,
  landscape,
  speech,
}: {
  room: RoomSnapshot;
  landscape: boolean;
  speech: Speech | null;
}) {
  const view = room.view!;
  const crew = Array.from({ length: view.seats - 1 }, (_, i) => (view.me + 1 + i) % view.seats);
  if (view.seats === 2) crew.push(GHOST);
  crew.push(view.me);
  const next = view.phase === 'playing' ? view.order[view.trick.length + 1] : undefined;
  /** `spot` says which way a bubble has room to grow. */
  const chip = (seat: number, spot: string) => (
    <Chip
      key={seat}
      room={room}
      seat={seat}
      next={seat === next}
      spot={spot}
      says={landscape && speech?.seat === seat ? speech.text : null}
    />
  );
  if (!landscape) {
    const count = crew.length;
    // It sits above everybody, over the title bar, and points down at the speaker.
    const place = speech ? crew.indexOf(speech.seat) : -1;
    return (
      <section
        className={`opponents ${count > 3 ? 'tiles' : ''} ${count > 7 ? 'full' : ''}`}
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        aria-label="Players"
      >
        {crew.map((seat) => chip(seat, ''))}
        {speech && place >= 0 && (
          <q
            className="speech"
            role="status"
            style={{ '--tail': `${((place + 0.5) / count) * 100}%` } as CSSProperties}
          >
            <b>{chipName(room, speech.seat)}:</b> {speech.text}
          </q>
        )}
      </section>
    );
  }
  // Clockwise: up the left rail, then down the right one.
  const half = Math.ceil(crew.length / 2);
  const rail = (seats: number[]) =>
    seats.map((seat, i) => chip(seat, i > 0 && i >= seats.length / 2 ? 'low' : ''));
  return (
    <>
      <section className="rail left" aria-label="Players on the left">
        {rail(crew.slice(0, half).reverse())}
      </section>
      <section className="rail right" aria-label="Players on the right">
        {rail(crew.slice(half))}
      </section>
    </>
  );
}

const chipName = (room: RoomSnapshot, seat: number): string => {
  const it = room.seats[seat];
  return it?.kind === 'bot' ? CHARACTERS[it.character].short : (it?.name ?? STRINGS.ghost);
};

function Chip({
  room,
  seat,
  next,
  spot,
  says,
}: {
  room: RoomSnapshot;
  seat: number;
  /** Plays right after whoever has the turn. */
  next: boolean;
  spot: string;
  says: string | null;
}) {
  const view = room.view!;
  const it = room.seats[seat];
  const turn = view.turn === seat;
  const took = view.took[seat] ?? 0;
  const mine = seat === view.me;
  const played = view.phase === 'playing' && view.trick.some((play) => play.seat === seat);
  const place = `${turn ? 'turn' : ''} ${played ? 'played-already' : ''}`;
  if (!it)
    return (
      <div className={`chip ghost ${place}`} data-seat={seat}>
        <Portrait face={{ kind: 'ghost' }} />
        <span className="chip-name">{STRINGS.ghost}</span>
        <span className="chip-facts">Took {took}</span>
        {next && <em className="next">Next</em>}
      </div>
    );
  const bid = view.bids[seat];
  const bidding = view.phase === 'bidding';
  const state = !it.present && it.kind === 'person' && !it.standIn ? 'away' : '';
  const name = mine ? 'You' : chipName(room, seat);
  return (
    <div className={`chip ${place} ${mine ? 'mine' : ''} ${state} ${spot}`} data-seat={seat}>
      <Portrait face={faceOf(it)} />
      {!bidding && bid !== null && bid !== undefined && (
        <b
          className={`coin ${took === bid ? 'made' : took > bid ? 'bust' : ''}`}
          aria-label={`Bid ${bid}`}
        >
          {bid}
        </b>
      )}
      <span className="chip-name">{name}</span>
      <span className="chip-facts">
        {bidding ? (
          <b className={view.hasBid[seat] ? 'in' : ''}>
            <span className="unseen">{view.hasBid[seat] ? 'Bid in' : 'Bidding'}</span>
            <svg viewBox="0 0 20 14" aria-hidden>
              <path d={view.hasBid[seat] ? 'M3 7 8 12 17 2' : 'M3 8h.1M10 8h.1M17 8h.1'} />
            </svg>
          </b>
        ) : (
          bid !== null &&
          bid !== undefined && (
            <b key="shown" className="shown" aria-label={`Won ${took}`}>
              <span className="word">won </span>
              <svg viewBox="0 0 12 16" aria-hidden>
                <path d="M1.5 1.5H10.5V14.5H1.5Z" />
              </svg>
              {took}
            </b>
          )
        )}
        <span aria-label={`${total(view.totals[seat]!)} points`}>{total(view.totals[seat]!)}</span>
      </span>
      {next && <em className="next">Next</em>}
      {bidding && view.order[0] === seat && <em className="goes-first">1st</em>}
      {state === 'away' && <em>Away</em>}
      {it.kind === 'person' && it.standIn && <em className="mate">Mate</em>}
      {says && (
        <q className="speech" role="status">
          {says}
        </q>
      )}
    </div>
  );
}
