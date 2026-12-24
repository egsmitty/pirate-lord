import type { ReactNode } from 'react';
import type { CharacterId } from '@pirate/bots/characters';
import { COLORS, Drawn, Flat, tones, type Tones } from './ink';

/**
 * Everyone aboard, drawn on a 100 x 100 square with the light from the top left. A person is
 * the same few parts (coat, neck, head, face) in different colors, plus what makes them
 * themselves: hat, hair, beard and the look on their face.
 */
const SKIN = {
  pale: tones('#f0c39a'),
  rosy: tones('#eab08a'),
  tan: tones('#cf935f'),
  brown: tones('#9c6239'),
  deep: tones('#744526'),
};
const HAIR = {
  black: tones('#322a33'),
  brown: tones('#6b4226'),
  red: tones('#b5492a'),
  grey: tones('#b3aca2'),
  white: tones('#e9e2d2'),
};
const gold = tones(COLORS.brass);
const red = tones('#b83a26');
const navy = tones('#2c4a68');
const teal = tones('#1d6f72');
const cream = tones('#efe0bd');
const knit = tones('#3e6a5c');

const HEAD = 'M50 23C63 23 69 33 69 46S62 70 50 70 31 59 31 46 37 23 50 23Z';
const HEAD_SHADE =
  'M57 24.5C65 28 68 36 68 46 68 58 62 69 50 69 59 65 62.5 57 62.5 46 62.5 37 61 29 57 24.5Z';

function Head({ skin, ears = true }: { skin: Tones; ears?: boolean }) {
  return (
    <>
      <path d="M43 62V80C46 84 54 84 57 80V62Z" fill={skin.dark} />
      {ears && (
        <>
          <ellipse cx="31" cy="48" rx="4" ry="5.5" fill={skin.base} />
          <ellipse cx="69" cy="48" rx="4" ry="5.5" fill={skin.dark} />
        </>
      )}
      <path d={HEAD} fill={skin.base} />
      <Flat>
        <path d={HEAD_SHADE} fill={skin.dark} opacity="0.6" />
        <path d="M34 44C34 35 38 28 45 26 40 31 38 37 38 45Z" fill={skin.light} />
      </Flat>
    </>
  );
}

function Coat({ color, children }: { color: Tones; children?: ReactNode }) {
  return (
    <>
      <path
        d="M10 130V106C10 88 24 79 40 77 45 83 55 83 60 77 76 79 90 88 90 106V130Z"
        fill={color.base}
      />
      <Flat>
        <path d="M66 79.5C79 83 88.8 90 88.8 106H70C74 96 72 86 66 79.5Z" fill={color.dark} />
        <path d="M12 104C13 91 22 84 33 80.5 24 87 20 94 20 104Z" fill={color.light} />
      </Flat>
      {children}
    </>
  );
}

/** Dot eyes with a spark of light. `look` turns them; `wide` makes them startled. */
function Eyes({ y = 47, wide = false, only }: { y?: number; wide?: boolean; only?: 'left' }) {
  return (
    <Flat>
      {(only === 'left' ? [42] : [42, 58]).map((x) => (
        <g key={x}>
          {wide && (
            <circle cx={x} cy={y} r="5.6" fill="#fffaf0" stroke={COLORS.ink} strokeWidth="1.8" />
          )}
          <ellipse cx={x} cy={y} rx={wide ? 2.3 : 2.7} ry={wide ? 2.7 : 3.5} fill={COLORS.ink} />
          <circle cx={x - 0.9} cy={y - 1.3} r="0.95" fill="#fff" />
        </g>
      ))}
    </Flat>
  );
}

function Brows({
  d,
  color = COLORS.ink,
  width = 2.8,
}: {
  d: string;
  color?: string;
  width?: number;
}) {
  return <path d={d} stroke={color} strokeWidth={width} />;
}

const Cheeks = ({ y = 55 }: { y?: number }) => (
  <Flat fill={COLORS.coral} opacity="0.28">
    <circle cx="38" cy={y} r="4.2" />
    <circle cx="61" cy={y} r="4.2" />
  </Flat>
);

const Nose = ({ skin, big = false }: { skin: Tones; big?: boolean }) =>
  big ? (
    <path d="M47 46C45 52 43 55 46 57.5S55 58 55 54.5 52 50 51.5 46" fill={skin.base} />
  ) : (
    <path d="M50 49C52.5 52 53 55 49 55.5" strokeWidth="2" />
  );

const Smile = ({ d = 'M42 60Q50 67 58 60' }: { d?: string }) => <path d={d} />;

