import { useRef, useState } from 'react';
import { Button, MiniCard, Sheet } from '../app/ui';
import { BonusRule, FollowRule, ScoringRule, SuitsRule, WinOrder } from './Rules';

const PAGES = [
  {
    title: 'The aim',
    body: (
      <>
        <p className="lead">Say how many tricks you’ll win. Then win exactly that many.</p>
        <div className="example">
          <MiniCard card={41} label="Treasure Chest 14" />
          <MiniCard card={61} label="Pirate" />
          <MiniCard card={3} label="Parrot 4" />
        </div>
        <ul className="points">
          <li>
            Round 1: <b>one card</b>. Round 2: two. Up to round 10.
          </li>
          <li>Look at your hand and bid. All bids are shown together.</li>
          <li>
            Everybody plays one card. The <b>best card</b> takes the trick, and its owner starts the
            next.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: 'Suits',
    body: (
      <>
        <SuitsRule />
        <FollowRule />
        <p>
          Any black <b>Jolly Roger</b> beats every Parrot, Map and Chest. Cards you can’t play are
          dimmed.
        </p>
      </>
    ),
  },
  {
    title: 'Special cards',
    body: (
      <>
        <p>You may play these at any time. From strongest to weakest:</p>
        <WinOrder />
        <div className="example text">
          <MiniCard card={66} label="Tigress" />
          <p>
            The <b>Tigress</b> can be a Pirate or an Escape. You choose when you play her.
          </p>
        </div>
      </>
    ),
  },
  {
    title: 'Scoring',
    body: (
      <>
        <ScoringRule />
        <p>
          A <b>zero bid</b> is a dare. With 7 cards, taking nothing earns 70 points. Take even one
          trick and you lose 70.
        </p>
        <p>The game adds everything up. After 10 rounds the highest total wins.</p>
      </>
    ),
  },
  {
    title: 'Bonuses',
    body: (
      <>
        <p>Extra points for treasure in the tricks you won, but only if your bid was exact.</p>
        <BonusRule />
        <p>It doesn’t matter who played a 14: the winner of the trick keeps it.</p>
      </>
    ),
  },
];

/** Five pages to swipe through. */
export function HowTo({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const go = (to: number) => {
    const { current } = strip;
    current?.scrollTo({ left: to * current.clientWidth, behavior: 'smooth' });
  };
  const last = page === PAGES.length - 1;
  return (
    <Sheet
      title="How to play"
      onClose={onClose}
      className="howto"
      footer={
        <>
          <Button kind="wood" icon="back" disabled={page === 0} onClick={() => go(page - 1)}>
            Back
          </Button>
          <span className="pages" aria-label={`Page ${page + 1} of ${PAGES.length}`}>
            {PAGES.map((it, i) => (
              <i key={it.title} className={i === page ? 'here' : ''} />
            ))}
          </span>
          <Button kind="main" onClick={() => (last ? onClose() : go(page + 1))}>
            {last ? 'Let’s play' : 'Next'}
          </Button>
        </>
      }
    >
      <div
        className="strip"
        ref={strip}
        onScroll={({ currentTarget: it }) => setPage(Math.round(it.scrollLeft / it.clientWidth))}
      >
        {PAGES.map(({ title, body }) => (
          <section key={title}>
            <h3>{title}</h3>
            {body}
          </section>
        ))}
      </div>
    </Sheet>
  );
}
