import { STRINGS } from '@pirate/engine';
import { MiniCard, Sheet } from '../app/ui';
import { SuitIcon } from '../art/suits';

/** Pieces of the rules, shared by the rule card and "How to play". Cards by number: see engine/cards.ts. */
const C = { parrot: 0, map: 14, chest: 28, jolly: 42 };
const ESCAPE = 56;
const PIRATE = 61;
const TIGRESS = 66;
const LORD = 67;

export function SuitsRule() {
  return (
    <div className="suits">
      {(['parrot', 'map', 'chest', 'jolly'] as const).map((suit) => (
        <span key={suit}>
          <SuitIcon suit={suit} />
          {STRINGS.suits[suit]}
          <small>{suit === 'jolly' ? 'Always trump' : '1 to 14'}</small>
        </span>
      ))}
    </div>
  );
}

export function WinOrder() {
  const steps = [
    { cards: [[LORD, 'Pirate Lord']], text: 'Pirate Lord' },
    {
      cards: [
        [PIRATE, 'Pirate'],
        [TIGRESS, 'Tigress'],
      ],
      text: 'First Pirate played',
    },
    { cards: [[C.jolly + 13, 'Jolly Roger 14']], text: 'Highest Jolly Roger' },
    { cards: [[C.parrot + 11, 'Parrot 12']], text: 'Highest of the led suit' },
    { cards: [[ESCAPE, 'Escape']], text: 'Escapes never win' },
  ] as const;
  return (
    <ol className="order">
      {steps.map(({ cards, text }) => (
        <li key={text}>
          <span>
            {cards.map(([card, label]) => (
              <MiniCard key={card} card={card} label={label} />
            ))}
          </span>
          <small>{text}</small>
        </li>
      ))}
    </ol>
  );
}

export const FollowRule = () => (
  <p>
    The first number played sets the suit. If you hold that suit, play it, or any special card. If
    not, play anything. When a Pirate or the Pirate Lord comes first, there is no suit to follow.
  </p>
);

export function ScoringRule() {
  return (
    <table className="scoring">
      <tbody>
        <tr>
          <th>Bid 1 or more, exactly right</th>
          <td>+20 for each trick</td>
        </tr>
        <tr>
          <th>Bid 1 or more, missed</th>
          <td>−10 for each trick off</td>
        </tr>
        <tr>
          <th>Bid 0, took nothing</th>
          <td>+10 for each card dealt</td>
        </tr>
        <tr>
          <th>Bid 0, took any</th>
          <td>−10 for each card dealt</td>
        </tr>
      </tbody>
    </table>
  );
}

export function BonusRule() {
  return (
    <ul className="bonuses">
      <li>
        <span>
          <MiniCard card={C.parrot + 13} label="Parrot 14" />
          <MiniCard card={C.map + 13} label="Map 14" />
          <MiniCard card={C.chest + 13} label="Treasure Chest 14" />
        </span>
        +10 for each of these in tricks you won
      </li>
      <li>
        <span>
          <MiniCard card={C.jolly + 13} label="Jolly Roger 14" />
        </span>
        +20 for the black 14
      </li>
      <li>
        <span>
          <MiniCard card={LORD} label="Pirate Lord" />
          <MiniCard card={PIRATE + 2} label="Pirate" />
        </span>
        +30 for each Pirate your Pirate Lord captures
      </li>
    </ul>
  );
}

/** The rule card: open it at any moment. It only covers your own screen. */
export function RuleCard({ onClose, ghost = false }: { onClose: () => void; ghost?: boolean }) {
  return (
    <Sheet title="Rules" onClose={onClose} className="rules">
      <h3>Who wins the trick</h3>
      <WinOrder />
      <p>Colors that weren’t led never win. If everyone plays an Escape, the first one wins.</p>
      <h3>Suits</h3>
      <SuitsRule />
      <FollowRule />
      <p>
        The <b>Tigress</b> is a Pirate or an Escape: you say which when you play her.
      </p>
      <h3>Scoring</h3>
      <ScoringRule />
      <h3>Bonuses, only when your bid is exact</h3>
      <BonusRule />
      {ghost && (
        <>
          <h3>The Ghost</h3>
          <p>
            With two players, a Ghost plays the top card of its own hand and follows no suit. It
            goes second, or leads after winning a trick. What it wins is lost.
          </p>
        </>
      )}
    </Sheet>
  );
}