const Grin = ({ gold: tooth = false }: { gold?: boolean }) => (
  <>
    <path d="M41 59C46 61 54 61 59 59 58 66 54 68 50 68S42 66 41 59Z" fill="#5c1f1a" />
    <Flat>
      <path
        d="M43 60.8C47 62.2 53 62.2 57 60.8L56.3 63.2C52 64.3 48 64.3 43.7 63.2Z"
        fill="#fffaf0"
      />
      {tooth && <path d="M52 61.9 55 61.4 54.6 63.7 52 64Z" fill={gold.base} />}
    </Flat>
  </>
);

const Hoop = ({ x = 30, y = 56 }: { x?: number; y?: number }) => (
  <>
    <circle cx={x} cy={y} r="5" strokeWidth="4.8" />
    <circle cx={x} cy={y} r="5" stroke={gold.base} strokeWidth="2.2" />
  </>
);

/** Three-cornered hat: two brim flaps folded up, meeting in a point above the brow. */
function Tricorn({ color, trim = gold.base }: { color: Tones; trim?: string }) {
  return (
    <>
      <path d="M30 26C31 13 40 8 50 8S69 13 70 26Z" fill={color.dark} />
      <path d="M50 37C34 39 16 34 7 18 22 21 38 12 50 23Z" fill={color.base} />
      <path d="M50 37C66 39 84 34 93 18 78 21 62 12 50 23Z" fill={color.dark} />
      <Flat>
        <path
          d="M12 21.5C24 23 34 17 43 20 34 20 24 27 22 30 18 28 15 25 12 21.5Z"
          fill={color.light}
        />
      </Flat>
      <path
        d="M9 19.5C22 22 38 13 50 24 62 13 78 22 91 19.5"
        stroke={COLORS.ink}
        strokeWidth="5.4"
      />
      <path d="M9 19.5C22 22 38 13 50 24 62 13 78 22 91 19.5" stroke={trim} strokeWidth="2.4" />
      <circle cx="50" cy="29" r="3.4" fill={red.base} strokeWidth="1.8" />
    </>
  );
}

// --- The five Pirates ---------------------------------------------------------------------

