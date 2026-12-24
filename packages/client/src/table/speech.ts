import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@pirate/server/protocol';

export interface Speech {
  seat: number;
  text: string;
}

/** One bubble at a time, gone after a few seconds. On a score screen it stays to be read. */
export function useSpeech(room: RoomSnapshot, on: boolean): Speech | null {
  const [speech, setSpeech] = useState<Speech | null>(null);
  const said = room.events.find((event) => event.type === 'says');
  const phase = room.view?.phase;
  const { seq } = room;
  useEffect(() => {
    if (!on) return setSpeech(null);
    if (said?.type === 'says') setSpeech({ seat: said.seat, text: said.text });
    // Every snapshot brings its own events; `seq` tells a repeated line from a repeated render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, on]);
  useEffect(() => {
    if (!speech || phase === 'roundEnd' || phase === 'gameOver') return;
    const timer = setTimeout(() => setSpeech(null), 3600);
    return () => clearTimeout(timer);
  }, [speech, phase]);
  return speech;
}
