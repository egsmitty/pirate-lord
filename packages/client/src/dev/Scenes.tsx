import { useEffect, useMemo, useState } from 'react';
import {
  applyAction,
  bonusInTrick,
  createGame,
  GHOST,
  info,
  legalPlays,
  turnOf,
  viewFor,
  type Action,
  type GameState,
} from '@pirate/engine';
import { CHARACTER_IDS, CHARACTERS } from '@pirate/bots/characters';
import {
  AVATARS,
  type Leaderboard,
  type RoomSnapshot,
  type SeatInfo,
} from '@pirate/server/protocol';
import { Backdrop } from '../art/Backdrop';
import { LeaderboardView } from '../screens/Leaderboard';
import { Lobby } from '../screens/Lobby';
import { Gate, NewProfile, Title } from '../screens/SignIn';
import { CardFace } from '../art/CardFace';
import { CardAntic, WinAntic } from '../table/BigMoments';
import { Table, type TableActions } from '../table/Table';

/**
 * Development only: /scene?name=play8 shows one screen in one exact, repeatable state, so the
 * crowded cases can be looked at without playing up to them. scripts/screens.mjs photographs all.
 */
const nothing: TableActions = {
  act: () => Promise.resolve(true),
  hurry() {},
  startRound() {},
  setSpeed() {},
  skipShow() {},
  note() {},
  leave() {},
  endGame() {},
  playAgain() {},
  handOver() {},
  setBanter() {},
};

const PEOPLE = ['Grandma Jo', 'Benjamin', 'Cleo', 'Bartholomew IV'];

function seatInfo(i: number): SeatInfo {
  // Alternate people and bots; seat 2 is away.
  if (i % 2 === 0)
    return {
      kind: 'person',
      name: PEOPLE[i / 2]!,
      profileId: `p${i}`,
      avatar: AVATARS[i]!,
      present: i !== 2,
      canHandOver: false,
      standIn: false,
    };
  const character = CHARACTER_IDS[(i * 3) % 7]!;
  return {
    kind: 'bot',
    name: CHARACTERS[character].name,
    character,
    level: 'mate',
    present: true,
    canHandOver: false,
  };
}

/** Plays simply but sensibly from a fixed seed until `stop` says so. */
function game(seats: number, seed: number, stop: (state: GameState) => boolean): GameState {
  let state = createGame({ seats }, seed.toString(16).padStart(32, '0'));
  let n = seed;
  const dice = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  while (!stop(state)) {
    let action: Action;
    if (state.phase === 'lobby') action = { type: 'start' };
    else if (state.phase === 'dealing') action = { type: 'deal' };
    else if (state.phase === 'bidding') {
      const seat = state.bids.indexOf(null);
      const good = state.hands[seat]!.filter((card) => card > 49 && card !== 56).length;
      action = { type: 'bid', seat, bid: good };
    } else if (state.phase === 'playing') {
      const seat = turnOf(state)!;
      if (seats === 2 && seat === GHOST) action = { type: 'ghostPlay' };
      else {
        const legal = legalPlays(state.trick, state.hands[seat]!);
        const card = legal[Math.floor(dice() * legal.length)]!;
        action = {
          type: 'play',
          seat,
          card,
          ...(info(card).kind === 'tigress' && { as: 'pirate' as const }),
        };
      }
    } else action = { type: state.phase === 'trickEnd' ? 'sweep' : 'next' };
    state = applyAction(state, action);
  }
  return state;
}

function room(
  state: GameState | null,
  seats: number,
  more: Partial<RoomSnapshot> = {},
): RoomSnapshot {
  return {
    code: 'KTRN',
    invite: 'KTRN/a1B2c3D4e5F6',
    seq: 1,
    fresh: true,
    speed: 'steady',
    starting: false,
    gameId: 'scene',
    seats: Array.from({ length: seats }, (_, i) => seatInfo(i)),
    me: 0,
    host: 0,
    view: state && viewFor(state, 0),
    events: [],
    ready: Array.from({ length: seats }, (_, i) => i % 2 === 1),
    nextInMs: null,
    ...more,
  };
}

