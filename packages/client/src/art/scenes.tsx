import { COLORS, Drawn, Flat, tones } from './ink';
import { TigressArt } from './people';

/** The Escape: a little rowboat slipping away by lantern light, or the Tigress in it. 100 x 100. */
export function EscapeArt({ tigress = false }: { tigress?: boolean }) {
  const night = tones('#1d4f63');
  const wood = tones('#8a5a30');
  const coat = tones('#44506b');
  return (
    <Drawn>
      <Flat>
        <rect x="-20" y="-20" width="140" height="160" fill={night.base} />
        <circle cx="68" cy="42" r="30" fill="#f0c766" opacity="0.16" />
        <circle cx="68" cy="42" r="19" fill="#f0c766" opacity="0.24" />
        <circle cx="20" cy="18" r="9" fill="#f7e6b8" />
        <circle cx="24" cy="15" r="8" fill={night.base} />
        {[
          [42, 12],
          [56, 20],
          [88, 10],
          [34, 28],
          [80, 24],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.1" fill="#f7e6b8" />
        ))}
        <path d="M-20 68C0 62 14 70 30 66S62 62 78 67 108 64 120 66V140H-20Z" fill={night.dark} />
      </Flat>
      <path d="M69 72V40" strokeWidth="5.5" />
      <path d="M69 72V40" stroke={wood.light} strokeWidth="1.8" />
      <path d="M64 30H74L76 43H62Z" fill="#ffdf8a" />
      <path d="M62 43H76V46H62ZM63 30H75L69 24Z" fill={tones(COLORS.brass).base} />
      <path
        d="M69 34C72 37 71 41 69 41S66 37 69 34Z"
        fill={tones('#d9682c').base}
        strokeWidth="1.2"
      />
      {tigress ? (
        <g clipPath="url(#above-deck)">
          <clipPath id="above-deck">
            <path d="M-20-20H120V74H-20Z" />
          </clipPath>
          <g transform="translate(7 13) scale(.64)">
            <TigressArt />
          </g>
        </g>
      ) : (
        <>
          <path d="M30 74C28 60 32 50 41 49S55 58 55 74Z" fill={coat.base} />
          <Flat>
            <path d="M46 51C52 55 53.5 63 53.8 73H47C49 65 49 57 46 51Z" fill={coat.light} />
          </Flat>
          <circle cx="42" cy="43" r="8.5" fill={tones('#eab08a').base} />
          <path
            d="M32 43C30 32 38 30 44 31 51 32 52 37 51 39 44 37 38 39 32 43Z"
            fill={tones(COLORS.coral).base}
          />
          <path d="M45.5 42V44M43 48Q46 48.5 48 47" strokeWidth="1.9" />
        </>
      )}
      <path d="M12 70C30 75 70 75 90 68 88 82 80 90 68 90H34C22 90 14 82 12 70Z" fill={wood.base} />
      <Flat>
        <path
          d="M14 73C18 75 24 76 30 76.5 26 80 27 86 32 88.6 22 87 15.5 81 14 73Z"
          fill={wood.light}
        />
        <path d="M34 88.8C54 87 74 84 87.5 74 84 84 77 88.8 68 88.8Z" fill={wood.dark} />
      </Flat>
      <path d="M17 79C36 83 66 83 86 77" strokeWidth="1.7" />
      <path d="M44 62 58 70 76 96" strokeWidth="6" />
      <path d="M44 62 58 70 76 96" stroke={wood.light} strokeWidth="2.2" />
      <path
        d="M-4 94C10 88 22 96 38 92S70 98 84 93 104 94 110 92M20 104C32 100 44 106 58 102"
        stroke="#79b3bd"
        strokeWidth="2.4"
      />
    </Drawn>
  );
}

/** The game's emblem: a compass star behind a plumed hat. Also the app icon. 100 x 100. */
export function Emblem() {
  const gold = tones(COLORS.brass);
  const hat = tones('#2f2a3d');
  return (
    <Drawn>
      <circle cx="50" cy="52" r="30" strokeWidth="7" />
      <circle cx="50" cy="52" r="30" stroke={gold.base} strokeWidth="3" />
      {[45, 0].map((turn) =>
        [0, 90, 180, 270].map((angle) => (
          <g
            key={turn + angle}
            transform={`rotate(${turn + angle} 50 52) ${turn ? 'translate(50 52) scale(.72) translate(-50 -52)' : ''}`}
          >
            <path d="M50 52 42 42 50 4Z" fill={gold.light} strokeWidth="2" />
            <path d="M50 52 58 42 50 4Z" fill={gold.dark} strokeWidth="2" />
          </g>
        )),
      )}
      <path d="M30 56C31 38 39 31 50 31S69 38 70 56Z" fill={hat.base} />
      <path
        d="M8 58C22 49 34 48 50 48S78 49 92 58C82 69 68 65 50 63 32 65 18 69 8 58Z"
        fill={hat.base}
      />
      <Flat>
        <path d="M34 47C36 39 41 35 48 33.5 43 37 41 42 40 47Z" fill={hat.light} />
        <path d="M58 50C71 51 82 53 89 58 81 65 70 62.5 56 61Z" fill={hat.dark} />
      </Flat>
      <path d="M31 50.5C42 48 58 48 69 50.5" stroke={tones(COLORS.coral).light} strokeWidth="4.2" />
      <path
        d="M62 49C64 33 78 24 93 28 88 31 91 34 86 35 89 39 83 41 79 41 81 45 72 50 62 51Z"
        fill="#fbf3df"
      />
      <path d="M64 49C70 39 78 34 86 31" stroke={tones('#efe0bd').dark} strokeWidth="1.5" />
    </Drawn>
  );
}
