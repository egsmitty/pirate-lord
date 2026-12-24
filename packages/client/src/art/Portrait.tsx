import type { SeatInfo } from '@pirate/server/protocol';
import type { AvatarId } from '@pirate/server/protocol';
import type { CharacterId } from '@pirate/bots/characters';
import { AnimalArt, AVATAR_BACKDROPS } from './animals';
import { Picture } from './ink';
import { CrewArt, GhostArt } from './people';

const CREW_BACKDROPS: Record<CharacterId, string> = {
  marlowe: '#cfe0d8',
  ines: '#f0d49a',
  finch: '#a9cfd6',
  quill: '#e6cfa4',
  pip: '#f3dc9c',
  vance: '#d9b8c4',
  tobias: '#f0b98c',
};

export type Face =
  { kind: 'crew'; who: CharacterId } | { kind: 'animal'; who: AvatarId } | { kind: 'ghost' };

export const faceOf = (seat: SeatInfo): Face =>
  seat.kind === 'bot'
    ? { kind: 'crew', who: seat.character }
    : { kind: 'animal', who: seat.avatar };

/** A round portrait. The name is always written beside it, so the picture is decoration. */
export function Portrait({ face, className = '' }: { face: Face; className?: string }) {
  const backdrop =
    face.kind === 'crew'
      ? CREW_BACKDROPS[face.who]
      : face.kind === 'animal'
        ? AVATAR_BACKDROPS[face.who]
        : '#35566b';
  return (
    <span className={`portrait ${className}`} style={{ background: backdrop }}>
      <Picture>
        {face.kind === 'crew' ? (
          <CrewArt who={face.who} />
        ) : face.kind === 'animal' ? (
          <AnimalArt who={face.who} />
        ) : (
          <GhostArt />
        )}
      </Picture>
    </span>
  );
}
