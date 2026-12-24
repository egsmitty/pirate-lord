import type { ReactNode, SVGProps } from 'react';

/** The colors of SPEC.md. The style sheet has the same ones as variables. */
export const COLORS = {
  parchment: '#F4E6C3',
  ink: '#2A1E17',
  parrot: '#1F6B45',
  map: '#6A2C91',
  chest: '#E5A823',
  jolly: '#1C1A22',
  sea: '#0F3D4C',
  wood: '#5A3A22',
  brass: '#E0B252',
  coral: '#A8321F',
} as const;

/** Three tones of one color: every shape in the game is painted with these. */
export interface Tones {
  light: string;
  base: string;
  dark: string;
}

const mix = (hex: string, other: string, amount: number): string => {
  const parts = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [parts(hex), parts(other)];
  return `#${a
    .map((value, i) => Math.round(value + (b[i]! - value) * amount))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
};

export const tones = (base: string): Tones => ({
  light: mix(base, '#fff0c4', 0.26),
  base,
  dark: mix(base, '#1a1026', 0.3),
});

/** The one outline of the whole game: same color, same weight, round corners. */
export const OUTLINE = 2.4;

/** Shapes inside get the outline; use <Flat> for shading and highlights without it. */
export function Drawn({ children, ...rest }: SVGProps<SVGGElement>) {
  return (
    <g
      stroke={COLORS.ink}
      strokeWidth={OUTLINE}
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
      {...rest}
    >
      {children}
    </g>
  );
}

export function Flat({ children, ...rest }: SVGProps<SVGGElement>) {
  return (
    <g stroke="none" {...rest}>
      {children}
    </g>
  );
}

/** A square picture. Decorative unless it gets a label. */
export function Picture({
  size = 100,
  label,
  children,
  className,
}: {
  size?: number;
  label?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {children}
    </svg>
  );
}
