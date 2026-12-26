# Progress

All seven milestones are built. Checked on 24 December 2026:

- Stress: 10,000 games at 2 to 8 seats, 4,038,225 actions checked, all replayed, no failures.
- Browser: 30 of 30 passed in WebKit and Chromium, including a whole game over the LAN address on plain
  http, a killed server, and the leaderboard after a restart.
- Screens: 41 screens at 7 sizes, no overflow or small targets found; looked at in several passes.
- Final independent review: no rule or scoring errors; its 12 findings are fixed, and the fixes were reviewed again. Tests cover the
  server ones, the stuck card and lost remarks.
- 187 tests pass, with types and lint clean.
- Bids revealed in a circle, the Pirate Lord's entrance, special-card effects and QR invites were added
  after that; three more reviews (design, function, enjoyment) were followed in full.
- After the first family games: bids stay until everyone taps "Start round", who goes first shows while
  bidding, the host sets the speed, every special card and every winning card has its own antics, shared
  links lead to a new profile, five to eight players sit in one row, and the Pirate Lord captures only
  Pirates played before him.
- Then: tablets and computers show the game enlarged, a banner says when it is your turn, you sit in the
  row of players, nothing can be picked between tricks, and only whoever made the table is host. A card
  led right after winning no longer flies off with the old trick.
- Then: names and leaderboard wait for the passphrase, four more pictures, lobbies close when the host leaves
  or after 15 quiet minutes, and a Tigress played as an Escape rows away in the boat herself.
- And: friends can play as guests, and the leaderboard opens on games without bots. Profiles can be
  changed or deleted, and phones no longer keep the passphrase.
- And: online, a name can only be used on another device if its owner or the captain says yes.
- Benchmarks, 1,000 games each, measured before that last rule change; every target met:

```
mate vs 3 deckhands                wins  56.5% ± 3.0%  (fair 25.0%)  exact bids 62.0% vs 53.2%  target at least 45%: met
captain vs 3 mates                 wins  60.1% ± 3.0%  (fair 25.0%)  exact bids 73.0% vs 59.7%  target at least 45%, interval above 35%: met
captain vs 5 mates                 wins  57.5% ± 3.0%  (fair 16.7%)  exact bids 74.2% vs 65.0%
captain vs 3 deckhands             wins  82.3% ± 2.3%  (fair 25.0%)  exact bids 74.4% vs 52.6%
Marlowe (mate) vs 3 plain mates    wins  28.1% ± 2.7%  (fair 25.0%)  exact bids 65.1% vs 60.4%  target 20% to 30%: met
Ines (mate) vs 3 plain mates       wins  20.4% ± 2.5%  (fair 25.0%)  exact bids 57.2% vs 61.7%  target 20% to 30%: met
Finch (mate) vs 3 plain mates      wins  26.8% ± 2.7%  (fair 25.0%)  exact bids 61.7% vs 61.0%  target 20% to 30%: met
Pip (mate) vs 3 plain mates        wins  22.8% ± 2.5%  (fair 25.0%)  exact bids 59.9% vs 61.9%  target 20% to 30%: met
Marlowe (captain) vs 3 plain captains wins  20.1% ± 2.5%  (fair 25.0%)  exact bids 59.9% vs 59.8%  target 20% to 30%: met
Ines (captain) vs 3 plain captains wins  27.1% ± 2.7%  (fair 25.0%)  exact bids 59.8% vs 60.4%  target 20% to 30%: met
Finch (captain) vs 3 plain captains wins  22.3% ± 2.5%  (fair 25.0%)  exact bids 59.5% vs 59.9%  target 20% to 30%: met
Pip (captain) vs 3 plain captains  wins  24.1% ± 2.6%  (fair 25.0%)  exact bids 60.0% vs 60.2%  target 20% to 30%: met
Vance (captain) vs 3 plain captains wins  24.8% ± 2.6%  (fair 25.0%)  exact bids 59.2% vs 60.1%  target 20% to 30%: met
```

## Not done

- Real phones: docs/PHONE-CHECK.md.
- The Docker image was never built, as there is no Docker here. Its steps were carried out by hand.
