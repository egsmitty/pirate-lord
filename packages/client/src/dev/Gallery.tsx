import { CHARACTER_IDS, CHARACTERS } from '@pirate/bots/characters';
import { SUITS } from '@pirate/engine';
import { AVATARS } from '@pirate/server/protocol';
import { AVATAR_NAMES } from '../art/animals';
import { CardBack, CardFace } from '../art/CardFace';
import { Picture } from '../art/ink';
import { LordArt, PirateArt, TigressArt } from '../art/people';
import { Portrait } from '../art/Portrait';
import { Emblem } from '../art/scenes';
import { SuitIcon } from '../art/suits';

/** Development only: every picture in the game on one page, to be looked at hard. */
export default function Gallery() {
  const row = { display: 'flex', flexWrap: 'wrap', gap: 8, padding: 8 } as const;
  const all = Array.from({ length: 68 }, (_, i) => i);
  return (
    <div style={{ background: '#0f3d4c', color: '#f4e6c3', font: '14px var(--text)', width: 1180 }}>
      <section id="specials" style={row}>
        {[56, 61, 62, 63, 64, 65, 66, 67].map((card) => (
          <div key={card} style={{ width: 280, height: 392 }}>
            <CardFace card={card} large />
          </div>
        ))}
      </section>
      <section id="numbers" style={row}>
        {[0, 6, 13, 14, 23, 27, 28, 37, 41, 42, 49, 55].map((card) => (
          <div key={card} style={{ width: 180, height: 252 }}>
            <CardFace card={card} large />
          </div>
        ))}
      </section>
      <section id="hand" style={row}>
        {all.map((card) => (
          <div key={card} style={{ width: 64, height: 90 }}>
            <CardFace card={card} />
          </div>
        ))}
        <div style={{ width: 64, height: 90 }}>
          <CardBack />
        </div>
      </section>
      <section id="small" style={row}>
        {[13, 20, 33, 47, 55, 56, 61, 66, 67].map((card) => (
          <div key={card} style={{ width: 44, height: 62 }}>
            <CardFace card={card} />
          </div>
        ))}
        {[12, 25, 40, 55, 56, 62, 66, 67].map((card) => (
          <div key={card} style={{ width: 64, height: 46, overflow: 'hidden' }}>
            <div style={{ height: 90 }}>
              <CardFace card={card} />
            </div>
          </div>
        ))}
      </section>
      <section id="icons" style={{ ...row, background: '#f4e6c3' }}>
        {[96, 48, 32, 24, 16].flatMap((size) =>
          SUITS.map((suit) => (
            <div key={suit + size} style={{ width: size, height: size }}>
              <SuitIcon suit={suit} />
            </div>
          )),
        )}
        <div style={{ width: 160 }}>
          <Picture>
            <Emblem />
          </Picture>
        </div>
      </section>
      <section id="crew" style={row}>
        {CHARACTER_IDS.map((who) => (
          <div key={who} style={{ width: 150, textAlign: 'center' }}>
            <Portrait face={{ kind: 'crew', who }} />
            {CHARACTERS[who].name}
          </div>
        ))}
        <div style={{ width: 150, textAlign: 'center' }}>
          <Portrait face={{ kind: 'ghost' }} />
          Ghost
        </div>
        {AVATARS.map((who) => (
          <div key={who} style={{ width: 130, textAlign: 'center' }}>
            <Portrait face={{ kind: 'animal', who }} />
            {AVATAR_NAMES[who]}
          </div>
        ))}
        {[...CHARACTER_IDS].map((who) => (
          <div key={who} style={{ width: 36 }}>
            <Portrait face={{ kind: 'crew', who }} />
          </div>
        ))}
        {AVATARS.map((who) => (
          <div key={who} style={{ width: 36 }}>
            <Portrait face={{ kind: 'animal', who }} />
          </div>
        ))}
      </section>
      <section id="people" style={{ ...row, background: '#ecc98f' }}>
        {[0, 1, 2, 3, 4].map((who) => (
          <div key={who} style={{ width: 150 }}>
            <Picture>
              <PirateArt who={who} />
            </Picture>
          </div>
        ))}
        <div style={{ width: 150 }}>
          <Picture>
            <TigressArt />
          </Picture>
        </div>
        <div style={{ width: 150 }}>
          <Picture>
            <LordArt />
          </Picture>
        </div>
      </section>
    </div>
  );
}
