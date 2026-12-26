import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { capturedPirates, cardName, info, type FinishedTrick, type Play } from '@pirate/engine';
import { trickHold, type RoomSnapshot } from '@pirate/server/protocol';
import { calm, useSize } from '../app/device';
import { Sheet } from '../app/ui';
import { whyWon } from '../app/words';
import { CardFace } from '../art/CardFace';
import { CardAntic, WinAntic } from './BigMoments';
import { fitTrick } from './layout';
import { seatName } from './names';
import { anticsIn } from './show';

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
  /** First the last card has its moment, then the winner. */
  const late = anticsIn(room);
  const captured = over ? capturedPirates(view.trick) : [];

  // Fly each new card in from its player, and a finished trick out to its winner.
  useLayoutEffect(() => {
    const area = ref.current;
    if (!area || calm()) return;
    /** The page may be enlarged; distances inside it are not. */
    const scale = area.getBoundingClientRect().width / area.offsetWidth || 1;
    const way = (from: number, to: number) => `${(to - from) / scale}px`;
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
          { transform: `translate(${way(b.x, a.x)}, ${way(b.y, a.y)}) scale(.7)` },
          { transform: 'none' },
        ],
        { duration: 450, easing: 'ease-out' },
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
          { transform: `translate(${way(a.x, b.x)}, ${way(a.y, b.y)}) scale(.35)`, opacity: 0.2 },
        ],
        {
          delay: late + trickHold(view.round, room.speed),
          duration: 300,
          easing: 'ease-in',
          fill: 'forwards',
        },
      );
    }
  }, [ref, room, view, over, size, late]);

  return (
    <div className="trick" ref={ref}>
      <ol style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {view.order.map((seat, i) => {
          const play = view.trick[i];
          const best = play !== undefined && view.winning === i;
          return (
            <li
              key={seat}
              className={`${best ? 'best' : ''} ${over && best ? 'won' : ''} ${view.turn === seat && !play ? 'now' : ''}`}
              style={
                {
                  '--late': `${late + 150}ms`,
                  // A card at the edge of the screen grows inwards.
                  '--inwards': `${columns > 1 ? ((i % columns) / (columns - 1)) * 100 : 50}%`,
                } as CSSProperties
              }
            >
              <div className="slot" style={{ width: cardWidth, height: (cardWidth * 90) / 64 }}>
                {play && (
                  // A new element for every card: the last one here may still be flying to its winner,
                  // and would take this one along.
                  <PlayedCard
                    key={play.card}
                    play={play}
                    landing
                    captured={captured.includes(play) ? late + 300 : null}
                    wins={over && best ? late + 150 : null}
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
  wins = null,
}: {
  play: Play;
  landing?: boolean;
  /** Stamped as captured after so many milliseconds. */ captured?: number | null;
  /** Celebrates after so many milliseconds. */
  wins?: number | null;
}) {
  const { kind } = info(play.card);
  /** The Tigress as an Escape: she turns into one, and stays it. */
  const fled = play.as === 'escape';
  return (
    <div
      className={`played ${landing ? `lands-${fled ? 'fled' : kind}` : ''}`}
      data-played={play.card}
      role="img"
      aria-label={cardName(play.card) + (play.as ? ` as ${play.as}` : '')}
    >
      <CardFace card={play.card} fled={fled} />
      {landing && fled && (
        <div className="was">
          <CardFace card={play.card} />
        </div>
      )}
      {landing && <CardAntic card={play.card} fled={fled} />}
      {wins !== null && <WinAntic card={play.card} fled={fled} delay={wins} />}
      {/* Whichever half the picture doesn't tell. */}
      {play.as && <span className="as">{fled ? 'Tigress' : 'Pirate'}</span>}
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
