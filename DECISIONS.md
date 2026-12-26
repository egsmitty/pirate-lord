# Decisions

You may want to change these:

- Whoever made the table is its host for good, and only they start, end or repeat a game. The hat moves
  only if they leave the lobby. If the host is away for a minute, anyone may put in a First Mate.
- "Play vs bots" opens a lobby with three Deckhands, so level and crew can still be changed.
- "Play again" returns everyone to the lobby with the same crew; the host taps it.
- A locked phone counts as away.
- A First Mate standing in plays silently. The person gets the seat back just by returning.
- Between tricks and while bidding no card can be picked, so an early tap never lands in the wrong moment.
- I sit in the row of players too, always last, so the turn can be followed all the way round. A banner
  crosses the screen when it is my turn; taps go through it.
- Tablets and computers show the phone game enlarged as a whole (`scaleFor` in `device.ts`).
- A result is recorded as soon as round 10 is scored.
- Statistics leave out rounds a bot bid for you, and games where it bid more than two.
- No PINs, although the spec has them: the family asked. Tap your name and you're in; online, each phone
  types the family passphrase once. So anyone in the family can sign in as anyone else.
- The QR code and Share link of a table carry a secret key: whoever scans it needs no passphrase, until
  that game starts. The four letters alone are not enough, as they could be guessed.
- The Pirate Lord wins wherever he is played, but captures (+30) only Pirates played before him. The spec
  counted later ones too; the family plays it this way. Its two worked examples were changed to match.
- When all bids are in, "Yo ho ho!" shows them in a circle until everyone has tapped "Start round", or for a
  minute at most. Phones that are away don't hold up the table.
- Who goes first is shown while bidding, since it matters for the bid.
- The host picks the speed, in the lobby or the menu: Calm, Steady (the default) or Quick. It sets how long
  bots think and how long a trick stays; the antics of special cards always get their two seconds.
- A shared link opens a new profile, not the list of names. On a phone that is already signed in it asks
  who is coming. A name in use on another phone is never taken over without asking "Are you ...?".
- From five players on, the others sit in one row of upright tiles, in playing order.
- In rounds 1 and 2 a finished trick stays half a second longer, to read why it was won.
- The 14s show their bonus instead of a crown, since a crown marks the winning card.
- Online, the family list is visible to anyone with the address, because that is how you sign in.
- An empty lobby is dropped after a day, a game after 7 days.

Technical:

- better-sqlite3 pinned to 12.9.0 (Windows prebuilt binary for Node 20).
- Shuffle uses sfc32, 128 bits of state.
- First Mate bids trust learned chances at 80%; see docs/AI.md.
- Benchmarks share a tied win.
- Fly.io recommended for online play; see docs/DEPLOY.md.