export function PirateArt({ who }: { who: number }) {
  switch (who) {
    case 0:
      return (
        <Drawn>
          <Coat color={cream}>
            <path
              d="M14 94H40M60 94H87M20 86 40 85M60 85 80 86"
              stroke={navy.base}
              strokeWidth="4"
            />
          </Coat>
          <path d="M71 30C80 26 86 28 90 23 90 33 82 38 71 36Z" fill={red.dark} />
          <path d="M71 33C80 35 83 40 89 40 84 46 75 44 69 38Z" fill={red.base} />
          <Head skin={SKIN.tan} />
          <Flat>
            <path
              d="M33 55C35 66 42 70 50 70S65 66 67 55C63 60 58 57 50 57S37 60 33 55Z"
              fill={HAIR.black.base}
              opacity="0.26"
            />
          </Flat>
          <path d="M30 40C29 24 39 16 50 16S71 24 70 40C60 33 40 33 30 40Z" fill={red.base} />
          <Flat>
            <path d="M33 35C33 25 40 18.5 48 17.5 41 22 39 28 39 33Z" fill={red.light} />
            {[
              [44, 24],
              [54, 22],
              [62, 28],
              [50, 30],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="1.8" fill={cream.base} />
            ))}
          </Flat>
          <path d="M34 39 66 50" strokeWidth="2.6" />
          <path d="M51 42C56 40 63 42 65 45 65 52 61 54 57 53S51 48 51 42Z" fill={COLORS.ink} />
          <Eyes only="left" />
          <Brows d="M37 41 46 40" />
          <Nose skin={SKIN.tan} big />
          <Grin gold />
        </Drawn>
      );
    case 1:
      return (
        <Drawn>
          <Coat color={teal}>
            <path d="M40 77 50 96 60 77 66 81 52 106H48L34 81Z" fill={cream.base} />
          </Coat>
          <path
            d="M31 40C25 55 30 66 36 70L40 40ZM69 40C74 50 73 60 68 68L60 40Z"
            fill={HAIR.black.base}
          />
          <Head skin={SKIN.deep} ears={false} />
          <path
            d="M32 42C38 38 44 36 50 31 56 36 62 38 68 42 69 32 62 26 50 26S31 32 32 42Z"
            fill={HAIR.black.base}
          />
          <g fill={HAIR.black.base}>
            <path d="M67 58C74 58 76 64 73 68 67 69 63 64 67 58Z" />
            <path d="M73 66C79 67 80 73 77 77 71 77 68 71 73 66Z" />
            <path d="M76 75C82 77 82 83 78 86 73 85 71 79 76 75Z" />
            <path d="M75 85 81 85 80 95 76 95Z" fill={red.base} />
          </g>
          <Tricorn color={tones('#4a3140')} />
          <Eyes />
          <Brows d="M37 42 46 41M54 41 63 42" color={HAIR.black.dark} />
          <Nose skin={SKIN.deep} />
          <Smile d="M42 60Q51 66 59 58" />
          <Hoop x={32} y={57} />
        </Drawn>
      );
    case 2:
      return (
        <Drawn>
          <Coat color={tones('#6d4a2c')}>
            <path d="M40 77C44 90 56 90 60 77L64 80 58 106H42L36 80Z" fill={SKIN.brown.base} />
          </Coat>
          <Head skin={SKIN.brown} />
          <Flat>
            <ellipse
              cx="43"
              cy="31"
              rx="5"
              ry="3"
              fill="#fff3d0"
              opacity="0.5"
              transform="rotate(-28 43 31)"
            />
          </Flat>
          <Eyes y={48} />
          <Brows d="M36 41C39 39 43 40 46 42M54 42C57 40 61 39 64 41" width={4.2} />
          <path
            d="M50 57C44 55 37 58 32 53 32 66 40 76 50 76S68 66 68 53C63 58 56 55 50 57Z"
            fill={HAIR.black.base}
          />
          <Flat>
            <path
              d="M36 60C38 67 43 72 49 73.5 41 73 36 67 36 60Z"
              fill={HAIR.black.light}
              opacity="0.5"
            />
          </Flat>
          <path d="M45 63Q50 66.5 55 63" stroke={SKIN.pale.base} strokeWidth="2.6" />
          <Nose skin={SKIN.brown} big />
          <Hoop x={29} y={57} />
        </Drawn>
      );
    case 3:
      return (
        <Drawn>
          <Coat color={navy}>
            <path d="M38 77 50 90 62 77 68 80 50 101 32 80Z" fill={red.base} />
          </Coat>
          <path
            d="M31 38C26 46 28 54 32 56L38 38ZM69 38C74 46 72 54 68 56L62 38Z"
            fill={HAIR.red.base}
          />
          <Head skin={SKIN.pale} />
          <path d="M33 41C38 36 43 42 48 36 54 42 61 36 67 41L66 32H34Z" fill={HAIR.red.base} />
          <path
            d="M31 36C30 20 40 14 51 14 62 14 68 8 76 11 80 14 76 20 70 22 70 27 70 31 69 36 58 31 42 31 31 36Z"
            fill={cream.base}
          />
          <Flat>
            <path
              d="M32.5 28C34 24 36 21 39 19 47 17 60 17 69 23L69 28C58 22.5 43 22.5 32.5 28Z"
              fill={navy.base}
            />
          </Flat>
          <path d="M31 36C42 31 58 31 69 36" />
          <circle cx="77" cy="13" r="5" fill={navy.light} />
          <Eyes />
          <Brows d="M38 41 45 40M55 40 62 41" color={HAIR.red.dark} />
          <Flat fill={HAIR.red.base}>
            {[
              [36, 53],
              [40, 55],
              [37.5, 57.5],
              [60, 55],
              [64, 53],
              [62.5, 57.5],
            ].map(([x, y]) => (
              <circle key={`${x}`} cx={x} cy={y} r="1.15" />
            ))}
          </Flat>
          <Nose skin={SKIN.pale} />
          <Grin />
        </Drawn>
      );
    default:
      return (
        <Drawn>
          <circle cx="50" cy="17" r="9" fill={HAIR.grey.base} />
          <Coat color={tones('#7d4b6b')}>
            <path d="M30 80C38 92 62 92 70 80L75 83C68 101 32 101 25 83Z" fill={cream.base} />
          </Coat>
          <Head skin={SKIN.rosy} />
          <path
            d="M31 44C31 27 40 20 50 20S69 27 69 44C66 34 60 30 50 30S34 34 31 44Z"
            fill={HAIR.grey.base}
          />
          <Flat>
            <path d="M34 34C37 26 43 22.5 49 21.5 43 25 40 28 38 32Z" fill={HAIR.grey.light} />
          </Flat>
          <Eyes />
          <g strokeWidth="4.8">
            <circle cx="41" cy="47" r="7.8" />
            <circle cx="59" cy="47" r="7.8" />
          </g>
          <g stroke={gold.base} strokeWidth="2.2">
            <circle cx="41" cy="47" r="7.8" />
            <circle cx="59" cy="47" r="7.8" />
            <path d="M49 46Q50 45 51 46" />
          </g>
          <Brows d="M36 37Q41 34.5 46 37M54 37Q59 34.5 64 37" color={HAIR.grey.dark} />
          <Nose skin={SKIN.rosy} />
          <Smile d="M43 61Q50 66 57 61" />
          <path d="M39.5 58.5Q38 61 39.5 63M60.5 58.5Q62 61 60.5 63" strokeWidth="1.4" />
        </Drawn>
      );
  }
}

// --- The captains -------------------------------------------------------------------------

