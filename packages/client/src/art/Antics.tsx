import type { CSSProperties, ReactNode } from 'react';
import type { Suit } from '@pirate/engine';
import { COLORS, Drawn, Flat, tones } from './ink';
import { SuitShape } from './suits';

/**
 * What cards get up to: every special card has a silly move when it is played, and a winning
 * card celebrates. All are drawn over a card of 100 x 140 and may stick out of it. The style
 * sheet moves the parts; see "Antics" there.
 */
interface Dress {
  skin: string;
  sleeve: string;
}
const steel = tones('#cfd8de');
const gold = tones(COLORS.brass);
const green = tones('#2f9562');
const timber = '#8a5a30';

function Antic({ name, say, children }: { name: string; say: string; children: ReactNode }) {
  return (
    <svg className={`antic ${name}`} viewBox="0 0 100 140" aria-hidden>
      <Drawn>{children}</Drawn>
      <text className="cry" x="50" y="4" textAnchor="middle">
        {say}
      </text>
    </svg>
  );
}

/** The same thing on the other side of the card. */
const Mirrored = ({ children }: { children: ReactNode }) => (
  <g transform="translate(100 0) scale(-1 1)">{children}</g>
);

/** An arm is one fat line with an outline. */
function Limb({ d, color, width = 15 }: { d: string; color: string; width?: number }) {
  return (
    <>
      <path d={d} strokeWidth={width + 5} />
      <path d={d} stroke={color} strokeWidth={width} />
    </>
  );
}

function Flex({ skin, sleeve }: Dress) {
  const arm = (
    <g className="arms">
      <Limb d="M20 122-10 112" color={sleeve} width={19} />
      <Limb d="M-12 111-8 74" color={skin} />
      <circle cx="-7" cy="67" r="11" fill={skin} />
      <path d="M-13 63h8M-14 68h8" strokeWidth="1.8" />
      <g className="muscle">
        <ellipse cx="1" cy="100" rx="13" ry="11" fill={skin} />
        <path d="M-5 97Q1 91 7 97" strokeWidth="2" />
      </g>
    </g>
  );
  return (
    <>
      {arm}
      <Mirrored>{arm}</Mirrored>
    </>
  );
}

function Fence({ skin, sleeve }: Dress) {
  return (
    <>
      <path className="swish" pathLength="1" d="M-12 40Q50-18 122 62" />
      <path className="swish again" pathLength="1" d="M118 30Q50 60-14 116" />
      <g className="sword">
        <Limb d="M84 124 104 98" color={sleeve} width={17} />
        <path d="M103 84C97 58 100 34 118 12 122 38 120 62 113 85Z" fill={steel.base} />
        <Flat>
          <path d="M107 80C102 58 105 36 116 20 111 40 110 60 111 80Z" fill={steel.light} />
        </Flat>
        <path d="M94 88Q108 78 122 90" strokeWidth="9" />
        <path d="M94 88Q108 78 122 90" stroke={gold.base} strokeWidth="4.6" />
        <circle cx="107" cy="96" r="10" fill={skin} />
      </g>
    </>
  );
}

function ThumbUp({ skin, sleeve }: Dress) {
  return (
    <g className="thumb">
      <Limb d="M80 138 92 114" color={sleeve} width={21} />
      <path d="M86 84C84 70 86 60 93 57 100 58 99 70 98 82Z" fill={skin} />
      <rect x="80" y="80" width="33" height="30" rx="10" fill={skin} />
      <path d="M97 88h15M97 95.5h15M97 103h14" strokeWidth="2" />
      <path
        className="twinkle"
        d="M94 26 97.5 38 109 41 97.5 44.5 94 56 90.5 44.5 79 41 90.5 38Z"
        fill="#fff6c9"
      />
    </g>
  );
}

function Juggle({ skin, sleeve }: Dress) {
  const palm = (
    <g className="palm">
      <Limb d="M18 134 4 118" color={sleeve} />
      <path d="M-9 108Q2 122 15 110L13 119Q3 126-7 118Z" fill={skin} />
    </g>
  );
  return (
    <>
      {['#33303f', gold.base, COLORS.coral].map((color, i) => (
        <g key={color} className={`across ball${i}`}>
          <g className={`toss ball${i}`}>
            <circle cx="50" cy="100" r="10.5" fill={color} />
            <circle cx="46.5" cy="96.5" r="3" fill="#fff" stroke="none" opacity="0.7" />
          </g>
        </g>
      ))}
      {palm}
      <Mirrored>{palm}</Mirrored>
    </>
  );
}

