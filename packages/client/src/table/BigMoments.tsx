import type { CSSProperties, ReactNode } from 'react';
import { GHOST } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';
import { useSize } from '../app/device';
import { plural } from '../app/words';
import { Picture } from '../art/ink';
import { LordArt } from '../art/people';
import { faceOf, Portrait } from '../art/Portrait';
import { circle } from './layout';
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

/** Yo ho ho! Everybody's bid at once, in a circle, and a compass that finds who starts. */
export function Reveal({ room, onSkip }: { room: RoomSnapshot; onSkip: () => void }) {
  const view = room.view!;
  const [ref, size] = useSize<HTMLDivElement>();
  const everyone = Array.from({ length: view.seats }, (_, i) => (view.me + i) % view.seats);
  if (view.seats === 2) everyone.push(GHOST);
  const spots = circle(everyone.length, size);
  const first = view.order[0]!;
  const at = spots[everyone.indexOf(first)]!;
  const heading = (Math.atan2(at.y, at.x) * 180) / Math.PI + 90;
  const sum = view.bids.reduce<number>((all, bid) => all + (bid ?? 0), 0);
  const leader = seatName(room, first);
  return (
    <Stage className="reveal" onSkip={onSkip}>
      <div className="fill" ref={ref} />
      <p className="yoho" aria-label="Yo ho ho!">
        {['Yo', 'ho', 'ho!'].map((word, i) => (
          <span key={i} style={wait(i * 0.27)} aria-hidden>
            {word}
          </span>
        ))}
      </p>
      <ul>
        {everyone.map((seat, i) => {
          const it = room.seats[seat];
          return (
            <li
              key={seat}
              className={seat === first ? 'first' : ''}
              style={{
                translate: `calc(${spots[i]!.x}px - 50%) calc(${spots[i]!.y}px - 50%)`,
                ...wait(1.05 + i * 0.05),
              }}
            >
              <Portrait face={it ? faceOf(it) : { kind: 'ghost' }} />
              {it ? (
                <b className="coin" style={wait(1.35 + i * 0.13)}>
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
      <div className="course" role="status">
        <svg viewBox="-50 -50 100 100" aria-hidden>
          <circle r="46" />
          <path className="ticks" d="M0-43V-36M0 43V36M-43 0H-36M43 0H36" />
          <g style={{ rotate: `${heading}deg` }}>
            <path className="north" d="M0-37 9 0H-9Z" />
            <path className="south" d="M0 28 9 0H-9Z" />
          </g>
        </svg>
        <p>
          <strong>{leader === 'You' ? 'You start!' : `${leader} starts`}</strong>
          <span>
            {plural(sum, 'trick')} bid, {view.dealt} to win
          </span>
          <em>
            {sum > view.dealt
              ? 'Someone’s going overboard!'
              : sum < view.dealt
                ? 'Somebody will win too many…'
                : 'There’s just enough for all.'}
          </em>
        </p>
      </div>
    </Stage>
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

/** What flashes over a special card as it lands. */
export function CardEffect({ kind }: { kind: string }) {
  if (kind === 'pirate')
    return (
      <svg className="effect slash" viewBox="0 0 100 140" aria-hidden>
        <path pathLength="1" d="M-8 18Q60 50 108 126" />
        <path pathLength="1" d="M108 18Q40 50-8 126" style={wait(0.38)} />
      </svg>
    );
  if (kind === 'tigress')
    return (
      <svg className="effect claws" viewBox="0 0 100 140" aria-hidden>
        {[0, 24, 48].map((x, i) => (
          <path
            key={x}
            pathLength="1"
            d={`M${44 + x} 8Q${36 + x} 70 ${8 + x} 134`}
            style={wait(0.25 + i * 0.06)}
          />
        ))}
      </svg>
    );
  if (kind === 'escape')
    return (
      <svg className="effect splash" viewBox="0 0 100 140" aria-hidden>
        {[-34, -16, 0, 17, 35].map((x, i) => (
          <circle
            key={x}
            cx="50"
            cy="128"
            r={5 + (i % 2) * 2.5}
            style={{ '--x': `${x * 1.5}px`, ...wait(0.22 + (i % 3) * 0.05) } as CSSProperties}
          />
        ))}
      </svg>
    );
  return null;
}
