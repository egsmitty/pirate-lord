import { CARDS, type Card, type Declared, type Play, type Suit } from '../src/index';

const SUITS: Record<string, Suit> = { P: 'parrot', M: 'map', C: 'chest', J: 'jolly' };
const SPECIALS: Record<string, string> = {
  Esc: 'escape',
  Pirate: 'pirate',
  Tig: 'tigress',
  Lord: 'lord',
};

/** Reads the notation used in SPEC.md ("P7", "Esc", "Tig:P") and never reuses a card. */
export function reader() {
  const used = new Set<Card>();
  const card = (text: string): Card => {
    const name = text.split(':')[0]!;
    const id = CARDS.findIndex((info, index) => {
      if (used.has(index)) return false;
      if (SPECIALS[name]) return info.kind === SPECIALS[name];
      return (
        info.kind === 'number' &&
        info.suit === SUITS[name[0]!] &&
        info.rank === Number(name.slice(1))
      );
    });
    if (id < 0) throw new Error(`No such card left: ${text}`);
    used.add(id);
    return id;
  };
  const play = (text: string, seat: number): Play => {
    const mode = text.split(':')[1];
    const as: Declared | undefined = mode ? (mode === 'P' ? 'pirate' : 'escape') : undefined;
    return as ? { seat, card: card(text), as } : { seat, card: card(text) };
  };
  return { card, play };
}

export function cards(text: string): Card[] {
  const read = reader();
  return text.split(', ').map(read.card);
}

export function trick(text: string): Play[] {
  const read = reader();
  return text.split(', ').map(read.play);
}
