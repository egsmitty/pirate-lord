import type { AvatarId } from '@pirate/server/protocol';
import { COLORS, Drawn, Flat, tones } from './ink';

/** The faces people can pick for themselves, on the same 100 x 100 square as the crew. */
export const AVATAR_NAMES: Record<AvatarId, string> = {
  parrot: 'Parrot',
  crab: 'Crab',
  octopus: 'Octopus',
  whale: 'Whale',
  turtle: 'Turtle',
  cat: 'Ship’s cat',
  monkey: 'Monkey',
  gull: 'Seagull',
  shark: 'Shark',
  penguin: 'Penguin',
  puffer: 'Pufferfish',
  dog: 'Ship’s dog',
};
export const AVATAR_BACKDROPS: Record<AvatarId, string> = {
  parrot: '#f2c56b',
  crab: '#9fd0cf',
  octopus: '#f0cfa0',
  whale: '#f3dca8',
  turtle: '#e9b48a',
  cat: '#a9cfb4',
  monkey: '#8fc0c9',
  gull: '#e89a7c',
  shark: '#f2b8a0',
  penguin: '#b9dbe6',
  puffer: '#7fbcc4',
  dog: '#c3b1dc',
};

const red = tones('#c8452e');
const green = tones('#3b9a63');
const purple = tones('#8a56a8');
const blue = tones('#3f7fa0');
const orange = tones('#d98b3d');
const brown = tones('#8a5a38');
const gold = tones(COLORS.brass);
const white = tones('#f4eee0');
const sand = tones('#edc79a');
const steel = tones('#7b93a3');
const navy = tones('#34435c');
const yellow = tones('#efc34a');

