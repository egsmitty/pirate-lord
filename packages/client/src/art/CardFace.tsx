import { info, STRINGS, type Card, type Suit } from '@pirate/engine';
import { COLORS, Drawn, Flat, tones } from './ink';
import { LordArt, PirateArt, TigressArt } from './people';
import { EscapeArt } from './scenes';
import { SuitShape } from './suits';

const paper = tones(COLORS.parchment);
const BANNER: Record<Suit, { fill: string; text: string }> = {
  parrot: { fill: COLORS.parrot, text: COLORS.parchment },
  map: { fill: COLORS.map, text: COLORS.parchment },
  chest: { fill: COLORS.chest, text: COLORS.ink },
  jolly: { fill: COLORS.jolly, text: COLORS.parchment },
};
const SPECIAL = {
  escape: { fill: COLORS.sea, text: COLORS.parchment, back: '#1d4f63' },
  pirate: { fill: COLORS.coral, text: COLORS.parchment, back: '#ecc98f' },
  tigress: { fill: COLORS.brass, text: COLORS.ink, back: '#9fc4b2' },
  lord: { fill: COLORS.sea, text: COLORS.brass, back: '#e9bd5e' },
};

/**
 * A card, drawn on 100 x 140. The top 45% says everything, because in the hand the rest is
 * often covered. `large` adds the few words of help that are too small to read in the hand.
 * `fled` is the Tigress played as an Escape: it's her in the boat.
 */
export function CardFace({
  card,
  large = false,
  fled = false,
}: {
  card: Card;
  large?: boolean;
  fled?: boolean;
}) {
  const it = info(card);
  return (
    <svg viewBox="0 0 100 140" className="card-face" aria-hidden>
      <defs>
        <clipPath id="card-shape">
          <rect x="1.5" y="1.5" width="97" height="137" rx="9" />
        </clipPath>
      </defs>
      <g clipPath="url(#card-shape)">
        {it.kind === 'number' ? (
          <NumberFace suit={it.suit} rank={it.rank} />
        ) : (
          <SpecialFace kind={fled ? 'escape' : it.kind} who={card - 61} large={large} fled={fled} />
        )}
      </g>
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="137"
        rx="9"
        fill="none"
        stroke={COLORS.ink}
        strokeWidth="2.6"
      />
    </svg>
  );
}

function NumberFace({ suit, rank }: { suit: Suit; rank: number }) {
  const { fill, text } = BANNER[suit];
  const dark = suit === 'jolly';
  return (
    <>
      <rect width="100" height="140" fill={dark ? COLORS.jolly : COLORS.parchment} />
      {!dark && <path d="M0 62H100V140H0Z" fill={paper.base} />}
      <path d="M0 0H100V58Q88 63 75 58T50 58 25 58 0 58Z" fill={fill} />
      <Flat>
        <path d="M0 0H100V5Q50 9 0 5Z" fill="#fff" opacity={dark ? 0.08 : 0.16} />
      </Flat>
      <text
        x={rank > 9 ? 6 : 12}
        y="49"
        className="card-rank"
        fill={text}
        textLength={rank > 9 ? 47 : undefined}
        lengthAdjust="spacingAndGlyphs"
      >
        {rank}
      </text>
      {/* A pale disc keeps the icon clear on its own banner color. */}
      <circle cx="77.5" cy="29" r="17.5" fill={dark ? '#3a3746' : COLORS.parchment} />
      <g transform="translate(62.6 14) scale(.62)">
        <SuitShape suit={suit} />
      </g>
      <g transform={rank === 14 ? 'translate(28 66) scale(.92)' : 'translate(24 70) scale(1.08)'}>
        <SuitShape suit={suit} />
      </g>
      <Drawn stroke={dark ? COLORS.brass : fill} strokeWidth="1.6" opacity={0.75}>
        <path d="M9 72V126Q9 131 14 131H86Q91 131 91 126V72" strokeDasharray="5 3.5" />
      </Drawn>
      {/* What it is worth to whoever wins it. Not a crown: that marks the winning card. */}
      {rank === 14 && (
        <>
          <circle
            cx="50"
            cy="121"
            r="14"
            fill={COLORS.brass}
            stroke={COLORS.ink}
            strokeWidth="2.2"
          />
          <text x="50" y="125.8" textAnchor="middle" className="card-bonus" fill={COLORS.ink}>
            {suit === 'jolly' ? '+20' : '+10'}
          </text>
        </>
      )}
    </>
  );
}

function SpecialFace({
  kind,
  who,
  large,
  fled,
}: {
  kind: keyof typeof SPECIAL;
  who: number;
  large: boolean;
  fled: boolean;
}) {
  const { fill, text, back } = SPECIAL[kind];
  const { name, help } = STRINGS.specials[kind];
  return (
    <>
      <rect width="100" height="140" fill={back} />
      {kind !== 'escape' && (
        <Flat fill="#fff" opacity="0.2">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M50 74 44-60H56Z" transform={`rotate(${i * 30} 50 74)`} />
          ))}
        </Flat>
      )}
      {/* In the hand, faces sit high enough to be seen when the lower half is covered. */}
      <g
        transform={
          large
            ? 'translate(0 23)'
            : kind === 'escape'
              ? 'translate(-6 8) scale(1.12)'
              : 'translate(-7 6) scale(1.14)'
        }
      >
        {kind === 'escape' && <EscapeArt tigress={fled} />}
        {kind === 'pirate' && <PirateArt who={who} />}
        {kind === 'tigress' && <TigressArt />}
        {kind === 'lord' && <LordArt />}
      </g>
      <rect width="100" height="24" fill={fill} />
      <path d="M0 24H100" stroke={COLORS.ink} strokeWidth="2.4" />
      <text x="50" y="18.5" textAnchor="middle" className="card-name" fill={text}>
        {name}
      </text>
      {large && (
        <>
          <rect y="119" width="100" height="22" fill={COLORS.parchment} />
          <path d="M0 119H100" stroke={COLORS.ink} strokeWidth="2.4" />
          <text x="50" y="133" textAnchor="middle" className="card-help" fill={COLORS.ink}>
            {help}
          </text>
        </>
      )}
    </>
  );
}

/** What the others see of a card. */
export function CardBack() {
  return (
    <svg viewBox="0 0 100 140" className="card-face" aria-hidden>
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="137"
        rx="9"
        fill={COLORS.sea}
        stroke={COLORS.ink}
        strokeWidth="2.6"
      />
      <rect
        x="8"
        y="8"
        width="84"
        height="124"
        rx="5"
        fill="none"
        stroke={COLORS.brass}
        strokeWidth="2"
        strokeDasharray="6 3"
      />
      <Drawn transform="translate(50 70)">
        {[45, 0].flatMap((turn) =>
          [0, 90, 180, 270].map((angle) => (
            <g key={turn + angle} transform={`rotate(${turn + angle}) scale(${turn ? 0.65 : 1})`}>
              <path d="M0 0-6-8 0-36Z" fill="#f3d58e" strokeWidth="1.6" />
              <path d="M0 0 6-8 0-36Z" fill="#a87f34" strokeWidth="1.6" />
            </g>
          )),
        )}
      </Drawn>
    </svg>
  );
}
