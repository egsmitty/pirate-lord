import { useEffect, useRef, useState } from 'react';
import { info } from '@pirate/engine';
import { FLOURISH, SHOW, type RoomSnapshot } from '@pirate/server/protocol';

/** The kind of the card this snapshot brings, if any. */
function justPlayed(room: RoomSnapshot): string | null {
  const card = room.view?.trick.at(-1)?.card;
  if (card === undefined || !room.events.some((event) => event.type === 'played')) return null;
  return info(card).kind;
}

/** Does this snapshot bring on the Pirate Lord? He fills the whole screen. */
export const isLord = (room: RoomSnapshot): boolean => justPlayed(room) === 'lord';

/** How long everybody watches the card that was just played, before anything else happens. */
export function anticsIn(room: RoomSnapshot): number {
  const kind = justPlayed(room);
  if (kind === 'lord') return SHOW.lord;
  return kind && kind !== 'number' ? FLOURISH : 0;
}

/** A finger already on its way down must not skip a show nobody has seen yet. */
const TOO_SOON = 500;
/** After a show, the second half of a double tap must not land on a card. */
const SHIELD = 350;

/** Which show is on, how to end the Lord's early, and whether taps should still be caught. */
export function useShow(room: RoomSnapshot, onSkip: (seq: number) => void) {
  const [seen, setSeen] = useState<RoomSnapshot | null>(null);
  const [shield, setShield] = useState(false);
  const since = useRef(0);
  const lord = isLord(room);
  const { starting } = room;
  useEffect(() => {
    if (!lord) return;
    since.current = Date.now();
    const timer = setTimeout(() => setSeen(room), SHOW.lord);
    return () => clearTimeout(timer);
  }, [lord, room]);
  // The round begins under a finger that may still be tapping.
  useEffect(() => (starting ? () => setShield(true) : undefined), [starting]);
  useEffect(() => {
    if (!shield) return;
    const timer = setTimeout(() => setShield(false), SHIELD);
    return () => clearTimeout(timer);
  }, [shield]);
  const skip = () => {
    if (Date.now() - since.current < TOO_SOON) return;
    setSeen(room);
    setShield(true);
    onSkip(room.seq);
  };
  const show: 'reveal' | 'lord' | null = starting
    ? 'reveal'
    : lord && seen !== room
      ? 'lord'
      : null;
  return { show, skip, shield };
}