function Lookout({ skin, sleeve }: Dress) {
  return (
    <g className="spy">
      <path d="M62 52H80V68H62Z" fill={gold.dark} />
      <path className="pull1" d="M79 49H98V71H79Z" fill={gold.base} />
      <g className="pull2">
        <path d="M97 45H120V75H97Z" fill={gold.light} />
        <ellipse cx="121" cy="60" rx="8" ry="18" fill="#bfe6ee" />
        {/* The eye behind it, far too big. */}
        <g className="blink">
          <ellipse cx="122" cy="60" rx="4.5" ry="11" fill="#fffaf0" strokeWidth="1.6" />
          <ellipse cx="123" cy="60" rx="2.5" ry="6" fill={COLORS.ink} stroke="none" />
        </g>
      </g>
      <Limb d="M76 122 84 82" color={sleeve} />
      <circle cx="84" cy="76" r="10" fill={skin} />
    </g>
  );
}

/** Five pirates, five talents. In the order of their pictures in people.tsx. */
const PIRATES = [
  { Move: Flex, name: 'flex', say: 'ARRR!', skin: '#cf935f', sleeve: '#efe0bd' },
  { Move: Fence, name: 'fence', say: 'En garde!', skin: '#744526', sleeve: '#1d6f72' },
  { Move: ThumbUp, name: 'thumbs', say: 'Aye aye!', skin: '#9c6239', sleeve: '#6d4a2c' },
  { Move: Juggle, name: 'juggle', say: 'Hup! Hup!', skin: '#f0c39a', sleeve: '#2c4a68' },
  { Move: Lookout, name: 'lookout', say: 'Land ho!', skin: '#eab08a', sleeve: '#7d4b6b' },
];

export function PirateAntic({ who }: { who: number }) {
  const { Move, name, say, skin, sleeve } = PIRATES[who]!;
  return (
    <Antic name={name} say={say}>
      <Move skin={skin} sleeve={sleeve} />
    </Antic>
  );
}

export const TigressAntic = () => (
  <Antic name="claws" say="Rrrawr!">
    {[0, 24, 48].map((x, i) => (
      <path
        key={x}
        className="claw"
        style={{ animationDelay: `${0.45 + i * 0.13}s` }}
        pathLength="1"
        d={`M${44 + x} 8Q${36 + x} 70 ${8 + x} 134`}
      />
    ))}
  </Antic>
);

/** `fled`: the Tigress, who first has to turn into an Escape. */
export const EscapeAntic = ({ fled = false }: { fled?: boolean }) => (
  <Antic name={fled ? 'flee turned' : 'flee'} say={fled ? 'Not me!' : 'Bye-bye!'}>
    {[-34, -16, 0, 17, 35].map((x, i) => (
      <circle
        key={x}
        className="drip"
        cx={50 + x * 0.9}
        cy="124"
        r={5 + (i % 2) * 2.5}
        fill="#bfe6ee"
        style={
          {
            '--x': `${x * 1.3}px`,
            animationDelay: `${(fled ? 0.9 : 0.4) + i * (fled ? 0.06 : 0.13)}s`,
          } as CSSProperties
        }
      />
    ))}
  </Antic>
);

// --- The winning card celebrates ------------------------------------------------------------

const Coins = () => (
  <>
    {[-52, 22, -34, 56, 4, -15, 40].map((x, i) => (
      <circle
        key={x}
        className="coin-up"
        cx={50 + x * 0.3}
        cy="66"
        r="8"
        fill={i % 2 ? gold.light : gold.base}
        style={{ '--x': `${x * 1.35}px`, animationDelay: `${0.25 + i * 0.1}s` } as CSSProperties}
      />
    ))}
  </>
);

