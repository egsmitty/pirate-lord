import { useLayoutEffect, useRef } from 'react';
import { cardName, GHOST, STRINGS, type FinishedTrick, type Play } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { calm, useSize } from '../app/device';
import { Sheet } from '../app/ui';
import { CardFace } from '../art/CardFace';
import { fitTrick } from './layout';

export const seatName = (room: RoomSnapshot, seat: number): string =>
  seat === room.me
    ? 'You'
    : room.view?.seats === 2 && seat === GHOST
      ? STRINGS.ghost
      : (room.seats[seat]?.name ?? '');

/** Where a player sits on this screen, to fly cards from and to. */
const spotOf = (seat: number, me: number): DOMRect | undefined =>
  document.querySelector(seat === me ? '.hand' : `[data-seat="${seat}"]`)?.getBoundingClientRect();

const middle = (box: DOMRect) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/** The trick in the middle: a place for everyone in playing order, cards landing as they come. */
export function Trick({ room }: { room: RoomSnapshot }) {
  const view = room.view!;
  const [ref, size] = useSize<HTMLDivElement>();
  const { columns, cardWidth } = fitTrick(view.order.length, size);
  const over = view.phase === 'trickEnd';
  const shown = useRef(new Set<string>());

  // Fly each new card in from its player, and a finished trick out to its winner.
  useLayoutEffect(() => {
    const area = ref.current;
    if (!area || calm()) return;
    const key = (play: Play) => `${view.round}-${view.tricks.length - (over ? 1 : 0)}-${play.card}`;
    for (const play of view.trick) {
      if (shown.current.has(key(play))) continue;
      shown.current.add(key(play));
      const card = area.querySelector<HTMLElement>(`[data-played="${play.card}"]`);
      const from = spotOf(play.seat, view.me);
      if (!card || !from) continue;
      const [a, b] = [middle(from), middle(card.getBoundingClientRect())];
      card.animate(
        [
          { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(.7)` },
          { transform: 'none' },
        ],
        { duration: 250, easing: 'ease-out' },
      );
    }
    if (!over) return;
    const to = spotOf(view.tricks.at(-1)!.winner, view.me);
    if (!to) return;
    for (const card of area.querySelectorAll<HTMLElement>('[data-played]')) {
      const [a, b] = [middle(card.getBoundingClientRect()), middle(to)];
      card.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.35)`, opacity: 0.2 },
        ],
        { delay: 1400, duration: 300, easing: 'ease-in', fill: 'forwards' },
      );
    }
  }, [ref, view, over, size]);

  const winner = over ? seatName(room, view.tricks.at(-1)!.winner) : null;
  return (
    <div className="trick" ref={ref}>
      <ol style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {view.order.map((seat, i) => {
          const play = view.trick[i];
          const best = play !== undefined && view.winning === i;
          return (
            <li key={seat} className={`${best ? 'best' : ''} ${over && best ? 'won' : ''}`}>
              <div className="slot" style={{ width: cardWidth, height: (cardWidth * 90) / 64 }}>
                {play && <PlayedCard play={play} />}
                {best && (
                  <span className="crown">
                    <svg viewBox="0 0 24 16" aria-hidden>
                      <path d="M3 14 1 3 8 8 12 1 16 8 23 3 21 14Z" />
                    </svg>
                    <span className="unseen">Winning</span>
                  </span>
                )}
              </div>
              <span className="label" style={{ maxWidth: cardWidth + 6 }}>
                {seatName(room, seat)}
              </span>
            </li>
          );
        })}
      </ol>
      {winner && (
        <p className="won-by" role="status">
          {winner === 'You' ? 'You take the trick' : `${winner} takes the trick`}
        </p>
      )}
    </div>
  );
}

function PlayedCard({ play }: { play: Play }) {
  const lord = play.card === 67;
  return (
    <div
      className={`played ${lord ? 'lord' : ''}`}
      data-played={play.card}
      role="img"
      aria-label={cardName(play.card) + (play.as ? ` as ${play.as}` : '')}
    >
      {lord && (
        <svg className="burst" viewBox="-50 -50 100 100" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M-3 0 0-49 3 0Z" transform={`rotate(${i * 30})`} />
          ))}
        </svg>
      )}
      <CardFace card={play.card} />
      {play.as && <span className="as">{play.as === 'pirate' ? 'Pirate' : 'Escape'}</span>}
    </div>
  );
}

/** Who played what in the trick before. */
export function LastTrick({
  room,
  trick,
  onClose,
}: {
  room: RoomSnapshot;
  trick: FinishedTrick;
  onClose: () => void;
}) {
  return (
    <Sheet title="Last trick" onClose={onClose} className="last-trick">
      <ol>
        {trick.plays.map((play) => (
          <li key={play.card} className={play.seat === trick.winner ? 'best' : ''}>
            <PlayedCard play={play} />
            <span>{seatName(room, play.seat)}</span>
          </li>
        ))}
      </ol>
      <p>
        <b>{seatName(room, trick.winner)}</b> took it.
      </p>
    </Sheet>
  );
}
