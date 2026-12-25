# Decisions

You may want to change these:

- An explicit "Leave" passes the host role on at once; a dropped connection does after 10 seconds.
- "Play vs bots" opens a lobby with three Deckhands, so level and crew can still be changed.
- "Play again" returns everyone to the lobby with the same crew; anyone may tap it.
- A locked phone counts as away.
- A First Mate standing in plays silently. The person gets the seat back just by returning.
- The winner of a trick may lead the next one before the old one is swept away.
- A result is recorded as soon as round 10 is scored.
- Statistics leave out rounds a bot bid for you, and games where it bid more than two.
- No PINs, although the spec has them: the family asked. Tap your name and you're in; online, each phone
  types the family passphrase once. So anyone in the family can sign in as anyone else.
- The QR code and Share link of a table carry a secret key: whoever scans it needs no passphrase, until
  that game starts. The four letters alone are not enough, as they could be guessed.
- When all bids are in, "Yo ho ho!" shows them in a circle for 5 seconds; the Pirate Lord's entrance takes
  2.6. Anyone can skip on their own phone; bots go on once everybody has skipped.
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
