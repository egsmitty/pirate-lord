import { useEffect, useRef, useState } from 'react';
import { ROUNDS } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { bonusNames, highlights, ranks, signed, total, verdict } from '../app/words';
import { Button, Sheet } from '../app/ui';
import { faceOf, Portrait } from '../art/Portrait';
import { Cheer, Confetti } from './BigMoments';
import type { Speech } from './speech';

/** Everything about scores: the card after a round, the whole sheet, and the podium. */

/** The whole game. Names stay in view while the rounds scroll sideways. */
export function ScoreSheet({ room, onClose }: { room: RoomSnapshot; onClose: () => void }) {
  const results = room.view?.results ?? [];
  return (
    <Sheet title="Scores" onClose={onClose} className="scores">
      <div className="score-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Round</th>
              {Array.from({ length: ROUNDS }, (_, i) => (
                <th key={i} scope="col">
                  {i + 1}
                </th>
              ))}
              <th scope="col" className="sum">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {room.seats.map((seat, i) => (
              <tr key={i} className={i === room.me ? 'mine' : ''}>
                <th scope="row">{seat.name}</th>
                {Array.from({ length: ROUNDS }, (_, r) => {
                  const result = results[r]?.seats[i];
                  if (!result) return <td key={r} />;
                  return (
                    <td key={r} className={result.bid === result.took ? 'made' : 'missed'}>
                      {signed(result.points)}
                      <small>
                        {result.took}/{result.bid}
                      </small>
                    </td>
                  );
                })}
                <td className="sum">{total(room.view?.totals[i] ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">Small numbers: tricks taken / bid.</p>
    </Sheet>
  );
}

/** What a pirate has to say about the result. */
function Remark({ room, speech }: { room: RoomSnapshot; speech: Speech | null }) {
  const seat = speech && room.seats[speech.seat];
  if (!seat) return null;
  return (
    <p className="remark" role="status">
      <Portrait face={faceOf(seat)} />
      <q>{speech.text}</q>
    </p>
  );
}

export function RoundCard({
  room,
  speech,
  onNext,
  onSheet,
  onRules,
}: {
  room: RoomSnapshot;
  speech: Speech | null;
  onNext: () => void;
  onSheet: () => void;
  onRules: () => void;
}) {
  const view = room.view!;
  const result = view.results.at(-1)!;
  const after = result.seats.map((seat) => seat.total);
  const before = result.seats.map((seat) => seat.total - seat.points);
  const [places, earlier] = [ranks(after), ranks(before)];
  const order = room.seats.map((_, i) => i).sort((a, b) => after[b]! - after[a]!);
  const waiting = room.seats.filter((seat, i) => seat.present && !room.ready[i]);
  const tapped = room.ready[room.me];
  const mine = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    // On a small screen my own line may be further down.
    const row = mine.current;
    const body = row?.closest('.sheet-body');
    if (row && body) body.scrollTop = row.offsetTop - (body.clientHeight - row.offsetHeight) / 2;
  }, []);
  const own = result.seats[room.me]!;
  const best = Math.max(...result.seats.map((seat) => seat.points));
  const stars = room.seats.filter((_, i) => result.seats[i]!.points === best);
  return (
    <>
      <Sheet
        title={`Round ${result.round}: ${verdict(own)}`}
        className={`round-card ${own.bid === own.took ? 'exact' : ''}`}
        footer={
          <>
            <Button onClick={onRules}>Rules</Button>
            <Button onClick={onSheet}>Scores</Button>
            <Button kind="main" disabled={tapped ?? false} onClick={onNext}>
              {tapped ? (
                <span className="wait-for">
                  Waiting for {waiting.length === 1 ? waiting[0]!.name : `${waiting.length} others`}
                </span>
              ) : result.round === ROUNDS ? (
                'See who won'
              ) : (
                'Next round'
              )}
              <Countdown ms={room.nextInMs} />
            </Button>
          </>
        }
      >
        {best > 0 && (
          <p className="best-round">
            Best this round: <b>{stars.map((seat) => seat.name).join(', ')}</b> {signed(best)}
          </p>
        )}
        <Remark room={room} speech={speech} />
        <table>
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">Bid</th>
              <th scope="col">Tricks</th>
              <th scope="col">Round</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          {order.map((i) => {
            const seat = room.seats[i]!;
            const it = result.seats[i]!;
            const exact = it.bid === it.took;
            const moved = result.round === 1 ? 0 : earlier[i]! - places[i]!;
            const lost = !exact && bonusNames(it.bonus).length > 0;
            return (
              <tbody
                key={i}
                ref={i === room.me ? mine : undefined}
                className={i === room.me ? 'mine' : ''}
              >
                <tr>
                  <th scope="row">
                    <span className="place">{places[i]}</span>
                    <Portrait face={faceOf(seat)} />
                    <span className="name">{seat.name}</span>
                    {moved !== 0 && (
                      <span className={moved > 0 ? 'up' : 'down'}>
                        <svg viewBox="0 0 10 10" aria-hidden>
                          <path d={moved > 0 ? 'M5 1 9 8H1Z' : 'M5 9 1 2H9Z'} />
                        </svg>
                        {Math.abs(moved)}
                        <span className="unseen">{moved > 0 ? ' up' : ' down'}</span>
                      </span>
                    )}
                  </th>
                  <td>{it.bid}</td>
                  <td>{it.took}</td>
                  <td className={it.points < 0 ? 'minus' : 'plus'}>{signed(it.points)}</td>
                  <td className="sum">{total(it.total)}</td>
                </tr>
                <tr className="why">
                  <td colSpan={5}>
                    {exact ? 'Exact bid' : 'Missed bid'} {signed(it.bidPoints)}
                    {exact && bonusNames(it.bonus).map((name) => ` · ${name}`)}
                    {lost && ' · bonus lost'}
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </Sheet>
      {own.bid === own.took && <Cheer />}
    </>
  );
}

function Countdown({ ms }: { ms: number | null }) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms === null) return;
    const end = Date.now() + ms;
    const timer = setInterval(() => setLeft(Math.max(0, end - Date.now())), 500);
    return () => clearInterval(timer);
  }, [ms]);
  return left === null ? null : <small className="countdown">{Math.ceil(left / 1000)} s</small>;
}

export function Podium({
  room,
  speech,
  onAgain,
  onHome,
  onSheet,
}: {
  room: RoomSnapshot;
  speech: Speech | null;
  onAgain: () => void;
  onHome: () => void;
  onSheet: () => void;
}) {
  const view = room.view!;
  const places = ranks(view.totals);
  const order = room.seats.map((_, i) => i).sort((a, b) => view.totals[b]! - view.totals[a]!);
  const winners = order.filter((i) => places[i] === 1);
  const names = winners.map((i) => (i === room.me ? 'You' : room.seats[i]!.name));
  const title =
    winners.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)} share the win!`
      : names[0] === 'You'
        ? 'You win!'
        : `${names[0]} wins!`;
  const top = order.slice(0, 3);
  return (
    <main className="screen podium">
      <Confetti />
      <h1>{title}</h1>
      <ol className="steps3">
        {top.map((i, step) => (
          <li key={i} className={`step${step + 1}`}>
            <Portrait face={faceOf(room.seats[i]!)} />
            <strong>{room.seats[i]!.name}</strong>
            <span>
              <b>{places[i]}</b>
              {total(view.totals[i]!)}
            </span>
          </li>
        ))}
      </ol>
      <section className="panel">
        <Remark room={room} speech={speech} />
        {order.length > 3 && (
          <ol className="others">
            {order.slice(3).map((i) => (
              <li key={i}>
                <b>{places[i]}</b>
                <Portrait face={faceOf(room.seats[i]!)} />
                <span>{room.seats[i]!.name}</span>
                <em>{total(view.totals[i]!)}</em>
              </li>
            ))}
          </ol>
        )}
        <ul className="highlights">
          {highlights(view.results).map(({ title: what, seat, text }) => (
            <li key={what}>
              <strong>{what}</strong>
              {room.seats[seat]!.name} {text}
            </li>
          ))}
        </ul>
        <div className="podium-actions">
          <Button onClick={onSheet}>All 10 rounds</Button>
          <Button onClick={onHome}>Home</Button>
          {room.host === room.me ? (
            <Button kind="main" onClick={onAgain}>
              Play again
            </Button>
          ) : (
            <p className="hint">
              {room.seats[room.host]?.name}{' '}
              {room.seats[room.host]?.present ? 'can start another game.' : 'is away right now.'}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
