# How it is built

```
packages/engine   the rules: pure functions, no clock, network or randomness of their own
packages/bots     bots, which see only what a player sees; the crew's characters and lines
packages/server   rooms, saving, accounts, leaderboard; the only authority; serves the built client
packages/client   the phone app: draws views and sends wishes, never decides a rule
bench/            benchmarks, the stress run, and the tools that taught the bots
tests/browser/    whole games played by several phones in WebKit and Chromium
```

Lint rules in `eslint.config.js` enforce who may import what. The client, for example, can't import
`applyAction` or `legalPlays`; the server tells it which cards are blocked.

## Engine

`applyAction(state, action)` returns a new state or throws `IllegalAction`. A game is its config, its
seed and its list of actions, and `replay` gives exactly the same game again. The phases are lobby,
dealing, bidding, playing, trickEnd, roundEnd and gameOver.

Cards are numbers from 0 to 67 (`cards.ts`). At two seats the Ghost is seat 2. The shuffle uses
sfc32 with 128 bits of state, seeded by the server from the system's secure random source, so nobody
can find the seed from their own hand.

`viewFor(state, seat)` is the only way out of the engine for a player: own hand, public cards, and bids
only once all are in. The client and the bots both get this and nothing else.

## One move, start to finish

1. The phone sends `act` with a random action ID and the round, phase and trick it was meant for.
2. The room (`room.ts`) ignores an ID it has seen, and refuses a move meant for another moment.
   A stale phone gets a fresh snapshot instead of an error. There is no global version check, since
   during bidding other people's bids would invalidate yours.
3. The engine applies it. The action is **saved to SQLite before anyone hears of it**.
4. Every seat gets a full snapshot of its own view plus the events that just happened. There are no
   patches, so reconnecting is only another snapshot.
5. On the phone, `playback.ts` shows snapshots one after another so every card can be seen. If it falls
   behind or the phone wakes up, it jumps to the newest.
6. Once all bids are in, the snapshot says `starting` and the reveal (`BigMoments.tsx`) covers the table
   until everybody present has sent `startRound`, or a minute has passed. The Pirate Lord's entrance and
   the antics of the other special cards (`Antics.tsx`) take a fixed time, which the server waits before
   a bot goes on; `skipShow` cuts the entrance short.

Timers (bot pauses, sweeping a trick, the next round) live in the room and are set again from the state
after a restart. All waits are in `timings.ts`. With nobody connected, nothing advances.

## Staying connected

`net.ts` keeps one WebSocket, checks it on every wake-up (`visibilitychange`, `pageshow`, `online`) and
every 10 seconds, and retries quickly. "Reconnecting…" appears after 2 seconds. A move made without a
connection is sent again when it returns. A saved token signs in silently; on another device you tap your
name. The newest page of a person has the seat.

When a table goes, `closed` tells every phone that still has it open why: the host ended the game or left the
lobby, or nothing happened for 15 minutes. A phone that was offline hears it when it asks for its seat.
`PROTOCOL` in `protocol.ts` goes up whenever messages change; pages from before then reload themselves.

## Data

SQLite in `data/lan.db`, or `online.db` in production: profiles, sessions,
rooms with their games, actions, and finished games for the leaderboard. A game is recorded when its tenth
round is scored.

Guests are profiles too, but `name_key` holds "guest" and their ID instead of the name. So they are on no
list, never take a name, and can't be signed in to. A deleted profile is marked the same way with "gone",
since a game may still need a name for the seat, and the row is removed once no table does. Finished games
keep the names people had then.

The leaderboard is computed from finished games each time, so its definitions can
change without migrating anything.

## Safety, sized for a family

Everything from a phone is checked against a schema. Guessing room
codes is limited. There are no PINs: at home whoever is in the family can sign in as anyone. Online, signing in
on a new phone needs the family passphrase, and five wrong ones mean a minute's wait. The phone keeps a
token, never the passphrase, and signing out gives up both.
A table's QR code and Share link replace it with a random key, good until that game starts. The family list
and the leaderboard are sent only to pages that gave the passphrase or are signed in, and not to guests.

Online, a name with a phone that was used in the last 30 days is guarded (`isGuarded` in `hub.ts`). A new phone
sends `signIn` with a random ticket and is refused with `askOwner`, while `knocks` tells the owner's page and the
captain's. After `answerKnock` the phone signs in again with its ticket, which works once and for 10 minutes. It
may have lost its connection in between, or, as the home screen app on an iPhone, been closed. Knocks are kept in
memory only. The captain's ID is in the `meta` table, next to a salted hash of the passphrase that shows whether
it was changed.

## Testing

| Command                | What                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `npm test`             | rules, worked examples, properties, privacy, bots, server; seconds                                                      |
| `npm run test:browser` | several phones, two engines, a killed server, plain http on the LAN; about 15 minutes                                   |
| `npm run stress`       | 10,000 bot games with every action checked; about 10 minutes                                                            |
| `npm run bench`        | bot win rates                                                                                                           |
| `npm run screens`      | photographs every screen at 10 sizes, phone to desktop, into `.cache/screens` and checks for overflow and small targets |

In development, `/gallery` shows all art and `/scene` shows single screens in fixed states.
