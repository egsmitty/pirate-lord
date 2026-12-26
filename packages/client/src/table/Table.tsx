import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { hasGhost, info, type Card, type Declared } from '@pirate/engine';
import type { GameMove, RoomSnapshot, Speed } from '@pirate/server/protocol';
import { buzz, useSize } from '../app/device';
import { bidSum, plural, stillNeeds, suitName, total, whyWon } from '../app/words';
import { Button, Confirm, Sheet, Code, SpeedChoice } from '../app/ui';
import { HowTo } from '../screens/HowTo';
import { RuleCard } from '../screens/Rules';
import { LordShow, Reveal } from './BigMoments';
import { BidPanel } from './BidPanel';
import { Hand } from './Hand';
import { Opponents } from './Opponents';
import { seatName } from './names';
import { Podium, RoundCard, ScoreSheet } from './Scores';
import { isFlying, sentNow, type Sent } from './sent';
import { anticsIn, useShow } from './show';
import { useSpeech } from './speech';
import { LastTrick, Trick } from './Trick';

/** What the table can ask for. The real app talks to the server; the dev scenes do nothing. */
export interface TableActions {
  act(move: GameMove): Promise<boolean>;
  hurry(): void;
  startRound(round: number): void;
  setSpeed(speed: Speed): void;
  skipShow(seq: number): void;
  note(text: string): void;
  leave(): void;
  endGame(): void;
  playAgain(): void;
  handOver(seat: number): void;
  setBanter(on: boolean): void;
}

type Open = null | 'rules' | 'scores' | 'last' | 'menu' | 'howto' | 'end';