const inRound = (round: number, more: (state: GameState) => boolean) => (state: GameState) =>
  state.round === round && more(state);
const myTurn =
  (cards: number, tricks = 0) =>
  (state: GameState) =>
    state.phase === 'playing' &&
    turnOf(state) === 0 &&
    state.trick.length >= cards &&
    state.tricks.length >= tricks;
const bidding = (state: GameState) =>
  state.phase === 'bidding' && state.bids.filter((b) => b !== null).length === 0;
/** Looks through seeds for a state that also has something special in it. */
function find(
  seats: number,
  stop: (s: GameState) => boolean,
  wanted: (s: GameState) => boolean,
): GameState {
  for (let seed = 1; seed < 400; seed++) {
    const state = game(seats, seed, (s) => stop(s) || s.phase === 'gameOver');
    if (state.phase !== 'gameOver' && wanted(state)) return state;
  }
  throw new Error('No such scene');
}
const blocked = (state: GameState) => viewFor(state, 0).blocked.length > 1;
const says = (seat: number, text: string): Partial<RoomSnapshot> => ({
  events: [{ type: 'says', seat, text }],
});

const scenes: Record<string, () => React.ReactNode> = {
  lobby: () => <Lobby room={room(null, 5)} />,
  lobby8: () => <Lobby room={room(null, 8)} />,
  lobbyguest: () => <Lobby room={room(null, 2, { host: 1 })} />,
  bid1: () => table(room(game(4, 3, inRound(1, bidding)), 4)),
  bid10: () => table(room(game(6, 3, inRound(10, bidding)), 6)),
  bid2: () => table(room(game(2, 3, inRound(5, bidding)), 2)),
  reveal2: () => reveal(2),
  reveal4: () => reveal(4),
  reveal8: () => reveal(8),
  lord: () =>
    table(
      room(
        find(
          4,
          (s) => s.trick.at(-1)?.card === 67,
          () => true,
        ),
        4,
        { events: [{ type: 'played', seat: 1 }] },
      ),
    ),
  specials: () =>
    table(
      room(
        find(
          6,
          inRound(9, (s) => s.trick.length > 4),
          (s) => new Set(s.trick.map((p) => info(p.card).kind)).size > 3,
        ),
        6,
      ),
    ),
  captured: () => tookTrick(4, (s) => bonusInTrick(s.trick).pirates > 0),
  antics: () => <Antics />,
  parrotwin: () => tookTrick(4, suitWins('parrot')),
  jollywin: () => tookTrick(6, suitWins('jolly')),
  gate: () => (
    <main className="screen signin">
      <Title />
      <Gate onBack={() => {}} />
    </main>
  ),
  invited: () => (
    <main className="screen signin">
      <NewProfile first="cat" back="I’ve played before" onBack={() => {}} onKnown={() => {}} />
    </main>
  ),
  leadagain: () => <LeadAgain />,
  ontarget: () =>
    table(
      room(
        find(
          6,
          inRound(
            8,
            (s) =>
              s.phase === 'playing' &&
              s.trick.length === 1 &&
              turnOf(s) !== 0 &&
              s.trick[0]!.seat !== 0 &&
              s.bids[0]! > 0 &&
              s.bids[0] === s.tricks.filter((it) => it.winner === 0).length,
          ),
          () => true,
        ),
        6,
      ),
    ),
  yourturn: () => table(room(find(6, inRound(7, myTurn(2)), blocked), 6)),
  landed: () => tookTrick(4, (s) => mineNow(s) && wonBy(s) === s.bids[0]),
  broke: () => tookTrick(8, (s) => mineNow(s) && wonBy(s) === s.bids[0]! + 1),
  chatter6: () => waitingWith(6),
  chatter8: () => waitingWith(8),
  play4: () =>
    table(
      room(find(4, inRound(5, myTurn(2)), blocked), 4, says(1, 'I got one! Did everyone see?')),
    ),
  play8: () =>
    table(
      room(
        find(8, inRound(8, myTurn(6)), blocked),
        8,
        says(5, 'Four pirates walk into a round. It is a long and wide speech bubble.'),
      ),
    ),
  play5: () => table(room(find(5, inRound(9, myTurn(3)), blocked), 5)),
  play6: () => table(room(find(6, inRound(10, myTurn(4)), blocked), 6)),
  play7: () =>
    table(
      room(find(7, inRound(9, myTurn(6)), blocked), 7, says(1, 'Hah! Second helpings for you.')),
    ),
  ghost: () =>
    table(
      room(find(2, inRound(6, myTurn(2, 1)), blocked), 2, says(1, 'How generous of you, dear.')),
    ),
  tigress: () =>
    table(
      room(
        find(4, inRound(6, myTurn(1)), (s) => s.hands[0]!.includes(66)),
        4,
      ),
    ),
  fled: () => {
    const hers = find(4, inRound(6, myTurn(1)), (s) => s.hands[0]!.includes(66));
    return table(
      room(applyAction(hers, { type: 'play', seat: 0, card: 66, as: 'escape' }), 4, {
        events: [{ type: 'played', seat: 0 }],
      }),
    );
  },
  waiting: () =>
    table(
      room(
        find(
          5,
          inRound(7, (s) => s.phase === 'playing' && s.trick.length === 2 && turnOf(s) !== 0),
          () => true,
        ),
        5,
      ),
    ),
  won8: () =>
    table(
      room(
        game(
          8,
          9,
          inRound(9, (s) => s.phase === 'trickEnd'),
        ),
        8,
      ),
    ),
  won4: () =>
    table(
      room(
        find(
          4,
          inRound(9, (s) => s.phase === 'trickEnd'),
          (s) => s.trick.some((p) => p.card === 67),
        ),
        4,
      ),
    ),
  scorecard: () =>
    table(
      room(
        game(
          4,
          5,
          inRound(6, (s) => s.phase === 'roundEnd'),
        ),
        4,
        { nextInMs: 24000 },
      ),
    ),
  scorewait: () =>
    table(
      longNames(
        room(
          game(
            4,
            5,
            inRound(6, (s) => s.phase === 'roundEnd'),
          ),
          4,
          { nextInMs: 24000 },
        ),
      ),
    ),
  revealwait: () => table(longNames(revealRoom(8))),
  scorecard8: () =>
    table(
      room(
        game(
          8,
          5,
          inRound(9, (s) => s.phase === 'roundEnd'),
        ),
        8,
        { nextInMs: 24000 },
      ),
    ),
  sheet8: () => table(room(game(8, 5, inRound(10, myTurn(1))), 8), 'scores'),
  last: () =>
    table(
      room(
        find(8, inRound(8, myTurn(2, 1)), () => true),
        8,
      ),
      'last',
    ),
  rules: () => table(room(game(4, 5, inRound(6, myTurn(1))), 4), 'rules'),
  howto: () => table(room(game(4, 5, inRound(6, myTurn(1))), 4), 'howto'),
  menu: () => table(room(game(4, 5, inRound(6, myTurn(1))), 4), 'menu'),
  podium: () =>
    table(
      room(
        game(6, 5, (s) => s.phase === 'gameOver'),
        6,
      ),
    ),
  leaderboard: () => (
    <LeaderboardView board={BOARD} humansOnly setHumansOnly={() => {}} onBack={() => {}} />
  ),
};