export function TigressArt() {
  const fur = tones('#e08a2e');
  return (
    <Drawn>
      <path
        d="M50 18C28 16 18 34 22 50 14 58 20 74 32 74H68C80 74 86 58 78 50 82 34 72 16 50 18Z"
        fill={HAIR.black.base}
      />
      <Flat>
        <path
          d="M27 40C28 30 34 24 42 21 34 28 31 36 31 46Z"
          fill={HAIR.black.light}
          opacity="0.6"
        />
      </Flat>
      <Coat color={fur}>
        <Flat fill={COLORS.ink}>
          <path d="M13 95C20 93 25 95 29 99 23 97 18 98 12.5 100ZM20 86C26 86 30 89 33 93 28 90 23 89.5 18 90ZM87 95C80 93 75 95 71 99 77 97 82 98 87.5 100ZM80 86C74 86 70 89 67 93 72 90 77 89.5 82 90ZM29 81C34 83 36 86 37 90 34 86 30 84.5 26 84ZM71 81C66 83 64 86 63 90 66 86 70 84.5 74 84Z" />
        </Flat>
        <path d="M40 77 50 95 60 77 65 80 53 106H47L35 80Z" fill={cream.base} />
      </Coat>
      <Head skin={SKIN.tan} ears={false} />
      <path
        d="M32 45C34 38 42 38 46 32 54 38 64 36 68 45 71 32 62 24 50 24S29 32 32 45Z"
        fill={HAIR.black.base}
      />
      <path d="M22 27C30 10 70 10 78 27 68 24 60 31 50 31S32 24 22 27Z" fill={red.base} />
      <Flat>
        <path d="M27 23C33 15 42 13.5 50 13.5 42 16 37 19 33 23.5Z" fill={red.light} />
      </Flat>
      <path d="M23 27C32 24 40 31 50 31S68 24 77 27" stroke={gold.base} strokeWidth="2.4" />
      <circle cx="50" cy="21" r="4.2" fill={gold.base} strokeWidth="1.8" />
      <Eyes y={48} />
      <path d="M36.5 46.5Q41 42 46.5 46M53.5 46Q59 42 63.5 46.5" strokeWidth="2.2" />
      <Brows d="M36 41 45 38.5M55 38.5 64 41" />
      <Nose skin={SKIN.tan} />
      <path
        d="M43 60C46 58.5 48 58.5 50 59.5 53 58.5 56 58 59 57.5 57 63 54 64.5 50 64.5S44 63 43 60Z"
        fill={red.base}
        strokeWidth="1.8"
      />
      <Hoop x={30} y={59} />
      <Hoop x={70} y={59} />
    </Drawn>
  );
}

