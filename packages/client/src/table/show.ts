import { useEffect, useState } from 'react';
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

/** Which show is on, and how to end it early. It ends by itself too. */
export function useShow(room: RoomSnapshot): [Kind | null, () => void] {
  const [seen, setSeen] = useState(-1);
  const kind = showIn(room);
  const { seq } = room;
  useEffect(() => {
    if (!kind) return;
    const timer = setTimeout(() => setSeen(seq), SHOW[kind]);
    return () => clearTimeout(timer);
  }, [kind, seq]);
  return [seen === seq ? null : kind, () => setSeen(seq)];
}
