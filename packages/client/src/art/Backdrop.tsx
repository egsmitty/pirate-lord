import { COLORS, tones } from './ink';

/**
 * The captain's table: planks, and on it a sea chart held down by brass corners, with
 * lantern light falling from the top left. Drawn once behind everything.
 */
export function Backdrop({ chart = true }: { chart?: boolean }) {
  const wood = tones(COLORS.wood);
  const sea = '#0f3d4c';
  const line = '#2f6474';
  const land = '#1c5050';
  return (
    <svg
      className="backdrop"
      viewBox="0 0 400 700"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <radialGradient id="lantern" cx="0.12" cy="0" r="1">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.2" />
          <stop offset="0.45" stopColor="#ffb75a" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.26" />
        </radialGradient>
        <pattern id="planks" width="400" height="116" patternUnits="userSpaceOnUse">
          <rect width="400" height="116" fill={wood.base} />
          <path d="M0 58H400V116H0Z" fill="#533520" />
          <path
            d="M0 1H400M0 59H400M150 1V58M310 59V116M60 59V116"
            stroke={COLORS.ink}
            strokeWidth="2.4"
          />
          <path
            d="M10 18Q80 12 140 20M20 40Q60 46 130 38M170 16Q260 26 390 14M200 42Q300 36 380 44M70 80Q180 72 300 82M90 100Q160 104 290 96M320 78Q360 72 398 80"
            stroke={wood.dark}
            strokeWidth="1.6"
            fill="none"
          />
          <path d="M0 3.500H400M0 61.500H400" stroke={wood.light} strokeWidth="1" opacity="0.35" />
          <circle cx="156" cy="10" r="2" fill={COLORS.ink} />
          <circle cx="144" cy="50" r="2" fill={COLORS.ink} />
        </pattern>
      </defs>
      <rect x="-400" y="-400" width="1200" height="1500" fill="url(#planks)" />
      {chart && (
        <g>
          <path
            d="M-60 78 20 70 120 76 220 69 330 76 460 70V560L380 566 260 559 150 566 40 560-60 565Z"
            fill={COLORS.ink}
            opacity="0.45"
            transform="translate(4 6)"
          />
          <path
            d="M-60 78 20 70 120 76 220 69 330 76 460 70V560L380 566 260 559 150 566 40 560-60 565Z"
            fill={sea}
            stroke={COLORS.ink}
            strokeWidth="2.4"
          />
          <g stroke={line} fill="none" strokeWidth="1">
            <path
              d="M0 140H400M0 220H400M0 300H400M0 380H400M0 460H400M60 72V562M130 72V562M200 72V562M270 72V562M340 72V562"
              opacity="0.55"
            />
            <path d="M200 300 20 90M200 300 390 90M200 300 20 540M200 300 390 540" opacity="0.4" />
          </g>
          <g fill={land} stroke={line} strokeWidth="1.8">
            <path d="M22 118C40 96 72 104 84 120 98 138 76 156 58 150 40 162 10 144 22 118Z" />
            <path d="M318 428C338 404 380 410 388 440 392 470 360 486 338 476 318 482 302 452 318 428Z" />
            <path d="M40 474C58 460 84 470 82 490 78 508 50 512 40 500Z" />
            <path d="M322 128C336 118 360 124 358 140 350 154 326 152 322 128Z" />
          </g>
          <path
            d="M84 142C130 180 100 240 160 262S280 300 262 360 300 420 326 440"
            stroke={COLORS.brass}
            strokeWidth="2"
            strokeDasharray="2 8"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
          <path
            d="M340 440 352 452M352 440 340 452"
            stroke="#c4543c"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g transform="translate(200 312)" opacity="0.5">
            <circle r="62" fill="none" stroke={line} strokeWidth="2" />
            <circle r="54" fill="none" stroke={line} strokeWidth="1" />
            {Array.from({ length: 8 }, (_, i) => (
              <g key={i} transform={`rotate(${i * 45}) scale(${i % 2 ? 0.62 : 1})`}>
                <path d="M0 0-9-14 0-60Z" fill="#3a7384" />
                <path d="M0 0 9-14 0-60Z" fill="#1d5262" />
              </g>
            ))}
          </g>
        </g>
      )}
      <rect x="-400" y="-400" width="1200" height="1500" fill="url(#lantern)" />
    </svg>
  );
}