const wonBy = (state: GameState) => viewFor(state, 0).took[0];
const suitWins = (suit: string) => (state: GameState) => {
  const won = state.trick.find((play) => play.seat === state.tricks.at(-1)!.winner)!;
  const card = info(won.card);
  return card.kind === 'number' && card.suit === suit;
};
/** Every antic at once, to look at them side by side. */
const Antics = () => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 72px)',
      gap: '46px 52px',
      padding: '50px 40px',
    }}
  >
    {[61, 62, 63, 64, 65, 66, 56, 6, 20, 34, 48].map((card, i) => (
      <div key={card} style={{ position: 'relative', width: 72, height: 101 }}>
        <CardFace card={card} />
        {i < 7 ? <CardAntic card={card} /> : <WinAntic card={card} delay={0} />}
      </div>
    ))}
  </div>
);
/** The winner's next card arrives while the finished trick is still flying to them. */
function LeadAgain() {
  const [led, setLed] = useState(false);
  const [over, after] = useMemo(() => {
    const won = find(
      4,
      inRound(6, (s) => s.phase === 'trickEnd'),
      mineNow,
    );
    const swept = applyAction(won, { type: 'sweep' });
    const card = legalPlays([], swept.hands[0]!).find((it) => info(it).kind === 'number')!;
    return [won, applyAction(swept, { type: 'play', seat: 0, card })];
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setLed(true), 200);
    return () => clearTimeout(timer);
  }, []);
  return table(room(led ? after : over, 4, { seq: led ? 2 : 1, speed: 'quick' }));
}
const mineNow = (state: GameState) => state.tricks.at(-1)!.winner === 0;
const tookTrick = (seats: number, wanted: (state: GameState) => boolean) =>
  table(
    room(
      find(
        seats,
        (s) => s.round > 4 && s.phase === 'trickEnd' && wanted(s),
        () => true,
      ),
      seats,
    ),
  );
