import { useEffect, useRef, useState } from 'react';
import { cardName, info, type Card, type Declared } from '@pirate/engine';
import type { Size } from '../app/device';
import { CardFace } from '../art/CardFace';
import { layHand, LIFT } from './layout';

const SWIPE = 34;

/**
 * My cards. One tap lifts a card, a second tap or a swipe up plays it, so one accidental tap
 * never does. A card can be lifted while waiting. A blocked card says why.
 */
export function Hand({
  cards,
  blocked,
  active,
  screen,
  landscape,
  dealKey,
  lifted,
  locked,
  onLift,
  onPlay,
  onBlocked,
}: {
  cards: readonly Card[];
  blocked: readonly Card[];
  /** It's my turn. */
  active: boolean;
  /** Between tricks and rounds nothing can be picked, so no tap can land in the wrong moment. */
  locked: boolean;
  screen: Size;
  landscape: boolean;
  /** Changes with every deal, to play the dealing animation once. */
  dealKey: string;
  lifted: Card | null;
  onLift: (card: Card | null) => void;
  onPlay: (card: Card, as?: Declared) => void;
  onBlocked: () => void;
}) {
  const layout = layHand(cards.length, screen, landscape);
  const start = useRef<{ card: Card; y: number } | null>(null);
  const swiped = useRef(false);
  const [dealing, setDealing] = useState(dealKey);
  useEffect(() => {
    const timer = setTimeout(() => setDealing(''), 1200);
    setDealing(dealKey);
    return () => clearTimeout(timer);
  }, [dealKey]);

  const tryPlay = (card: Card) => {
    if (locked) return;
    if (blocked.includes(card)) return onBlocked();
    // The Tigress always asks first; her two buttons are on screen while she is lifted.
    if (!active || info(card).kind === 'tigress') return onLift(card);
    onPlay(card);
  };
  const tap = (card: Card) => {
    if (swiped.current) return void (swiped.current = false);
    if (locked) return;
    if (blocked.includes(card)) return onBlocked();
    if (lifted !== card) return onLift(card);
    if (active) tryPlay(card);
    else onLift(null);
  };

  const tigress = lifted !== null && info(lifted).kind === 'tigress' && cards.includes(lifted);
  return (
    <div
      className={`hand ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
      style={{ height: layout.height }}
    >
      {tigress && active && !blocked.includes(lifted) && (
        <div className="declare" role="group" aria-label="Play the Tigress">
          <button type="button" className="button danger" onClick={() => onPlay(lifted, 'pirate')}>
            As Pirate
          </button>
          <button type="button" className="button main" onClick={() => onPlay(lifted, 'escape')}>
            As Escape
          </button>
        </div>
      )}
      {layout.rows.map((row, r) => (
        <div
          key={r}
          className="hand-row"
          role="group"
          aria-label="Your cards"
          style={{
            top: LIFT + r * layout.peek,
            height: layout.cardHeight,
            width: layout.step * (row.length - 1) + layout.cardWidth,
          }}
        >
          {row.map((position, i) => {
            const card = cards[position]!;
            const dim = blocked.includes(card);
            const up = lifted === card;
            return (
              <button
                key={card}
                type="button"
                data-card={card}
                className={`hand-card ${dim ? 'dim' : ''} ${up ? 'lifted' : ''} ${dealing === dealKey ? 'deal' : ''}`}
                style={{
                  left: i * layout.step,
                  width: layout.cardWidth,
                  height: layout.cardHeight,
                  animationDelay: `${position * 70}ms`,
                }}
                aria-label={cardName(card)}
                aria-pressed={up}
                aria-disabled={dim}
                onPointerDown={(event) => {
                  swiped.current = false;
                  start.current = { card, y: event.clientY };
                }}
                onPointerUp={(event) => {
                  const from = start.current;
                  start.current = null;
                  if (!from || from.card !== card || from.y - event.clientY < SWIPE) return;
                  swiped.current = true;
                  tryPlay(card);
                }}
                onPointerCancel={() => (start.current = null)}
                onClick={() => tap(card)}
              >
                <CardFace card={card} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
