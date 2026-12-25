import { useLayoutEffect, useRef } from 'react';
import { actsAs, cardName, info, type FinishedTrick, type Play } from '@pirate/engine';
import { extraHold, SHOW, type RoomSnapshot } from '@pirate/server/protocol';
import { calm, useSize } from '../app/device';
import { Sheet } from '../app/ui';
import { whyWon } from '../app/words';
import { CardFace } from '../art/CardFace';
import { CardEffect } from './BigMoments';
import { fitTrick } from './layout';
import { seatName } from './names';
import { showIn } from './show';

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
  const lordWins = over && view.trick.some((play) => actsAs(play) === 'lord');
  const stampAfter = (showIn(room) === 'lord' ? SHOW.lord : 0) + 300;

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
    const late = (showIn(room) === 'lord' ? SHOW.lord : 0) + extraHold(view.round);
    const to = spotOf(view.tricks.at(-1)!.winner, view.me);
    if (!to) return;
    for (const card of area.querySelectorAll<HTMLElement>('[data-played]')) {
      const [a, b] = [middle(card.getBoundingClientRect()), middle(to)];
      card.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.35)`, opacity: 0.2 },
        ],
        { delay: 1400 + late, duration: 300, easing: 'ease-in', fill: 'forwards' },
      );
    }
  }, [ref, room, view, over, size]);

  return (
    <div className="trick" ref={ref}>
      <ol style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {view.order.map((seat, i) => {
          const play = view.trick[i];
          const best = play !== undefined && view.winning === i;
          return (
            <li key={seat} className={`${best ? 'best' : ''} ${over && best ? 'won' : ''}`}>
              <div className="slot" style={{ width: cardWidth, height: (cardWidth * 90) / 64 }}>
                {play && (
                  <PlayedCard
                    play={play}
                    landing
                    captured={lordWins && actsAs(play) === 'pirate' ? stampAfter : null}
                  />
                )}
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
    </div>
  );
}

function PlayedCard({
  play,
  landing = false,
  captured = null,
}: {
  play: Play;
  landing?: boolean;
  /** Stamped as captured after so many milliseconds. */ captured?: number | null;
}) {
  const { kind } = info(play.card);
  return (
    <div
      className={`played ${landing ? `lands-${kind}` : ''}`}
      data-played={play.card}
      role="img"
      aria-label={cardName(play.card) + (play.as ? ` as ${play.as}` : '')}
    >
      <CardFace card={play.card} />
      {landing && <CardEffect kind={kind} />}
      {play.as && <span className="as">{play.as === 'pirate' ? 'Pirate' : 'Escape'}</span>}
      {captured !== null && (
        <span className="captured" style={{ animationDelay: `${captured}ms` }}>
          Captured!
        </span>
      )}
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
        <b>{seatName(room, trick.winner)}</b> took it: {whyWon(trick.plays)}
      </p>
    </Sheet>
  );
}