export function Table({
  room,
  actions,
  banter,
  start = null,
}: {
  room: RoomSnapshot;
  actions: TableActions;
  banter: boolean;
  /** Dev scenes can start with a panel open. */
  start?: Open;
}) {
  const view = room.view!;
  const [ref, screen] = useSize<HTMLDivElement>();
  const landscape = screen.width > screen.height;
  const [open, setOpen] = useState<Open>(start);
  const [lifted, setLifted] = useState<Card | null>(null);
  /** The card on its way to the server: it leaves the hand at once. */
  const [sent, setSent] = useState<Sent | null>(null);

  const { show, skip, shield } = useShow(room, (seq) => {
    actions.skipShow(seq);
    actions.hurry();
  });
  const speech = useSpeech(room, banter, show !== null);
  useEffect(() => {
    // Nothing half done may wait under a show. The reveal is worth closing the rules for.
    if (show) setLifted(null);
    if (show === 'reveal') setOpen(null);
  }, [show]);
  const close = useCallback(() => setOpen(null), []);

  const last = view.tricks.at(-1);
  const leadsNext = view.phase === 'trickEnd' && last?.winner === view.me && view.hand.length > 0;
  const locked = view.phase !== 'playing' || room.starting;
  const waitingForMe = !locked && view.turn === view.me;
  const flying = isFlying(sent, room);
  const active = waitingForMe && !flying;
  const hand = flying ? view.hand.filter((card) => card !== sent?.card) : view.hand;

  const myBid = view.bids[view.me] ?? 0;
  const tookNow = view.took[view.me] ?? 0;
  const mineNow = view.phase === 'trickEnd' && last?.winner === view.me;
  /** The very trick that made my bid, or broke it. */
  const mood = !mineNow ? '' : tookNow === myBid ? 'landed' : tookNow === myBid + 1 ? 'broke' : '';
  const news =
    view.phase !== 'trickEnd' || !last
      ? null
      : last.winner !== view.me
        ? `${seatName(room, last.winner)} takes it`
        : mood === 'landed'
          ? `That’s your ${myBid}!${leadsNext ? ' Now duck!' : ''}`
          : mood === 'broke'
            ? 'Overboard! 1 too many'
            : leadsNext
              ? 'You take it. You lead next!'
              : 'You take the trick!';
  /** How many still play before me in this trick. */
  const before = view.order.indexOf(view.me) - view.trick.length;

  const turnKey = waitingForMe ? `${view.round}-${view.tricks.length}` : '';
  useEffect(() => {
    if (turnKey) buzz();
  }, [turnKey]);
  // A lifted card that has gone, or may no longer be played, goes back down. So do all between tricks.
  useEffect(() => {
    if (locked) return setLifted(null);
    setLifted((card) => (card !== null && view.hand.includes(card) ? card : null));
  }, [view.hand, locked]);

  const play = async (card: Card, as?: Declared) => {
    setLifted(null);
    setSent(sentNow(card, room));
    const taken = await actions.act(as ? { type: 'play', card, as } : { type: 'play', card });
    if (!taken) setSent(null);
  };

  const extra = (
    <>
      {open === 'rules' && <RuleCard ghost={hasGhost(view.seats)} onClose={close} />}
      {open === 'scores' && <ScoreSheet room={room} onClose={close} />}
      {open === 'howto' && <HowTo onClose={close} />}
      {open === 'last' && last && <LastTrick room={room} trick={last} onClose={close} />}
      {open === 'menu' && (
        <Menu room={room} actions={actions} banter={banter} onOpen={setOpen} onClose={close} />
      )}
      {open === 'end' && (
        <Confirm title="End this game?" yes="End it" onYes={actions.endGame} onNo={close}>
          <p>The game stops for everyone and nothing is recorded.</p>
        </Confirm>
      )}
    </>
  );

  if (view.phase === 'gameOver')
    return (
      <div className="podium-wrap">
        <Podium
          room={room}
          speech={speech}
          onAgain={actions.playAgain}
          onHome={actions.leave}
          onSheet={() => setOpen('scores')}
        />
        {extra}
      </div>
    );

  const bids = view.bids.reduce<number>((sum, bid) => sum + (bid ?? 0), 0);
  const revealed = view.phase !== 'bidding' && view.phase !== 'dealing';
  const mine = view.bids[view.me];
  const absent = room.seats.findIndex((seat) => seat.canHandOver);
  const host = room.seats[room.host];
  const hostGone = host?.kind === 'person' && (host.standIn || host.canHandOver);
  return (
    <>
      <div
        ref={ref}
        inert={show !== null || shield}
        className={`table ${landscape ? 'landscape' : 'upright'} phase-${view.phase}`}
        onContextMenu={(event) => event.preventDefault()}
      >
        <header className="table-bar">
          <button type="button" className="icon" aria-label="Menu" onClick={() => setOpen('menu')}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M4 6H20M4 12H20M4 18H20" />
            </svg>
          </button>
          <p>
            <strong>
              Round {view.round} <span>· {plural(view.dealt, 'card')}</span>
            </strong>
            <small>{revealed ? bidSum(bids, view.dealt) : 'Bids are secret'}</small>
          </p>
          {last && view.phase !== 'trickEnd' && (
            <button type="button" className="last" onClick={() => setOpen('last')}>
              Last trick
            </button>
          )}
          <button type="button" onClick={() => setOpen('rules')}>
            Rules
          </button>
          <button type="button" onClick={() => setOpen('scores')}>
            Scores
          </button>
        </header>

        <Opponents room={room} landscape={landscape} speech={waitingForMe ? null : speech} />

        <div className="middle" onClick={view.phase === 'trickEnd' ? actions.hurry : undefined}>
          {view.phase === 'bidding' ? (
            <BidPanel
              key={view.round}
              room={room}
              onBid={(bid) => void actions.act({ type: 'bid', bid })}
            />
          ) : (
            <Trick room={room} />
          )}
          {absent >= 0 && (room.host === room.me || hostGone) && (
            <button type="button" className="hand-over" onClick={() => actions.handOver(absent)}>
              {room.seats[absent]!.name} is away. <b>Let a First Mate play</b>
            </button>
          )}
        </div>

        <TurnStrip
          active={active}
          text={
            news !== null
              ? news
              : lifted !== null && active
                ? info(lifted).kind === 'tigress'
                  ? 'Pirate or Escape?'
                  : 'Tap again to play'
                : view.led
                  ? `Your turn: ${view.blocked.length ? `follow ${suitName(view.led)}` : 'play any card'}`
                  : view.trick.length
                    ? 'Your turn: play any card'
                    : 'Your turn: you lead'
          }
          why={news !== null && last ? whyWon(last.plays) : null}
          mood={mood}
          bid={mine ?? null}
          took={view.took[view.me] ?? 0}
          score={view.totals[view.me] ?? 0}
          bidding={!revealed}
          queue={
            locked || flying || before < 0
              ? 'You’ve played'
              : before === 1
                ? 'You’re next!'
                : `${before} before you`
          }
        />

        <Hand
          cards={hand}
          blocked={locked || before < 0 ? [] : view.blocked}
          active={active}
          locked={locked}
          screen={screen}
          landscape={landscape}
          dealKey={`${room.gameId}-${view.round}`}
          lifted={lifted}
          onLift={setLifted}
          onPlay={(card, as) => void play(card, as)}
          onBlocked={() => {
            setLifted(null);
            if (view.led) actions.note(`You must follow ${suitName(view.led)}`);
          }}
        />

        {view.phase === 'roundEnd' && (
          <RoundCard
            room={room}
            onNext={() => void actions.act({ type: 'next' })}
            onSheet={() => setOpen('scores')}
            onRules={() => setOpen('rules')}
            speech={speech}
          />
        )}
      </div>
      {active && show === null && !shield && (
        <div
          className="your-turn"
          key={turnKey}
          // A Pirate finishes his move first.
          style={{ '--after': `${anticsIn(room)}ms` } as CSSProperties}
          aria-hidden
        >
          <p>{view.trick.length ? 'Your turn!' : 'You lead!'}</p>
        </div>
      )}
      {show === 'reveal' && (
        <Reveal key={view.round} room={room} onStart={() => actions.startRound(view.round)} />
      )}
      {show === 'lord' && <LordShow room={room} onSkip={skip} />}
      {shield && <div className="shield" />}
      {extra}
    </>
  );
}