function Flapping() {
  const wing = (
    <g className="wing">
      <path
        d="M4 4C-10-24-36-34-60-24-52-18-52-12-55-8-46-8-44-3-45 2-36 0-32 5-32 10-20 6-8 14 4 14Z"
        fill={green.base}
      />
      <Flat>
        <path d="M0 2C-12-14-30-24-48-21-34-14-18-6 0 6Z" fill={green.light} />
      </Flat>
    </g>
  );
  return (
    <g className="bird">
      <g transform="translate(34 78)">{wing}</g>
      <g transform="translate(68 78) scale(-1 1)">{wing}</g>
      <g transform="translate(14 38) scale(1.55)">
        <SuitShape suit="parrot" />
      </g>
    </g>
  );
}

const Found = () => (
  <>
    <g transform="translate(6 34) scale(1.85)">
      <path d="M4 12 17 6 31 12 44 6V36L31 42 17 36 4 42Z" fill="#e9d3a0" strokeWidth="1.6" />
      <path d="M17 6V36M31 12V42" strokeWidth="1" />
      <path className="trail" d="M8 35C11 27 15 34 18 27S22 20 29 24" strokeWidth="2.4" />
    </g>
    <g className="stamp-x">
      <path d="M58 62 84 88M84 62 58 88" strokeWidth="15" />
      <path d="M58 62 84 88M84 62 58 88" stroke="#c73a24" strokeWidth="8.5" />
    </g>
  </>
);

const Open = () => (
  <>
    <ellipse
      className="glow-in"
      cx="50"
      cy="66"
      rx="50"
      ry="34"
      fill="#ffe28a"
      stroke="none"
      opacity="0.7"
    />
    <Coins />
    <g className="lid">
      <path d="M8 74C8 52 22 44 36 44H64C78 44 92 52 92 74Z" fill={timber} />
      <path d="M20 50 31 45V74H20ZM69 45 80 50V74H69Z" fill={gold.base} strokeWidth="1.8" />
    </g>
    <path d="M8 74H92V112H8Z" fill={timber} />
    <path d="M9.5 98H90.5V110.5H9.5Z" fill="#5f3c22" stroke="none" />
    <path d="M20 74H31V112H20ZM69 74H80V112H69Z" fill={gold.base} strokeWidth="1.8" />
    <path d="M41 70H59V88C59 94 54 96 50 96S41 94 41 88Z" fill={gold.light} />
    <circle cx="50" cy="80" r="3.5" fill={COLORS.ink} />
  </>
);

/** A skull that can't stop laughing. */
const Laugh = () => (
  <g className="skull" fill={COLORS.parchment}>
    <path d="M8 118 92 52M8 52 92 118" strokeWidth="15" />
    <path d="M8 118 92 52M8 52 92 118" stroke={COLORS.parchment} strokeWidth="9.5" />
    <path className="jaw" d="M33 96H67V108C67 117 58 121 50 121S33 117 33 108Z" />
    <path d="M50 32C72 32 84 47 84 65 84 77 78 84 70 88V100H30V88C22 84 16 77 16 65 16 47 28 32 50 32Z" />
    <Flat fill={COLORS.ink}>
      <ellipse cx="36" cy="66" rx="9.5" ry="11" />
      <ellipse cx="64" cy="66" rx="9.5" ry="11" />
      <path d="M50 76 55 86H45Z" />
    </Flat>
    <path d="M40 91V100M50 91V100M60 91V100" strokeWidth="2.2" />
  </g>
);

const SUITS: Record<Suit, { say: string; name: string; Part: () => ReactNode }> = {
  parrot: { say: 'SQUAWK!', name: 'flap', Part: Flapping },
  map: { say: 'Found it!', name: 'found', Part: Found },
  chest: { say: 'Ka-ching!', name: 'open', Part: Open },
  jolly: { say: 'Har har!', name: 'laugh', Part: Laugh },
};

/** What a winning number does. */
export function SuitAntic({ suit }: { suit: Suit }) {
  const { say, name, Part } = SUITS[suit];
  return (
    <Antic name={`win ${name}`} say={say}>
      <Part />
    </Antic>
  );
}

/** For specials, who already had their moment: a fountain of coins. */
export const CoinAntic = ({ say }: { say: string }) => (
  <Antic name="win fountain" say={say}>
    <Coins />
  </Antic>
);
