import type { Card } from '@pirate/engine';
import type { RoomSnapshot } from '@pirate/server/protocol';

/** A card on its way to the server, and the moment it was played in. */
export interface Sent {
  card: Card;
  moment: string;
  seq: number;
}

const momentOf = ({ gameId, view }: RoomSnapshot): string =>
  `${gameId}/${view?.round}/${view?.tricks.length}`;

export const sentNow = (card: Card, room: RoomSnapshot): Sent => ({
  card,
  moment: momentOf(room),
  seq: room.seq,
});

/**
 * Is the card still in the air? Only in the very trick it was played in: the same card can be
 * dealt again next round, and `seq` starts from 0 when the server does.
 */
export const isFlying = (sent: Sent | null, room: RoomSnapshot): boolean =>
  sent !== null &&
  sent.moment === momentOf(room) &&
  sent.seq === room.seq &&
  (room.view?.hand.includes(sent.card) ?? false);