/** My own numbers, or the brass banner that says it's my turn. */
function TurnStrip({
  active,
  why,
  mood,
  text,
  bid,
  took,
  score,
  bidding,
  queue,
}: {
  active: boolean;
  /** When `text` tells who took the trick: the rule that decided it. */
  why: string | null;
  mood: string;
  text: string;
  bid: number | null;
  took: number;
  score: number;
  bidding: boolean;
  /** How long until it's my turn, in people. */
  queue: string;
}) {
  const says = active || why !== null;
  const state = bid === null ? '' : took === bid ? 'made' : took > bid ? 'bust' : '';
  return (
    <p className={`strip-me ${active ? 'on' : ''} ${says ? 'says' : ''} ${mood}`} role="status">
      {says ? (
        <strong>{text}</strong>
      ) : (
        !bidding && (
          <span>
            Your bid <b className={`coin ${state}`}>{bid}</b>
          </span>
        )
      )}
      {why !== null ? (
        <span className="why">{why}</span>
      ) : (
        bid !== null &&
        !bidding && <span className={`needs ${state}`}>{stillNeeds(bid, took)}</span>
      )}
      {!says &&
        (bidding ? (
          <span>
            Score <b>{total(score)}</b>
          </span>
        ) : (
          <span className="queue">{queue}</span>
        ))}
    </p>
  );
}

function Menu({
  room,
  actions,
  banter,
  onOpen,
  onClose,
}: {
  room: RoomSnapshot;
  actions: TableActions;
  banter: boolean;
  onOpen: (open: Open) => void;
  onClose: () => void;
}) {
  const host = room.host === room.me;
  return (
    <Sheet
      title={`Table ${room.code}`}
      heading={
        <>
          Table <Code code={room.code} />
        </>
      }
      onClose={onClose}
      className="small table-menu"
    >
      <button
        type="button"
        className="toggle"
        role="switch"
        aria-checked={banter}
        onClick={() => actions.setBanter(!banter)}
      >
        Pirates chatter
        <i>{banter ? 'On' : 'Off'}</i>
      </button>
      {host && <SpeedChoice speed={room.speed} onChange={actions.setSpeed} />}
      <Button icon="book" onClick={() => onOpen('howto')}>
        How to play
      </Button>
      <Button kind="wood" icon="leave" onClick={actions.leave}>
        Leave for now
      </Button>
      <p className="hint">Your seat stays yours. Come back with Continue.</p>
      {host ? (
        <Button kind="danger" onClick={() => onOpen('end')}>
          End the game
        </Button>
      ) : (
        <p className="hint">{room.seats[room.host]?.name} is the host.</p>
      )}
    </Sheet>
  );
}