const waitingWith = (seats: number) =>
  table(
    room(
      find(
        seats,
        inRound(8, (s) => s.phase === 'playing' && s.trick.length === 2 && turnOf(s) !== 0),
        () => true,
      ),
      seats,
      says(seats - 2, 'Four pirates walk into a round. It is a long and wide speech bubble.'),
    ),
  );
/** Everyone has the longest name there is, and all but one have tapped. */
const longNames = (it: RoomSnapshot): RoomSnapshot => ({
  ...it,
  seats: it.seats.map((seat, i) => ({
    ...seat,
    present: true,
    name: i % 2 ? 'WILHELMINAMMMM' : 'Grandma Winnie',
  })),
  ready: it.seats.map((_, i) => i !== 1),
});
const reveal = (seats: number) => table(revealRoom(seats));
const revealRoom = (seats: number) =>
  room(
    game(
      seats,
      5,
      inRound(8, (s) => s.phase === 'playing'),
    ),
    seats,
    {
      events: [{ type: 'revealed' }],
      starting: true,
      ready: Array(seats).fill(false) as boolean[],
    },
  );

function table(
  it: RoomSnapshot,
  start: 'scores' | 'last' | 'rules' | 'howto' | 'menu' | null = null,
) {
  return <Table room={it} actions={nothing} banter start={start} />;
}

const BOARD: Leaderboard = {
  rows: PEOPLE.map((name, i) => ({
    profileId: `p${i}`,
    name,
    avatar: AVATARS[i]!,
    games: 14 - i,
    wins: 6 - i,
    winRate: (6 - i) / (14 - i),
    average: 183 - 40 * i,
    bestRound: 130,
    edge: 1.6 - 0.3 * i,
    exactRate: 0.55,
    zeroBids: 20,
    zeroRate: 0.6,
    piratesCaptured: 5,
  })),
  pairs: [{ a: 'p0', b: 'p1', aAbove: 5, bAbove: 3, level: 1 }],
};

export default function Scenes() {
  const name = new URLSearchParams(location.search).get('name') ?? '';
  const scene = scenes[name];
  if (!scene)
    return (
      <ul style={{ overflow: 'auto', height: '100%' }}>
        {Object.keys(scenes).map((it) => (
          <li key={it}>
            <a style={{ color: 'inherit' }} href={`/scene?name=${it}`}>
              {it}
            </a>
          </li>
        ))}
      </ul>
    );
  return (
    <>
      <Backdrop />
      {scene()}
    </>
  );
}