const Eye = ({ x, y, r = 5.5 }: { x: number; y: number; r?: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#fffaf0" strokeWidth="2" />
    <Flat>
      <circle cx={x + 0.6} cy={y + 0.4} r={r * 0.52} fill={COLORS.ink} />
      <circle cx={x - 0.8} cy={y - 1.2} r={r * 0.18} fill="#fff" />
    </Flat>
  </>
);

export function AnimalArt({ who }: { who: AvatarId }) {
  switch (who) {
    case 'parrot':
      return (
        <Drawn>
          <path
            d="M46 22C40 8 30 6 24 10 32 12 34 18 36 26ZM52 20C52 8 44 2 38 3 43 8 44 14 45 22Z"
            fill={gold.base}
          />
          <path
            d="M16 106C10 78 16 44 32 28 46 14 68 18 74 36 80 54 70 66 74 80 76 90 78 98 78 106Z"
            fill={red.base}
          />
          <Flat>
            <path
              d="M19 100C15 74 20 46 34 31 40 25 48 23 54 24 36 34 28 60 32 100Z"
              fill={red.light}
            />
          </Flat>
          <path d="M16 106C14 88 20 74 32 68 46 78 46 94 42 106Z" fill={blue.base} />
          <path d="M20 90C28 86 34 86 43 90M18 99C26 95 35 95 43 99" strokeWidth="1.8" />
          <path
            d="M48 34C58 28 72 32 74 42 74 52 64 58 54 56 44 52 40 40 48 34Z"
            fill={white.base}
          />
          <Eye x={55} y={43} />
          <path
            d="M66 34C82 30 92 42 90 56 89 62 85 66 82 68 80 60 74 56 66 56 62 50 62 40 66 34Z"
            fill={gold.base}
          />
          <Flat>
            <path
              d="M88.8 50C89.5 57 86 62 82.5 65.5 80 59 75 55 68 54.5 77 54 84 53 88.8 50Z"
              fill={gold.dark}
            />
          </Flat>
        </Drawn>
      );
    case 'crab':
      return (
        <Drawn>
          <path d="M22 70 10 78M24 78 14 90M78 70 90 78M76 78 86 90" strokeWidth="6" />
          <path
            d="M22 70 10 78M24 78 14 90M78 70 90 78M76 78 86 90"
            stroke={red.dark}
            strokeWidth="2.4"
          />
          <path d="M24 60C16 56 14 48 17 42M76 60C84 56 86 48 83 42" strokeWidth="7.5" />
          <path
            d="M24 60C16 56 14 48 17 42M76 60C84 56 86 48 83 42"
            stroke={red.base}
            strokeWidth="3.4"
          />
          <path
            d="M16 44C4 38 4 20 16 14 16 22 19 24 21 28 25 25 28 22 28 16 38 26 32 42 16 44Z"
            fill={red.base}
          />
          <path
            d="M84 44C96 38 96 20 84 14 84 22 81 24 79 28 75 25 72 22 72 16 62 26 68 42 84 44Z"
            fill={red.base}
          />
          <path d="M42 50V34M58 50V34" strokeWidth="7" />
          <path d="M42 50V34M58 50V34" stroke={red.base} strokeWidth="3" />
          <path d="M18 66C18 50 34 44 50 44S82 50 82 66 68 88 50 88 18 82 18 66Z" fill={red.base} />
          <Flat>
            <path
              d="M22 64C23 54 34 48 46 47 34 52 29 60 30 72 25 71 22 68 22 64Z"
              fill={red.light}
            />
            <path
              d="M80.8 66C80.8 80 68 86.8 50 86.8 66 84 74 76 75 58 79 60 80.8 63 80.8 66Z"
              fill={red.dark}
            />
          </Flat>
          <Eye x={42} y={32} r={6.5} />
          <Eye x={58} y={32} r={6.5} />
          <path d="M38 68Q50 79 62 68" />
        </Drawn>
      );
    case 'octopus':
      return (
        <Drawn>
          <path
            d="M28 66C22 84 6 80 8 94 18 100 34 92 38 78ZM72 66C78 84 94 80 92 94 82 100 66 92 62 78ZM36 72C34 90 22 94 28 104H46L48 76ZM64 72C66 90 78 94 72 104H54L52 76Z"
            fill={purple.base}
          />
          <path
            d="M50 14C74 14 82 32 80 48 78 64 74 80 50 80S22 64 20 48C18 32 26 14 50 14Z"
            fill={purple.base}
          />
          <Flat>
            <path
              d="M24 46C23 32 30 20 44 17 34 25 31 38 33 54 27 54 24.5 51 24 46Z"
              fill={purple.light}
            />
            <path
              d="M68 20C78 28 80 38 78.8 48 77 64 72 78 52 78.8 68 74 74 46 68 20Z"
              fill={purple.dark}
              opacity="0.7"
            />
            {[
              [17, 90],
              [26, 88],
              [83, 90],
              [74, 88],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="2" fill={purple.light} />
            ))}
          </Flat>
          <Eye x={39} y={50} r={7.5} />
          <Eye x={61} y={50} r={7.5} />
          <path d="M43 65Q50 71 57 65" />
        </Drawn>
      );
    case 'whale':
      return (
        <Drawn>
          <path
            d="M46 24C46 14 38 10 32 13M50 24V8M54 24C54 14 62 10 68 13"
            stroke={blue.dark}
            strokeWidth="3"
          />
          <path
            d="M8 60C10 38 30 26 52 28 74 30 80 46 82 54 86 50 86 42 82 34 90 34 94 38 95 44 97 40 100 38 104 38 103 52 98 62 90 70 82 84 66 90 48 90 24 90 6 80 8 60Z"
            fill={blue.base}
          />
          <Flat>
            <path
              d="M13 56C16 42 32 32 48 31 32 37 24 46 23 60 18 60 14 59 13 56Z"
              fill={blue.light}
            />
          </Flat>
          <path d="M9 66C20 72 36 73 50 69 58 76 60 84 58 89 34 93 10 86 9 66Z" fill={white.base} />
          <path d="M22 72 24 85M34 73 35 89M46 71 47 89" strokeWidth="1.6" />
          <Eye x={38} y={56} r={5} />
          <path d="M60 68C70 66 74 74 72 82 64 82 58 76 60 68Z" fill={blue.dark} />
        </Drawn>
      );
    case 'turtle':
      return (
        <Drawn>
          <path d="M8 106C8 78 26 62 50 62S92 78 92 106Z" fill={brown.base} />
          <Flat>
            <path d="M12 102C13 82 26 68 42 65 30 74 25 86 25 102Z" fill={brown.light} />
          </Flat>
          <path
            d="M50 62V106M50 74 30 86 26 106M50 74 70 86 74 106M30 86 14 82M70 86 86 82"
            strokeWidth="1.8"
          />
          <path d="M34 60C34 74 40 80 50 80S66 74 66 60Z" fill={green.dark} />
          <path
            d="M50 14C68 14 76 28 75 42 74 58 64 68 50 68S26 58 25 42C24 28 32 14 50 14Z"
            fill={green.base}
          />
          <Flat>
            <path
              d="M29 40C29 28 36 19 46 17 38 24 36 34 37 48 32 48 29 45 29 40Z"
              fill={green.light}
            />
            <path
              d="M66 21C74 29 74.5 36 73.8 42 73 56 64 66 52 66.8 66 60 70 40 66 21Z"
              fill={green.dark}
            />
          </Flat>
          <Eye x={39} y={39} r={6.5} />
          <Eye x={61} y={39} r={6.5} />
          <path d="M37 54Q50 64 63 54M46 48V49M54 48V49" />
          <path d="M26 30C38 20 62 20 74 30 74 22 66 12 50 12S26 22 26 30Z" fill={red.base} />
        </Drawn>
      );
    case 'cat':
      return (
        <Drawn>
          <path d="M20 106C18 88 30 76 50 76S82 88 80 106Z" fill={orange.base} />
          <path d="M22 50 18 16C28 18 36 24 40 30H60C64 24 72 18 82 16L78 50Z" fill={orange.base} />
          <Flat>
            <path d="M23 24C29 27 33 31 35 35L26 44Z" fill={sand.base} />
            <path d="M77 24C71 27 67 31 65 35L74 44Z" fill={orange.dark} />
          </Flat>
          <path
            d="M50 28C70 28 80 40 80 54S68 82 50 82 20 68 20 54 30 28 50 28Z"
            fill={orange.base}
          />
          <Flat>
            <path
              d="M24 52C25 42 32 34 42 31 34 38 31 46 32 60 27 60 24 57 24 52Z"
              fill={orange.light}
            />
            <path
              d="M44 29 47 41 50 29ZM52 29 55 41 58 30ZM21.5 58 32 58 22 62ZM78.5 58 68 58 78 62Z"
              fill={orange.dark}
            />
          </Flat>
          <path
            d="M36 66C36 60 42 58 50 60 58 58 64 60 64 66S58 76 50 76 36 74 36 66Z"
            fill={white.base}
            strokeWidth="1.8"
          />
          <Eye x={37} y={51} r={6} />
          <path d="M55 46C60 44 68 46 70 50 69 57 65 59 61 58S55 53 55 46Z" fill={COLORS.ink} />
          <path d="M26 36 74 53" strokeWidth="2.6" />
          <path d="M46 61H54L50 65.5Z" fill={red.base} strokeWidth="1.6" />
          <path
            d="M50 66C50 71 44 71 43 69M50 66C50 71 56 71 57 69M14 62 30 65M14 72 30 69M86 62 70 65M86 72 70 69"
            strokeWidth="1.7"
          />
        </Drawn>
      );
    case 'monkey':
      return (
        <Drawn>
          <path d="M20 106C20 90 32 80 50 80S80 90 80 106Z" fill={brown.base} />
          <circle cx="18" cy="52" r="11" fill={brown.base} />
          <circle cx="82" cy="52" r="11" fill={brown.dark} />
          <Flat>
            <circle cx="18" cy="52" r="6" fill={sand.base} />
            <circle cx="82" cy="52" r="6" fill={sand.dark} />
          </Flat>
          <path
            d="M50 20C72 20 80 36 80 52S68 86 50 86 20 68 20 52 28 20 50 20Z"
            fill={brown.base}
          />
          <path
            d="M50 42C44 34 28 36 28 50 28 58 34 60 34 66 34 76 40 81 50 81S66 76 66 66C66 60 72 58 72 50 72 36 56 34 50 42Z"
            fill={sand.base}
          />
          <Flat>
            <path
              d="M68 42C72 48 71 54 67 59 64 62 65 68 63 72 60 78 55 79.5 50 79.8 60 74 63 52 68 42Z"
              fill={sand.dark}
              opacity="0.6"
            />
          </Flat>
          <Eye x={40} y={50} />
          <Eye x={60} y={50} />
          <path d="M47 61V62M53 61V62M39 67Q50 79 61 67" />
          <path
            d="M22 36C28 32 40 35 50 35S72 32 78 36C76 18 64 10 50 10S24 18 22 36Z"
            fill={blue.base}
          />
          <path
            d="M20 36C32 30 68 30 80 36 82 43 74 43 50 40 26 43 18 43 20 36Z"
            fill={white.base}
          />
        </Drawn>
      );
    case 'gull':
      return (
        <Drawn>
          <path d="M14 106C12 80 24 66 34 58H68C80 68 88 84 86 106Z" fill={white.base} />
          <path
            d="M14 106C12 88 18 76 28 72 38 82 38 96 34 106ZM86 106C88 88 82 76 72 72 62 82 62 96 66 106Z"
            fill={tones('#8c9aa3').base}
          />
          <path
            d="M50 16C68 16 76 30 74 46 72 60 64 68 50 68S28 60 26 46C24 30 32 16 50 16Z"
            fill={white.base}
          />
          <Flat>
            <path
              d="M65 21C73 29 73.5 38 72.8 46 71 58 63 66 52 66.8 65 58 69 38 65 21Z"
              fill={white.dark}
              opacity="0.5"
            />
          </Flat>
          <Eye x={38} y={40} r={6} />
          <Eye x={62} y={40} r={6} />
          <path d="M31 33 44 36M69 33 56 36" strokeWidth="3" />
          <path
            d="M40 48C44 44 56 44 60 48 60 54 55 64 50 66 45 64 40 54 40 48Z"
            fill={gold.base}
          />
          <path d="M40 50C46 53 54 53 60 50" strokeWidth="1.8" />
          <Flat>
            <circle cx="50" cy="60" r="2.2" fill={red.base} />
          </Flat>
          <path
            d="M20 26C32 20 40 23 50 23S68 20 80 26C70 30 62 28 50 28S30 30 20 26Z"
            fill={COLORS.jolly}
          />
          <path d="M32 24C32 12 40 7 50 7S68 12 68 24C58 27 42 27 32 24Z" fill={COLORS.jolly} />
          <path d="M33 23C42 25.5 58 25.5 67 23" stroke={gold.base} strokeWidth="3" />
        </Drawn>
      );
    case 'shark':
      return (
        <Drawn>
          <path d="M58 26C58 14 64 6 74 3 72 14 76 24 82 34Z" fill={steel.dark} />
          <path d="M14 106C10 66 22 22 48 20 76 20 90 62 86 106Z" fill={steel.base} />
          <Flat>
            <path
              d="M17 98C15 66 25 28 45 22.5 34 36 28 54 28 74 22 80 18 88 17 98Z"
              fill={steel.light}
            />
          </Flat>
          <path d="M22 106C20 84 32 68 50 68S80 84 78 106Z" fill={white.base} />
          <Eye x={35} y={48} r={6} />
          <Eye x={64} y={48} r={6} />
          <path d="M27 40 42 43M72 40 57 43" strokeWidth="3" />
          <path d="M46 57V58M54 57V58" strokeWidth="3" />
          <path d="M28 72C38 66 62 66 72 72 70 88 60 94 50 94S30 88 28 72Z" fill={red.dark} />
          <Flat>
            <path
              d="M30 71.5 34 79 38.5 69.5 43.5 78.5 49 68.5 55 78.5 60.5 69.5 65.5 79 70 71.5 60 68 40 68Z"
              fill={white.base}
            />
            <path d="M39 88C45 82 55 82 61 88 56 93 44 93 39 88Z" fill={red.light} />
          </Flat>
          <path d="M28 72C38 66 62 66 72 72" />
          <path d="M80 66 87 63M82 73 89 71M82 80 89 80" strokeWidth="2" />
        </Drawn>
      );
    case 'penguin':
      return (
        <Drawn>
          <path d="M12 106C10 82 24 68 50 68S90 82 88 106Z" fill={navy.base} />
          <path d="M28 106C28 88 36 78 50 78S72 88 72 106Z" fill={white.base} />
          <path
            d="M50 14C70 14 79 29 79 46S68 77 50 77 21 63 21 46 30 14 50 14Z"
            fill={navy.base}
          />
          <Flat>
            <path d="M25 44C25 30 32 20 45 17 36 24 31 32 30 44Z" fill={navy.light} />
          </Flat>
          <path
            d="M50 38C46 29 30 29 28 44 27 60 38 71 50 71S73 60 72 44C70 29 54 29 50 38Z"
            fill={white.base}
          />
          <Flat>
            <circle cx="35" cy="57" r="4.5" fill={red.light} opacity="0.55" />
            <circle cx="65" cy="57" r="4.5" fill={red.light} opacity="0.55" />
          </Flat>
          <Eye x={39} y={46} r={5.5} />
          <Eye x={61} y={46} r={5.5} />
          <path d="M41 54C46 50 54 50 59 54 57 61 53 64 50 64S43 61 41 54Z" fill={orange.base} />
          <path d="M41 54.500C47 57.5 53 57.5 59 54.5" strokeWidth="1.8" />
          <path d="M62 80 74 104 84 98 72 76Z" fill={red.dark} />
          <path
            d="M24 68C32 76 68 76 76 68 81 72 81 78 77 82 64 90 36 90 23 82 19 78 19 72 24 68Z"
            fill={red.base}
          />
          <path d="M36 75 34 86M50 76V88M64 75 66 86" stroke={white.base} strokeWidth="3" />
        </Drawn>
      );
    case 'puffer':
      return (
        <Drawn>
          <path
            d="M50 4 56 18 68 9 70 23 84 19 81 33 95 35 87 47 98 55 86 61 93 73 79 74 80 88 67 84 62 97 50 88 38 97 33 84 20 88 21 74 7 73 14 61 2 55 13 47 5 35 19 33 16 19 30 23 32 9 44 18Z"
            fill={orange.base}
          />
          <path
            d="M50 16C72 16 86 32 86 53S72 88 50 88 14 74 14 53 28 16 50 16Z"
            fill={yellow.base}
          />
          <Flat>
            <path d="M18 50C18 34 28 22 44 19 32 28 26 38 25 54Z" fill={yellow.light} />
            <circle cx="50" cy="25" r="3.5" fill={orange.base} />
            <circle cx="38" cy="28" r="2.5" fill={orange.base} />
            <circle cx="62" cy="28" r="2.5" fill={orange.base} />
          </Flat>
          <path
            d="M18 64C30 58 70 58 82 64 77 79 65 86.5 50 86.500S23 79 18 64Z"
            fill={white.base}
          />
          <Eye x={33} y={46} r={8.5} />
          <Eye x={67} y={46} r={8.5} />
          <path d="M24 34 38 32M76 34 62 32" strokeWidth="3" />
          <path d="M41 62C44 57 56 57 59 62 60 70 55 73 50 73S40 70 41 62Z" fill={red.base} />
          <Flat>
            <ellipse cx="50" cy="65" rx="4.5" ry="3.5" fill={COLORS.ink} />
          </Flat>
        </Drawn>
      );
    case 'dog':
      return (
        <Drawn>
          <path d="M18 106C18 88 30 78 50 78S82 88 82 106Z" fill={white.base} />
          <path
            d="M50 18C70 18 78 32 78 48 78 70 66 86 50 86S22 70 22 48C22 32 30 18 50 18Z"
            fill={white.base}
          />
          <path
            d="M53 18.500C70 19 78 32 78 48 78 56 76 62 73 67 62 66 54 58 53 46 52 36 55 28 53 18.500Z"
            fill={brown.base}
          />
          <path d="M28 25C14 24 6 38 9 56 11 68 20 70 24 62 28 52 28 40 34 32Z" fill={brown.base} />
          <path
            d="M72 25C86 24 94 38 91 56 89 68 80 70 76 62 72 52 72 40 66 32Z"
            fill={brown.dark}
          />
          <Flat>
            <path d="M12 52C10 38 17 28 26 28 19 34 16 42 16 54Z" fill={brown.light} />
          </Flat>
          <Eye x={38} y={46} r={6} />
          <Eye x={62} y={46} r={6} />
          <path
            d="M50 54C60 54 67 60 67 67S60 78 50 78 33 74 33 67 40 54 50 54Z"
            fill={white.base}
            strokeWidth="1.8"
          />
          <path d="M45 71H55V80C55 87 45 87 45 80Z" fill={red.light} />
          <path d="M50 62V70M39 68C41 73 48 73 50 70 52 73 59 73 61 68" />
          <path d="M42 56C46 53 54 53 58 56 57 61 53 63 50 63S43 61 42 56Z" fill={COLORS.ink} />
          <path d="M24 32C36 25 64 25 76 32 75 18 65 10 50 10S25 18 24 32Z" fill={green.base} />
          <Flat>
            <circle cx="40" cy="20" r="2.2" fill={white.base} />
            <circle cx="52" cy="16" r="2.2" fill={white.base} />
            <circle cx="62" cy="22" r="2.2" fill={white.base} />
            <circle cx="50" cy="24" r="2" fill={white.base} />
          </Flat>
        </Drawn>
      );
  }
}
