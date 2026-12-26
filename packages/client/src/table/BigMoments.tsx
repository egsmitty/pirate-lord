import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CARDS, GHOST, info, type Card } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { calm, useSize } from '../app/device';
import { Button } from '../app/ui';
import { bidSum } from '../app/words';
import { CoinAntic, EscapeAntic, PirateAntic, SuitAntic, TigressAntic } from '../art/Antics';
import { Picture } from '../art/ink';
import { LordArt } from '../art/people';
import { faceOf, Portrait } from '../art/Portrait';
import { fitCircle } from './layout';
import { seatName } from './names';

/** The whole screen is the button; this one is for keyboards and screen readers, and says so. */
function Stage({
  className,
  onSkip,
  children,
}: {
  className: string;
  onSkip: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`show ${className}`}
      onClick={onSkip}
      onKeyDown={(event) => event.key === 'Escape' && onSkip()}
    >
      {children}
      <button type="button" className="skip" autoFocus>
        Skip
      </button>
    </div>
  );
}

const wait = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

/** The button can't be tapped right away: a quick second tap on the coins was not meant for it. */
const WAKE = 500;
/** When the last coin has turned over and the compass is still, in milliseconds. */
const SETTLED = 5600;

/**
 * Yo ho ho! Everybody's bid at once, in a circle, and a compass that finds who starts. It stays
 * until everyone at the table has seen enough.
 */
export function Reveal({ room, onStart }: { room: RoomSnapshot; onStart: () => void }) {
  const view = room.view!;
  const [ref, size] = useSize<HTMLDivElement>();
  const stage = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(calm);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLED);
    return () => clearTimeout(timer);
  }, []);
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (!settled) return;
    const timer = setTimeout(() => setAwake(true), WAKE);
    return () => clearTimeout(timer);
  }, [settled]);
  /** A tap turns all the coins over at once; it never starts the round. */
  const settle = () => {
    setSettled(true);
    for (const it of stage.current?.getAnimations({ subtree: true }) ?? [])
      // One that goes on forever has no end to jump to, and would throw.
      if (it.effect?.getComputedTiming().iterations !== Infinity) it.finish();
  };
  const everyone = Array.from({ length: view.seats }, (_, i) => (view.me + i) % view.seats);
  if (view.seats === 2) everyone.push(GHOST);
  const { spots, scale } = fitCircle(everyone.length, size);
  const first = view.order[0]!;
  const at = spots[everyone.indexOf(first)]!;
  const heading = (Math.atan2(at.y, at.x) * 180) / Math.PI + 90;
  const sum = view.bids.reduce<number>((all, bid) => all + (bid ?? 0), 0);
  const leader = seatName(room, first);
  const ready = room.ready[view.me] ?? false;
  const waiting = room.seats.filter((it, i) => !room.ready[i] && it.present).map((it) => it.name);
  return (
    <div className="show reveal" ref={stage} onClick={settled ? undefined : settle}>
      <div className="fill" ref={ref} />
      <p className="yoho" aria-label="Yo ho ho!">
        {['Yo', 'ho', 'ho!'].map((word, i) => (
          <span key={i} style={wait(i * 0.4)} aria-hidden>
            {word}
          </span>
        ))}
      </p>
      <ul style={{ '--grow': scale } as CSSProperties}>
        {everyone.map((seat, i) => {
          const it = room.seats[seat];
          return (
            <li
              key={seat}
              className={seat === first ? 'first' : ''}
              style={{
                translate: `calc(${spots[i]!.x}px - 50%) calc(${spots[i]!.y}px - 50%)`,
                ...wait(1.7 + i * 0.08),
              }}
            >
              <Portrait face={it ? faceOf(it) : { kind: 'ghost' }} />
              {it ? (
                <b className="coin" style={wait(2.2 + i * 0.2)}>
                  {view.bids[seat]}
                </b>
              ) : (
                <small>no bid</small>
              )}
              <span>{seatName(room, seat)}</span>
            </li>
          );
        })}
      </ul>
      <div className="course">
        <svg viewBox="-50 -50 100 100" aria-hidden>
          <circle r="46" />
          <path className="ticks" d="M0-43V-36M0 43V36M-43 0H-36M43 0H36" />
          <g style={{ rotate: `${heading}deg` }}>
            <path className="north" d="M0-37 9 0H-9Z" />
            <path className="south" d="M0 28 9 0H-9Z" />
          </g>
        </svg>
        <p role="status">
          <strong className={leader.length > 9 ? 'long' : ''}>
            {leader === 'You' ? 'You start!' : `${leader} starts`}
          </strong>
          <span>{bidSum(sum, view.dealt)}</span>
        </p>
        {settled && (
          <div className="begin" style={awake ? undefined : { pointerEvents: 'none' }}>
            <Button kind="main" disabled={ready} onClick={onStart}>
              {ready ? (
                <span className="wait-for">
                  Waiting for {waiting.length === 1 ? waiting[0] : `${waiting.length} more`}
                </span>
              ) : (
                'Start round'
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The best card in the game gets the best entrance. */
export function LordShow({ room, onSkip }: { room: RoomSnapshot; onSkip: () => void }) {
  const who = seatName(room, room.view!.trick.at(-1)!.seat);
  return (
    <Stage className="lord-show" onSkip={onSkip}>
      <i className="rays" />
      <i className="flash" />
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          className="doubloon"
          style={
            {
              '--turn': `${i * 137.5}deg`,
              '--far': `${26 + ((i * 7) % 5) * 7}vmax`,
              ...wait(0.42 + (i % 4) * 0.06),
            } as CSSProperties
          }
        />
      ))}
      <div className="lord-figure">
        <Picture>
          <LordArt />
        </Picture>
      </div>
      <p role="status">
        <small>{who === 'You' ? 'You call' : `${who} calls`}</small>
        <strong>The Pirate Lord!</strong>
      </p>
    </Stage>
  );
}

/** A handful of coins over the scorecard, for an exact bid. */
export function Cheer() {
  return (
    <div className="cheer" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <i
          key={i}
          className="doubloon"
          style={{ '--turn': `${i * 30 + 12}deg`, '--far': '34vmin' } as CSSProperties}
        />
      ))}
    </div>
  );
}

const CONFETTI = ['--brass', '--coral', '--parchment', '--parrot', '--map'];

/** Falls once over the winners. */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 61.8) % 100}%`,
            background: `var(${CONFETTI[i % 5]})`,
            animationDuration: `${2.4 + (i % 7) * 0.3}s`,
            ...wait((i % 9) * 0.16),
          }}
        />
      ))}
    </div>
  );
}

const FIRST_PIRATE = CARDS.findIndex((it) => it.kind === 'pirate');

/** The silly move of a special card as it lands. */
export function CardAntic({ card, fled = false }: { card: Card; fled?: boolean }) {
  const { kind } = info(card);
  if (kind === 'pirate') return <PirateAntic who={card - FIRST_PIRATE} />;
  if (fled) return <EscapeAntic fled />;
  if (kind === 'tigress') return <TigressAntic />;
  if (kind === 'escape') return <EscapeAntic />;
  return null;
}

/** The card that took the trick is pleased with itself. */
export function WinAntic({
  card,
  fled = false,
  delay,
}: {
  card: Card;
  fled?: boolean;
  delay: number;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOn(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  if (!on) return null;
  const it = info(card);
  if (it.kind === 'number') return <SuitAntic suit={it.suit} />;
  return <CoinAntic say={fled || it.kind === 'escape' ? 'Oops!' : 'Mine!'} />;
}
