import { useEffect, useRef, useState } from 'react';
import { info } from '@pirate/engine';
import { SHOW, type RoomSnapshot } from '@pirate/server/protocol';

type Kind = keyof typeof SHOW;

/** The big moment a snapshot brings, if any. */
export function showIn(room: RoomSnapshot): Kind | null {
  for (const event of room.events) {
    if (event.type === 'revealed') return 'reveal';
    if (event.type === 'played') {
      const card = room.view?.trick.at(-1)?.card;
      if (card !== undefined && info(card).kind === 'lord') return 'lord';
    }
  }
  return null;
}

/** A finger already on its way down must not skip a show nobody has seen yet. */
const TOO_SOON = 500;
/** After skipping, the second half of a double tap must not land on a card. */
const SHIELD = 350;

/** Which show is on, how to end it early, and whether taps should still be caught. */
export function useShow(room: RoomSnapshot, onSkip: (seq: number) => void) {
  const [seen, setSeen] = useState<RoomSnapshot | null>(null);
  const [shield, setShield] = useState(false);
  const since = useRef(0);
  const kind = showIn(room);
  useEffect(() => {
    if (!kind) return;
    since.current = Date.now();
    const timer = setTimeout(() => setSeen(room), SHOW[kind]);
    return () => clearTimeout(timer);
  }, [kind, room]);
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
  return { show: seen === room ? null : kind, skip, shield };
}
