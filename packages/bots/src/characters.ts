/** The bot crew. Data only: the phone app uses this file too. */
export type Style = 'none' | 'cautious' | 'bold' | 'zeroLover' | 'random';
export type Level = 'deckhand' | 'mate' | 'captain';

export const LEVELS: readonly Level[] = ['deckhand', 'mate', 'captain'];
export const LEVEL_NAMES: Record<Level, string> = {
  deckhand: 'Deckhand',
  mate: 'First Mate',
  captain: 'Captain',
};
export const LEVEL_HELP: Record<Level, string> = {
  deckhand: 'Simple play, some mistakes',
  mate: 'Plays the odds well',
  captain: 'Thinks ahead. Tough!',
};

export const CHARACTER_IDS = [
  'marlowe',
  'ines',
  'finch',
  'quill',
  'pip',
  'vance',
  'tobias',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export interface Character {
  readonly id: CharacterId;
  readonly name: string;
  /** Short enough for the small name labels at the table. */
  readonly short: string;
  readonly about: string;
  readonly style: Style;
  /** How much the Captain minds the rivals' scores. */
  readonly rivalWeight: number;
}

const RIVALS = 0.2;

export const CHARACTERS: Record<CharacterId, Character> = {
  marlowe: {
    id: 'marlowe',
    name: 'Salty Marlowe',
    short: 'Marlowe',
    about: 'Grumbling, cautious old sailor',
    style: 'cautious',
    rivalWeight: RIVALS,
  },
  ines: {
    id: 'ines',
    name: 'Red Ines',
    short: 'Ines',
    about: 'Proud duelist who bids boldly',
    style: 'bold',
    rivalWeight: RIVALS,
  },
  finch: {
    id: 'finch',
    name: 'Finch',
    short: 'Finch',
    about: 'Nervous lookout, loves a zero bid',
    style: 'zeroLover',
    rivalWeight: RIVALS,
  },
  quill: {
    id: 'quill',
    name: 'Doc Quill',
    short: 'Quill',
    about: 'Dry, precise surgeon',
    style: 'none',
    rivalWeight: RIVALS,
  },
  pip: {
    id: 'pip',
    name: 'Pip',
    short: 'Pip',
    about: 'Excitable cabin kid',
    style: 'random',
    rivalWeight: RIVALS,
  },
  vance: {
    id: 'vance',
    name: 'Widow Vance',
    short: 'Vance',
    about: 'Sly card shark who watches her rivals',
    style: 'none',
    rivalWeight: 0.35,
  },
  tobias: {
    id: 'tobias',
    name: 'Big Tobias',
    short: 'Tobias',
    about: 'Cheerful cook',
    style: 'none',
    rivalWeight: RIVALS,
  },
};
