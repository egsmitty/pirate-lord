import { CHARACTERS } from '@pirate/bots/characters';
import { GHOST, STRINGS } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { total } from '../app/words';
import { faceOf, Portrait } from '../art/Portrait';
import type { Speech } from './speech';

/** Everyone else, in playing order from my left, and what they have to say. */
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
  const others = Array.from({ length: view.seats - 1 }, (_, i) => (view.me + 1 + i) % view.seats);
  if (view.seats === 2) others.push(GHOST);
  /** `spot` says which way a bubble has room to grow. */
  const chip = (seat: number, spot: string) => (
    <Chip
      key={seat}
      room={room}
      seat={seat}
      spot={spot}
      says={speech?.seat === seat ? speech.text : null}
    />
  );
  if (!landscape) {
    const twoRows = others.length > 3;
    const perRow = twoRows ? Math.ceil(others.length / 2) : others.length;
    return (
      <section
        className={`opponents ${twoRows ? 'two-rows' : ''}`}
        style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}
        aria-label="Other players"
      >
        {others.map((seat, i) =>
          chip(
            seat,
            `${i % perRow >= perRow / 2 ? 'late' : ''} ${twoRows && i >= perRow ? 'low' : ''}`,
          ),
        )}
      </section>
    );
  }
  // Clockwise: up the left rail, then down the right one.
  const half = Math.ceil(others.length / 2);
  const rail = (seats: number[]) =>
    seats.map((seat, i) => chip(seat, i > 0 && i >= seats.length / 2 ? 'low' : ''));
  return (
    <>
      <section className="rail left" aria-label="Players on the left">
        {rail(others.slice(0, half).reverse())}
      </section>
      <section className="rail right" aria-label="Players on the right">
        {rail(others.slice(half))}
      </section>
    </>
  );
}

function Chip({
  room,
  seat,
  spot,
  says,
}: {
  room: RoomSnapshot;
  seat: number;
  spot: string;
  says: string | null;
}) {
  const view = room.view!;
  const it = room.seats[seat];
  const turn = view.turn === seat;
  const took = view.took[seat] ?? 0;
  if (!it)
    return (
      <div className={`chip ghost ${turn ? 'turn' : ''}`} data-seat={seat}>
        <Portrait face={{ kind: 'ghost' }} />
        <span className="chip-name">{STRINGS.ghost}</span>
        <span className="chip-facts">Took {took}</span>
      </div>
    );
  const bid = view.bids[seat];
  const bidding = view.phase === 'bidding';
  const state = !it.present && it.kind === 'person' && !it.standIn ? 'away' : '';
  const name = it.kind === 'bot' ? CHARACTERS[it.character].short : it.name;
  return (
    <div className={`chip ${turn ? 'turn' : ''} ${state} ${spot}`} data-seat={seat}>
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
            <b key="shown" className="shown" aria-label={`Took ${took}, bid ${bid}`}>
              {took}/{bid}
            </b>
          )
        )}
        <span aria-label={`${total(view.totals[seat]!)} points`}>{total(view.totals[seat]!)}</span>
      </span>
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