export function LordArt({ wheel = true }: { wheel?: boolean }) {
  const cloak = tones('#2a8a78');
  const hat = tones('#2f2a3d');
  const oak = tones('#96602f');
  return (
    <Drawn>
      {wheel && (
        <g fill={oak.light}>
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45} 50 52)`}>
              <path d="M48.6 52V14H51.4V52Z" strokeWidth="1.8" />
              <path d="M47.5 5C47-2 48 -5 50-5S53-2 52.5 5L51.5 11H48.5Z" strokeWidth="1.8" />
            </g>
          ))}
          <circle cx="50" cy="52" r="36" fill="none" strokeWidth="10" />
          <circle cx="50" cy="52" r="36" fill="none" stroke={oak.base} strokeWidth="5.8" />
          <path d="M18 38A34.5 34.5 0 0 1 42 18.5" stroke={oak.light} strokeWidth="2" />
        </g>
      )}
      <Coat color={cloak}>
        <path
          d="M33 78C28 88 28 97 30 106H42L48 88ZM67 78C72 88 72 97 70 106H58L52 88Z"
          fill={cloak.light}
        />
        <path d="M40 77 50 90 60 77 58 106H42Z" fill={red.base} />
        <circle cx="50" cy="90" r="4.4" fill={gold.base} />
      </Coat>
      <path
        d="M31 38C25 52 27 66 34 74L42 44ZM69 38C75 52 73 66 66 74L58 44Z"
        fill={HAIR.brown.base}
      />
      <Head skin={SKIN.rosy} ears={false} />
      <path
        d="M50 58C42 55 36 60 31 52 31 70 41 74 50 86 59 74 69 70 69 52 64 60 58 55 50 58Z"
        fill={HAIR.brown.base}
      />
      <Flat>
        <path d="M35 60C37 68 43 71 48 78 41 74 36 70 35 60Z" fill={HAIR.brown.light} />
      </Flat>
      <path d="M44 63Q50 68 56 63" stroke={SKIN.pale.light} strokeWidth="2.6" />
      <path
        d="M50 57C45 53 39 56 35 53 38 61 46 61 50 58.5 54 61 62 61 65 53 61 56 55 53 50 57Z"
        fill={HAIR.brown.dark}
      />
      <Nose skin={SKIN.rosy} big />
      <Eyes y={46} />
      <Brows d="M36 40.5 46 41.5M54 41.5 64 40.5" color={HAIR.brown.dark} width={3.4} />
      <path d="M31 32C32 14 40 8 50 8S68 14 69 32Z" fill={hat.base} />
      <path
        d="M6 33C20 25 34 24 50 24S80 25 94 33C84 42 68 38 50 37 32 38 16 42 6 33Z"
        fill={hat.base}
      />
      <Flat>
        <path d="M34 23C36 15 41 11 48 9.5 43 13 41 18 40 23Z" fill={hat.light} />
        <path d="M58 26C71 27 82 29 91 33 82 39 70 37 56 35.5Z" fill={hat.dark} />
      </Flat>
      <path d="M32 26.5C42 24 58 24 68 26.5" stroke={gold.base} strokeWidth="4" />
      <path
        d="M62 25C66 10 80 2 95 7 90 9 92 12 87 13 90 16 84 18 80 18 82 22 72 26 62 27Z"
        fill={cream.light}
      />
      <path d="M64 25C70 16 78 11 87 9" stroke={cream.dark} strokeWidth="1.6" />
    </Drawn>
  );
}

// --- The bot crew -------------------------------------------------------------------------

export function CrewArt({ who }: { who: CharacterId }) {
  switch (who) {
    case 'marlowe':
      return (
        <Drawn>
          <Coat color={navy}>
            <path d="M34 79C40 92 60 92 66 79L72 82C66 101 34 101 28 82Z" fill={navy.light} />
          </Coat>
          <ellipse cx="27" cy="50" rx="4.5" ry="6" fill={SKIN.rosy.base} />
          <ellipse cx="73" cy="50" rx="4.5" ry="6" fill={SKIN.rosy.dark} />
          <path
            d="M50 24C66 24 73 35 73 48S66 74 50 74 27 61 27 48 34 24 50 24Z"
            fill={SKIN.rosy.base}
          />
          <Flat>
            <path
              d="M60 27C68 32 71.8 39 71.8 48 71.8 54 70 60 67 64L62 56C66 46 65 35 60 27Z"
              fill={SKIN.rosy.dark}
              opacity="0.6"
            />
          </Flat>
          <path
            d="M27 50C22 56 24 62 25 65 22 71 26 76 29 78 29 84 35 87 39 87 42 92 47 93 50 90 53 93 58 92 61 87 65 87 71 84 71 78 74 76 78 71 75 65 76 62 78 56 73 50 71 58 64 61 58 60H42C36 61 29 58 27 50Z"
            fill={HAIR.white.base}
          />
          <Flat>
            <path
              d="M73.5 55C71 60 66 62.5 61 62.5 66 70 64 80 58 87.5 63 87 69 83 69.5 77.5 74 75 75.5 70 73.5 65 75 62 75.5 58 73.5 55Z"
              fill={HAIR.white.dark}
              opacity="0.55"
            />
          </Flat>
          <path d="M35 72Q35 78 39 81M65 72Q65 78 61 81M50 78V84" strokeWidth="1.6" />
          <path d="M43 70Q50 65.5 57 70" strokeWidth="2.6" />
          <path
            d="M50 58C44 53 34 56 30 63 36 67 45 67 50 62 55 67 64 67 70 63 66 56 56 53 50 58Z"
            fill={HAIR.white.light}
          />
          <Cheeks y={54} />
          <Eyes y={48} />
          <path
            d="M34 41C38 38 44 40 47.5 44L45 46C41 44 38 44 34 45ZM66 41C62 38 56 40 52.5 44L55 46C59 44 62 44 66 45Z"
            fill={HAIR.white.base}
            strokeWidth="1.7"
          />
          <Nose skin={tones('#dd8f70')} big />
          <path d="M27 36C24 18 36 9 50 9S76 18 73 36C60 31 40 31 27 36Z" fill={knit.base} />
          <Flat>
            <path d="M30 31C29 20 37 13 46 11.5 38 16 36 23 36.5 30Z" fill={knit.light} />
          </Flat>
          <path d="M38 13 35 30M50 9V29M62 13 65 30" strokeWidth="1.5" />
          <path
            d="M25 38C28 29 72 29 75 38 74 44 69 41 50 38 31 41 26 44 25 38Z"
            fill={knit.light}
          />
        </Drawn>
      );
    case 'ines':
      return (
        <Drawn>
          <path d="M30 36C20 48 22 70 30 80H70C78 70 80 48 70 36Z" fill={HAIR.red.base} />
          <Flat>
            <path d="M28 44C24 54 25 66 30 74 30 62 30 52 34 42Z" fill={HAIR.red.light} />
          </Flat>
          <Coat color={tones('#8e2433')}>
            <path d="M34 80 40 68 50 84 60 68 66 80 52 106H48Z" fill={cream.base} />
            <path d="M22 90H34M20 98H33M66 90H78M67 98H80" stroke={gold.base} strokeWidth="2.6" />
          </Coat>
          <Head skin={SKIN.pale} ears={false} />
          <path
            d="M32 46C33 37 40 38 45 30 53 38 64 36 68 46 71 32 62 23 50 23S29 32 32 46Z"
            fill={HAIR.red.base}
          />
          <path
            d="M16 31C30 21 38 26 50 25S72 18 86 23C80 34 66 36 50 35S26 38 16 31Z"
            fill={tones('#3a2a3c').base}
          />
          <path
            d="M34 27C36 14 42 9 51 9S64 13 66 24C56 28 44 29 34 27Z"
            fill={tones('#3a2a3c').base}
          />
          <path d="M34 26C44 28.5 56 28 66 23.5" stroke={red.base} strokeWidth="3.6" />
          <path d="M37 25C24 22 18 12 22 3 27 8 31 6 33 11 37 11 39 17 39 24Z" fill={red.base} />
          <Eyes y={48} />
          <path d="M36.5 46.5Q41 42.5 46.5 46M53.5 46Q59 42.5 63.5 46.5" strokeWidth="2.2" />
          <Brows d="M37 42 46 40M54 38.5Q59 35 64 38.5" color={HAIR.red.dark} />
          <Nose skin={SKIN.pale} />
          <path d="M43 61Q52 63 59 57.5" />
          <Flat>
            <circle cx="61.5" cy="60" r="1.2" fill={COLORS.ink} />
          </Flat>
        </Drawn>
      );
    case 'finch':
      return (
        <Drawn>
          <Coat color={tones('#d8a13a')}>
            <path d="M42 78 50 86 58 78 62 80 54 106H46L38 80Z" fill={navy.base} />
          </Coat>
          <path d="M43 62V82H57V62Z" fill={SKIN.pale.dark} />
          <ellipse cx="33" cy="49" rx="4.5" ry="5.5" fill={SKIN.pale.base} />
          <ellipse cx="67" cy="49" rx="4.5" ry="5.5" fill={SKIN.pale.dark} />
          <path
            d="M50 22C61 22 66 32 65 45S59 73 50 73 36 58 35 45 39 22 50 22Z"
            fill={SKIN.pale.base}
          />
          <Flat>
            <path
              d="M57 24C64 29 65 37 64 45 63 59 58 71 51 72 57 66 59.5 57 60 46 60 37 60 30 57 24Z"
              fill={SKIN.pale.dark}
              opacity="0.6"
            />
          </Flat>
          <path
            d="M34 43C36 35 41 40 44 33 50 38 58 34 66 42 68 30 60 24 50 24S32 30 34 43Z"
            fill={tones('#c79a55').base}
          />
          <path
            d="M27 36C30 30 35 32 36 27 36 16 42 11 50 11S64 16 64 27C65 32 70 30 73 36 62 31 38 31 27 36Z"
            fill={tones('#d8a13a').base}
          />
          <Flat>
            <path d="M38 27C38 19 42 14.5 48 13 44 17 43 22 43 27Z" fill={tones('#d8a13a').light} />
          </Flat>
          <Eyes y={48} wide />
          <Brows d="M36 41Q39 37.5 44 38M56 38Q61 37.5 64 41" color={tones('#c79a55').dark} />
          <Nose skin={SKIN.pale} />
          <path d="M43 65Q46 61.5 49 64.5 52 67 57 63" />
          <Flat>
            <path
              d="M69 33C72 38 73 40 70.5 42 67.5 42 67 39 69 33Z"
              fill="#9fd4dd"
              stroke={COLORS.ink}
              strokeWidth="1.4"
            />
          </Flat>
        </Drawn>
      );
    case 'quill':
      return (
        <Drawn>
          <Coat color={tones('#3a3646')}>
            <path d="M40 77 50 82 60 77 63 84 55 88 57 106H43L45 88 37 84Z" fill="#fbf3df" />
            <path d="M44 84C47 87 53 87 56 84" strokeWidth="1.6" />
          </Coat>
          <Head skin={SKIN.brown} />
          <path
            d="M31 46C29 30 36 19 52 19 64 19 71 28 69 46 66 38 66 34 62 31 52 34 42 33 37 28 35 34 34 38 31 46Z"
            fill={HAIR.black.base}
          />
          <Flat>
            <path
              d="M34 34C36 26 42 21.5 50 21 44 24 40 27 38 29Z"
              fill={HAIR.black.light}
              opacity="0.7"
            />
            <path
              d="M31.5 45C31.5 41 32.5 38 34 35L35.5 44ZM68.5 45C68.5 41 67.5 38 66 35L64.5 44Z"
              fill={HAIR.grey.base}
            />
          </Flat>
          <path d="M70 44C80 34 84 20 82 6 74 12 68 26 67 42Z" fill={cream.light} />
          <path d="M68 46C71 34 75 22 81 9" stroke={COLORS.ink} strokeWidth="1.5" />
          <Eyes />
          <circle cx="58.5" cy="47" r="7.4" stroke={gold.base} strokeWidth="2.6" />
          <path d="M65 51C67 60 66 68 63 77" stroke={gold.base} strokeWidth="1.6" />
          <Brows d="M37 41 46 41M54 37.5Q59 35 64 37" />
          <Nose skin={SKIN.brown} />
          <path d="M44 62H56" />
          <path
            d="M50 57.5C46 57 43 58.5 41 60.5 45 60.5 48 60 50 59 52 60 55 60.5 59 60.5 57 58.5 54 57 50 57.5Z"
            fill={HAIR.black.base}
            strokeWidth="1.2"
          />
        </Drawn>
      );
    case 'pip':
      return (
        <Drawn>
          <Coat color={tones('#cf5a35')}>
            <path d="M38 78 50 92 62 78 67 80 50 100 33 80Z" fill={cream.base} />
          </Coat>
          <g fill={HAIR.black.base}>
            {[
              [27, 46],
              [26, 37],
              [73, 46],
              [74, 37],
              [31, 54],
              [69, 54],
            ].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="7" />
            ))}
          </g>
          <path d="M44 66V82H56V66Z" fill={SKIN.deep.dark} />
          <path
            d="M50 26C64 26 71 36 71 49S62 72 50 72 29 62 29 49 36 26 50 26Z"
            fill={SKIN.brown.base}
          />
          <Flat>
            <path
              d="M60 28C68 32 70 40 70 49 70 61 62 71 51 71 60 67 64 59 64 49 64 40 63 33 60 28Z"
              fill={SKIN.brown.dark}
              opacity="0.6"
            />
          </Flat>
          <path d="M24 34C20 16 36 6 54 9 72 9 82 20 77 33 62 27 40 28 24 34Z" fill={teal.base} />
          <Flat>
            <path d="M28 30C26 19 36 11 48 10.5 38 15 34 21 34 28Z" fill={teal.light} />
          </Flat>
          <path
            d="M23 35C38 27 62 26 78 33 80 39 74 41 70 39 56 34 42 35 30 41 25 42 22 39 23 35Z"
            fill={teal.dark}
          />
          <circle cx="52" cy="20" r="4.6" fill={gold.base} strokeWidth="1.8" />
          <Eyes y={50} />
          <Brows d="M37 43Q41 40 46 42.5M54 42.5Q59 40 63 43" />
          <Cheeks y={58} />
          <path d="M50 53C52 55 52 57 49 57" strokeWidth="2" />
          <path d="M40 60C46 62 54 62 60 60 59 68 55 70 50 70S41 68 40 60Z" fill="#5c1f1a" />
          <Flat>
            <path
              d="M42.5 61.8 48.5 62.5V65.5L43.5 64.8ZM51.5 62.5 57.5 61.8 56.5 64.8 51.5 65.5Z"
              fill="#fffaf0"
            />
          </Flat>
        </Drawn>
      );
    case 'vance':
      return (
        <Drawn>
          <path d="M31 38C24 50 26 64 33 72H67C74 64 76 50 69 38Z" fill={HAIR.black.base} />
          <Coat color={tones('#3a2f45')}>
            <path d="M36 78 50 98 64 78 60 76C55 82 45 82 40 76Z" fill={SKIN.pale.base} />
          </Coat>
          <Head skin={SKIN.pale} ears={false} />
          <path d="M43 73C47 76 53 76 57 73V78C53 81 47 81 43 78Z" fill={COLORS.ink} />
          <circle cx="50" cy="80" r="3.2" fill={red.base} strokeWidth="1.6" />
          <path
            d="M32 48C31 38 38 36 46 28 54 34 66 36 68 48 72 32 62 22 50 22S28 32 32 48Z"
            fill={HAIR.black.base}
          />
          <path
            d="M46 28C40 33 35 36 33 44 31 36 36 28 46 25Z"
            fill={HAIR.white.base}
            strokeWidth="1.4"
          />
          <path d="M20 27C34 16 66 16 80 27 66 33 34 33 20 27Z" fill={tones('#3a2f45').base} />
          <path
            d="M37 22C38 12 44 8 51 8S63 12 64 22C56 25 45 25 37 22Z"
            fill={tones('#3a2f45').base}
          />
          <path d="M37 21C45 24 56 24 64 21" stroke={tones('#7b4a8c').base} strokeWidth="3.4" />
          <Flat>
            <path
              d="M25 29C40 33 60 33 75 29 75 35 73 40 70 43 58 39 42 39 30 43 27 40 25 35 25 29Z"
              fill="#241b2e"
              opacity="0.4"
            />
          </Flat>
          <path
            d="M30 43C42 39 58 39 70 43M34 32 42 40M46 33 54 39M58 33 65 41M66 32 58 40M54 33 46 39M42 33 35 41"
            stroke="#241b2e"
            strokeWidth="1"
          />
          <Eyes y={47} />
          <path d="M36 45.5H47M53 45.5H64" strokeWidth="2.8" />
          <Brows d="M36 39Q41 36 47 39M53 39Q59 36 64 39" width={2} />
          <Nose skin={SKIN.pale} />
          <path
            d="M43 61C46 59 48 59.5 50 60 52 59.5 54 59 58 59.5 56 64 53 65 50 65S45 64 43 61Z"
            fill={red.dark}
            strokeWidth="1.6"
          />
        </Drawn>
      );
    case 'tobias':
      return (
        <Drawn>
          <path d="M4 106C4 88 20 79 38 77H62C80 79 96 88 96 106Z" fill={tones('#7fa3a8').base} />
          <Flat>
            <path
              d="M66 79C82 83 94.8 90 94.8 106H72C76 96 74 86 66 79Z"
              fill={tones('#7fa3a8').dark}
            />
          </Flat>
          <path d="M30 82 34 106H66L70 82C60 90 40 90 30 82Z" fill="#fbf3df" />
          <ellipse cx="26" cy="50" rx="4" ry="5.5" fill={SKIN.rosy.base} />
          <ellipse cx="74" cy="50" rx="4" ry="5.5" fill={SKIN.rosy.dark} />
          <path
            d="M50 24C67 24 75 36 75 50S65 78 50 78 25 64 25 50 33 24 50 24Z"
            fill={SKIN.rosy.base}
          />
          <Flat>
            <path
              d="M61 27C70 32 74 40 74 50 74 64 64 77 51 77 62 72 67 62 67 50 67 41 65 33 61 27Z"
              fill={SKIN.rosy.dark}
              opacity="0.6"
            />
          </Flat>
          <path
            d="M26 50C24 74 38 86 50 86S76 74 74 50C70 60 62 59 50 58S30 60 26 50Z"
            fill={HAIR.brown.base}
          />
          <Flat>
            <path d="M30 62C32 72 40 80 48 82 36 81 30 72 30 62Z" fill={HAIR.brown.light} />
          </Flat>
          <path d="M40 64C46 66 54 66 60 64 59 71 55 73 50 73S41 71 40 64Z" fill="#5c1f1a" />
          <path
            d="M50 61C44 57 38 60 34 57 37 65 46 65 50 62.5 54 65 63 65 66 57 62 60 56 57 50 61Z"
            fill={HAIR.brown.dark}
          />
          <Cheeks y={54} />
          <path d="M36.5 48Q41 43 45.5 48M54.5 48Q59 43 63.5 48" strokeWidth="2.8" />
          <Brows d="M34 41Q40 37 46 40M54 40Q60 37 66 41" color={HAIR.brown.dark} width={3.6} />
          <Nose skin={tones('#e39a78')} big />
          <path
            d="M29 34C16 32 17 14 31 15 34 3 48 2 52 8 60 1 73 6 71 16 84 16 83 33 71 34V40C58 34 42 34 29 40Z"
            fill="#fbf3df"
          />
          <Flat>
            <path
              d="M70 18C80 19 80 31 70 32.8V37C66 35.5 62 34.8 58 34.3 64 30 68 24 70 18Z"
              fill={cream.dark}
              opacity="0.55"
            />
          </Flat>
          <path d="M40 22V30M52 20V29M62 22V31" strokeWidth="1.5" />
        </Drawn>
      );
  }
}

/** The third hand at a two-seat table. */
export function GhostArt() {
  const mist = tones('#bcd6d4');
  return (
    <Drawn>
      <path
        d="M22 98C24 84 20 74 22 54 24 30 36 18 50 18S76 30 78 54C80 74 76 84 78 98 70 90 66 98 60 98S54 90 50 90 44 98 38 98 28 90 22 98Z"
        fill={mist.base}
      />
      <Flat>
        <path d="M26 74C24 50 30 30 44 23 36 34 34 50 35 72Z" fill={mist.light} />
        <path
          d="M68 28C78 42 77 66 75 92 70 88 67 90 64 94 70 74 72 50 68 28Z"
          fill={mist.dark}
          opacity="0.5"
        />
      </Flat>
      <path
        d="M22 34C28 28 36 30 50 29S72 28 78 34C70 38 64 36 50 36S30 38 22 34Z"
        fill={COLORS.jolly}
      />
      <path d="M34 32C34 18 42 12 50 12S66 18 66 32C56 34 44 34 34 32Z" fill={COLORS.jolly} />
      <Flat fill={COLORS.ink}>
        <ellipse cx="41" cy="50" rx="4" ry="5.5" />
        <ellipse cx="59" cy="50" rx="4" ry="5.5" />
        <ellipse cx="50" cy="65" rx="4" ry="5" />
      </Flat>
    </Drawn>
  );
}
