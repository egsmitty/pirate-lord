import { GHOST, STRINGS } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';

export const seatName = (room: RoomSnapshot, seat: number): string =>
  seat === room.me
    ? 'You'
    : room.view?.seats === 2 && seat === GHOST
      ? STRINGS.ghost
      : (room.seats[seat]?.name ?? '');
