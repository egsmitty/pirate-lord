import type { Suit } from '@pirate/engine';
import { COLORS, Drawn, Flat, Picture, tones } from './ink';

/**
 * Four silhouettes that can't be mistaken for each other even at 16 px: a hooked beak, a
 * zigzag sheet, a domed box and a waving flag. All fit a 48 x 48 square.
 */
const green = tones('#2f9562');
const paper = tones('#e9d3a0');
const gold = tones(COLORS.chest);
const timber = tones('#8a5a30');

export function SuitShape({ suit }: { suit: Suit }) {
  switch (suit) {
    case 'parrot':
      return (
        <Drawn>
          <path d="M23 9C20 4 14 2 9 4c3 1 5 3 6 6" fill={COLORS.coral} />
          <path
            d="M8 45C5 32 5 19 13 12 19 6 30 6 35 13c4 6 3 13 0 18-2 5-2 9-1 14Z"
            fill={green.base}
          />
          <Flat>
            <path d="M9.5 38C8 28 9 19 15 14c3-3 7-4 10-3-8 4-11 13-10 26Z" fill={green.light} />
            <path d="M33 45c-1-5-1-9 1-14 1-2 2-4 2-6-3 7-9 9-10 20Z" fill={green.dark} />
          </Flat>
          <path
            d="M31 11c9-1 14 5 14 12 0 5-3 9-5 11-1-5-4-8-10-9-4-3-4-11 1-14Z"
            fill={gold.base}
          />
          <Flat>
            <path d="M44 20c1 5-1 9-3 12-1-4-4-7-9-8 5-1 9-1 12-4Z" fill={gold.dark} />
          </Flat>
          <circle cx="24" cy="18" r="5.2" fill={COLORS.parchment} />
          <Flat>
            <circle cx="25" cy="18" r="2.6" fill={COLORS.ink} />
          </Flat>
        </Drawn>
      );
    case 'map':
      return (
        <Drawn>
          <path d="M4 12 17 6 31 12 44 6V36L31 42 17 36 4 42Z" fill={paper.base} />
          <Flat>
            <path d="M5.2 12.8 15.8 8V34.8L5.2 39.9Z" fill={paper.light} />
            <path d="M32.2 13 42.8 8V35L32.2 40Z" fill={paper.dark} opacity="0.55" />
          </Flat>
          <path d="M17 6V36M31 12V42" strokeWidth="1.6" />
          <path d="M8 34c3-6 6-3 8-7s4-4 6-3" strokeDasharray="0.1 4.2" stroke={COLORS.ink} />
          <path d="M25 17 37 29M37 17 25 29" stroke={COLORS.ink} strokeWidth="7" />
          <path d="M25 17 37 29M37 17 25 29" stroke={COLORS.coral} strokeWidth="3.6" />
        </Drawn>
      );
    case 'chest':
      return (
        <Drawn>
          <path d="M4 22C4 12 10 7 18 7H30C38 7 44 12 44 22Z" fill={timber.base} />
          <path d="M4 22H44V41H4Z" fill={timber.base} />
          <Flat>
            <path d="M5.2 20.8C5.5 13 11 8.2 18 8.2h6c-8 1-13 5-14 12.6Z" fill={timber.light} />
            <path d="M5.2 34H42.8V39.8H5.2Z" fill={timber.dark} />
          </Flat>
          <path d="M10 9.5V41M16 7.2V41M32 7.2V41M38 9.5V41" stroke="none" />
          <path
            d="M9.5 10.2 15 7.4V41H9.5ZM33 7.4 38.5 10.2V41H33Z"
            fill={gold.base}
            strokeWidth="1.8"
          />
          <path d="M4 22H44" />
          <path d="M19 18H29V30C29 33 26 34 24 34S19 33 19 30Z" fill={gold.light} />
          <Flat>
            <circle cx="24" cy="24" r="2.3" fill={COLORS.ink} />
            <path d="M23 24H25L25.6 30H22.4Z" fill={COLORS.ink} />
          </Flat>
        </Drawn>
      );
    case 'jolly':
      return (
        <Drawn>
          <path d="M7 4V45" strokeWidth="5.5" />
          <path d="M7 5V44" stroke={gold.base} strokeWidth="2.4" />
          <path
            d="M10 7C19 2 27 12 45 6 42 14 42 24 45 33 28 39 20 29 10 34Z"
            fill="#33303f"
            stroke={COLORS.parchment}
            strokeWidth="1.8"
          />
          <path d="M18 26 37 14M18 14 37 27" stroke={COLORS.parchment} strokeWidth="3.2" />
          <Flat fill={COLORS.parchment}>
            <path
              d="M27.5 9c5 0 8 3.2 8 7.5 0 2.7-1.3 4.5-3 5.5v3.5h-10V22c-1.7-1-3-2.8-3-5.5C19.5 12.2 22.5 9 27.5 9Z"
              stroke="#33303f"
              strokeWidth="1.4"
            />
            <circle cx="24.3" cy="17" r="2.3" fill="#33303f" />
            <circle cx="30.7" cy="17" r="2.3" fill="#33303f" />
            <path d="M25.3 22.5v3M29.7 22.5v3" stroke="#33303f" strokeWidth="1.3" />
          </Flat>
        </Drawn>
      );
  }
}

export function SuitIcon({
  suit,
  label,
  className,
}: {
  suit: Suit;
  label?: string;
  className?: string;
}) {
  return (
    <Picture size={48} label={label} className={className}>
      <SuitShape suit={suit} />
    </Picture>
  );
}
