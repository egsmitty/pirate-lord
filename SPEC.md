# Pirate Lord: build specification

This file is the source of truth. Read all of it before doing anything, and re-read the relevant section at each milestone and after any context compaction.

<context>
## Why this exists

I'm a computer science student. I want a pirate trick-taking card game my family can play together on their phones, in the same house or far apart, with computer pirates filling empty seats. Some players are not technical: joining must be effortless, and the game must do all the scoring.

## What matters, in order

1. The rules and scoring are exactly right.
2. It never loses a game in progress when a phone locks, drops or reloads.
3. It is easy for any relative to join and play.
4. It looks and feels like a storybook pirate adventure.
5. The bots are good company and good opponents.
6. The code is clear enough for me to learn from.

Earlier items win conflicts. Be ambitious about quality within this spec, not about adding features. Items marked "default" are yours to change with a note in `DECISIONS.md`. Rules, scoring and the definition of done are fixed.

## Originality

The game is called **Pirate Lord**, and so is its highest card. Use original art, wording, characters and code. Don't use the names, art or rulebook text of any commercial card game. Keep the title and card names in one strings file.
</context>

<rules>
## Rules

Follow this section even where you remember published versions differently. There are no mermaids, sea monsters, loot cards or pirate powers.

### Deck: 68 cards
- Four suits, numbered 1 to 14: **Parrot** (green), **Map** (purple), **Treasure Chest** (gold), **Jolly Roger** (black, always trump).
- 5 **Escape**, 5 **Pirate**, 1 **Tigress**, 1 **Pirate Lord**.

### Game
- 2 to 8 seats, any mix of people and bots.
- 10 rounds. Round r deals r cards each, but never more than floor(68 / seats): 9 at seven seats, 8 at eight seats.
- The whole deck is shuffled every round.
- First dealer is random; the deal passes left each round. The player left of the dealer leads the first trick.

### Bidding
After seeing their hand, everyone secretly bids how many tricks they will take, from 0 to the number of cards dealt. Bids are revealed together once all are in. A bid can be changed until the last one arrives and never after.

### Playing a trick
- Play goes clockwise. Each seat plays one card. The winner leads the next trick.
- The **led suit** is set by the first numbered card, provided only Escapes came before it. If the first non-Escape card is a Pirate or the Pirate Lord, the trick has no led suit.
- If there is a led suit and you hold it, you must play it or a special card (Escape, Pirate, Tigress, Pirate Lord). Specials are always legal. This applies to Jolly Roger too: you can't trump while holding the led suit.
- The **Tigress** is declared as a Pirate or an Escape when played and then behaves exactly like it, including for leading.

### Who wins, checked in this order
1. The Pirate Lord, if played.
2. Otherwise the first Pirate played (a Tigress played as Pirate counts).
3. Otherwise the highest Jolly Roger.
4. Otherwise the highest card of the led suit. Off-suit colored cards never win.
5. If every card is an Escape, the first one played.

### Scoring
| Result | Points |
|---|---|
| Bid 1 or more, exact | +20 × bid |
| Bid 1 or more, missed | −10 × the difference |
| Bid 0, took nothing | +10 × cards dealt this round |
| Bid 0, took any | −10 × cards dealt this round |

"Cards dealt" is the real hand size, including the cap at 7 or 8 seats.

**Bonuses, only when your bid is exact:**
- +10 for each Parrot, Map or Chest 14 in tricks you won
- +20 for the Jolly Roger 14 in tricks you won
- +30 for each Pirate captured by your Pirate Lord (a Tigress played as Pirate counts)

A 14 counts whoever played it. After round 10 the highest total wins; ties share the win. Scores can be negative.

### Two seats: the Ghost
With exactly two seats, deal a third face-down hand to "the Ghost".
- The Ghost doesn't bid or score. It plays the top card of its hand, unseen until flipped, and ignores follow-suit. Its Tigress is always an Escape.
- The two players alternate as round starter. The Ghost plays second in a trick, except when it won the previous trick: then it leads, followed by the round starter and then the other player.
- Players follow suit normally, including a suit the Ghost leads.
- Whatever the Ghost wins is lost: its 14s score for nobody. A Pirate the Ghost played still earns +30 if your Pirate Lord captures it.
- Example, with Ana starting the round: trick 1 is Ana, Ghost, Ben. If the Ghost wins, trick 2 is Ghost, Ana, Ben. If Ben then wins, trick 3 is Ben, Ghost, Ana.

### Worked examples
These were checked by program against the rules above. Turn every one into a test before writing the engine. If your engine disagrees with one, the engine is wrong; if an example seems to contradict the rules text, stop and tell me.

Notation: P Parrot, M Map, C Chest, J Jolly Roger; `Tig:P` and `Tig:E` are the Tigress declared as Pirate or Escape.

| Played, in order | Winner | Bonus cards in it | Shows |
|---|---|---|---|
| P7, P12, M14, P3 | P12 (#2) | 10 | off-suit 14 never wins |
| P14, J1, P9 | J1 (#2) | 10 | any Jolly Roger trumps |
| M5, J3, J11, M13 | J11 (#3) | 0 | highest Jolly Roger |
| Esc, C4, C9, M14 | C9 (#3) | 10 | Escape leads, next number sets the suit |
| Esc, Esc, Esc | Esc (#1) | 0 | all Escapes |
| Esc, Pirate, J14 | Pirate (#2) | 20 | Pirate beats the black 14 |
| Pirate, J14, Pirate | Pirate (#1) | 20 | first Pirate wins |
| J14, Pirate, Lord | Lord (#3) | 50 | Lord captures one Pirate, plus black 14 |
| Lord, Pirate, Pirate | Lord (#1) | 60 | Lord captures two Pirates |
| Tig:P, Pirate | Tig:P (#1) | 0 | Tigress as Pirate, played first |
| Pirate, Lord, Tig:P | Lord (#2) | 60 | captured Tigress counts as a Pirate |
| Tig:E, M2, M8 | M8 (#3) | 0 | Tigress as Escape leads, Map is led |
| M8, Tig:E, P14 | M8 (#1) | 10 | Tigress as Escape never wins here |
| Esc, Tig:E | Esc (#1) | 0 | Tigress counts as an Escape |
| J2, J9, P14 | J9 (#2) | 10 | Jolly Roger led |
| P4, Esc, M12, J1 | J1 (#4) | 0 | lowest trump still wins |

Legal plays:

| Trick so far | Hand | May play |
|---|---|---|
| P9 | P2, J14, M5, Esc | P2, Esc |
| P9 | J3, M5, Pirate | J3, M5, Pirate |
| Esc | P2, J5, M7 | P2, J5, M7 |
| Pirate, P9 | P2, J5 | P2, J5 |
| Esc, M4 | M1, J14, Lord | M1, Lord |
| J2 | J5, P14, Tig | J5, Tig |
| Tig:E, C3 | C1, P1 | C1 |
| Lord | J1, P1 | J1, P1 |

Round scores (bonus means bonus cards captured, whether or not they count):

| Bid | Took | Cards dealt | Bonus captured | Score |
|---|---|---|---|---|
| 3 | 3 | 7 | 0 | +60 |
| 3 | 5 | 7 | 0 | -20 |
| 4 | 1 | 6 | 0 | -30 |
| 0 | 0 | 7 | 0 | +70 |
| 0 | 2 | 9 | 0 | -90 |
| 0 | 0 | 8 | 0 | +80 |
| 2 | 2 | 5 | 30 | +70 |
| 1 | 1 | 4 | 60 | +80 |
| 2 | 3 | 8 | 50 | -10 |
| 1 | 1 | 3 | 40 | +60 |
| 1 | 1 | 6 | 30 | +50 |
| 2 | 0 | 2 | 0 | -20 |
</rules>

<experience>
## Player journey

1. **Open the link.** Pick your name from the family list, or make one: name (unique ignoring case, 2–14 characters), avatar, 4-digit PIN. The phone remembers you.
2. **Home:** Continue (shown when you have a game in progress, with its round), Create game, Join game, Play vs bots, Leaderboard, How to play.
3. **Create:** you are host. The lobby shows a 4-letter room code, a QR code that opens the join link directly, the link itself as selectable text, and a Share button where the browser has one. Codes use only consonants, without L, which avoids look-alikes and most accidental words; skip any that still look rude.
4. **Join:** scan, tap the link, or type the code (any case). No downloads.
5. **Lobby:** seats around a ship's table. The host adds or removes bots, picks each bot's character and level (default Deckhand), reorders seats, removes a person, and starts.
6. **Round:** deal, bid, reveal, tricks.
7. **Round scorecard:** appears automatically after every round.
8. **End:** podium, full 10-round scorecard, highlights (boldest exact bid, best bonus, worst miss), "Play again" with the same crew.

A started game can't be joined by someone new; anyone already in it can come back.

**How to play** is five swipeable pages using the real card art: the aim (bid exactly), suits and following, the special cards and who beats whom, scoring and zero bids, bonuses.

## Screens in detail

**Game table**
- Header: round, cards dealt, and the bid balance ("Bids 7 for 6 tricks").
- Opponents around the top and sides: avatar, name, tricks taken / bid, score, whose turn, connection state.
- The current trick in the middle, each card labelled with its player, the winning card so far gently marked.
- My hand along the bottom, sorted by suit then rank. Illegal cards are dimmed; tapping one says why ("You must follow Parrot").
- Playing a card: tap to lift, tap again or swipe up to play. Never one accidental tap. You can lift a card while waiting; it plays only on your turn. The Tigress opens two buttons, "As Pirate" and "As Escape".
- Your turn: a glowing brass edge around your hand and a short banner, plus vibration on Android. iPhones can't vibrate from a web page, so the visual cue has to be unmissable on its own.
- "Last trick" shows who played what and who won.
- Always visible: **Rules** and **Scores**.

**Bid screen:** my hand stays visible. Large number buttons, then "Lock it in": your bid may be the last one and can't be undone. Under the choice, show what it is worth ("Exact: +40", or for zero "+60 if you take nothing, −60 if not"). Show who has locked in, never the numbers.

**Round scorecard:** one row per player: bid, tricks, bid points, each bonus named, round total, new total, change in rank. The round advances when all connected people tap "Next round" or after 30 seconds. The full sheet is one tap away at any time and scrolls with player names pinned.

**Rule card:** an overlay openable at any moment without losing your place: suits and trump, the win order as pictures, follow-suit, scoring and bonuses. It never pauses others.

**Leaderboard:** ranked by wins. Filters: all games or humans-only games. Bots are never ranked. Definitions:
- A game counts for you if it finished all 10 rounds and a bot bid for you in no more than 2 of them.
- Win: the highest total; everyone tied for it gets one.
- Win rate, average score, best single round.
- Edge: your wins divided by an even chance at each table size (the sum of 1 ÷ seats), so two-player and eight-player games compare fairly.
- Exact-bid rate over all rounds you bid; zero-bid success.
- Pirates captured by your Pirate Lord, whether or not the bonus scored.
- Head-to-head: for any two people, how often each finished above the other.

## Orientation and devices

iPhone Safari and Android Chrome, portrait and landscape. The browser's toolbars eat much of the screen, so design to the visible area, not the phone's screen size. Design floor: **360×550 portrait** and **667×320 landscape**.

Design each orientation on purpose. These layout budgets fit the floors (default):

- **Portrait:** header 44; opponents in up to two rows of chips, 92; trick grid up to 4 × 2 cards of 56×78 with names, 190; my bid and tricks, 24; hand, 146. With 6 or more cards the hand is two rows of up to 5 (cards 64×90, the back row showing 46), because ten overlapped cards in one row would leave about 31 px to tap.
- **Landscape:** opponents in side rails about 108 wide; trick grid (cards 44×62) between them with Rules and Scores above it; hand in one overlapped row across the full width, about 96 tall.

Rotating mid-turn keeps all state, including a lifted card. Respect safe areas and use dynamic viewport units. Touch targets at least 44 px. The page never scrolls or zooms by accident during play. Offer add to home screen, and keep the screen awake, where the browser allows it.

## Look: storybook pirate

A hand-illustrated children's adventure book, warm and characterful, never grim. A wooden captain's table with a sea chart, lantern glow, rope and brass details. Parchment is for cards and panels only.

**Colors** (checked: all text pairings below meet WCAG AA, and the four suit colors stay far apart in color-blindness simulations):

| Token | Value | Use |
|---|---|---|
| parchment | #F4E6C3 | card faces, panels, light text |
| ink | #2A1E17 | text on parchment and on gold |
| parrot | #1F6B45 | Parrot banner, parchment text |
| map | #6A2C91 | Map banner, parchment text |
| chest | #E5A823 | Chest banner, ink text |
| jolly | #1C1A22 | whole Jolly Roger card, parchment text |
| sea / wood | #0F3D4C / #5A3A22 | table and frames, parchment text |
| brass | #E0B252 | highlights on sea or jolly |
| coral | #A8321F | warnings and misses |

**Type** (bundle them; all are OFL, from `@fontsource`): Pirata One for the title and big headings, Atkinson Hyperlegible for everything you need to read, IM Fell English optionally for banter and flavor.

**Cards** (ratio about 5:7):
- A top banner in the suit color holds a very large rank on the left and the suit icon on the right, within the top 45%, so a half-covered card still reads.
- Suit icons with clearly different silhouettes, tested at 16 px: a parrot's head, a folded map with an X, a banded chest, a skull-and-crossbones flag.
- Each special card has its own picture and a few words of help: Escape ("Never wins"), a little rowboat slipping away by lantern light. Pirate ("Beats every number"), five different people: eye patch and red bandana; tricorn and long braid; bald with a gold hoop; freckled youngster in a striped cap; grey hair and round spectacles. Tigress ("Pirate or Escape"), a captain in a tiger-striped coat. Pirate Lord ("Beats everything"), a broad plumed hat and sea-green cloak before a ship's wheel.

**Art:** all original SVG, drawn by you as components. One illustrator: flat shapes, one outline weight, three tones per color, light from the top left. Build a dev-only `/gallery` page showing every card at hand size and large, every icon and portrait. Screenshot it, critique it honestly and redraw, at least three passes, before wiring art into the game.

**Motion** (default; animations can be tapped past and are off with reduced motion):

| Moment | Time |
|---|---|
| Deal | under 1.2 s in total |
| Card to table | 250 ms |
| Bot pause before acting | 0.6–1 s |
| Finished trick held, winner highlighted | 1.4 s |
| Trick swept to the winner | 300 ms |
| Pirate Lord flourish | under 1 s |

A bot leading the next trick waits for the hold and sweep to finish. Animation is presentation only. Queue events and play them in order, but if the phone is more than a couple of seconds behind or has just woken, jump to the current state.

Colorblind-safe: never color alone. All text meets WCAG AA. Avoid emoji as art, gradient-blob backgrounds, generic dashboard cards and clip-art skulls. No chat, emotes or sound in this version.

## Game night: what happens when

| Situation | Result |
|---|---|
| Phone locks mid-turn | Table shows them away; unlocking returns them to the same screen |
| Browser closed, data cleared or new phone | Sign in with name and PIN, tap Continue, same seat |
| Same profile open twice | The newest wins; the other says so |
| Someone leaves | After 60 s the host may hand the seat to a First Mate; they can take it back at once |
| Host leaves | The next connected person becomes host |
| Host ends the game early | Asks to confirm; nothing is recorded |
| No person connected | Nothing advances |
| Server restarts or is updated | Game restored; phones reconnect, and reload if the protocol changed |
| Double tap, or two people tapping "Next round" | The extra one is quietly ignored |
| Forgotten PIN | I run `npm run reset-pin -- <name>`; document the online equivalent |
| Game untouched for 7 days | Dropped, not recorded |
</experience>

<bots>
## The bot crew

| Name | Personality | Style |
|---|---|---|
| Salty Marlowe | grumbling, cautious old sailor | cautious |
| Red Ines | proud duelist | bold |
| Finch | nervous lookout | loves a zero bid |
| Doc Quill | dry, precise surgeon | none |
| Pip | excitable cabin kid | random among near-equal choices |
| Widow Vance | sly card shark | at Captain, weighs rivals' scores more (0.35, not 0.2) |
| Big Tobias | cheerful cook | none |

Each has an illustrated portrait and can play at three levels. These recipes were tried in a throwaway prototype; follow them, and improve them only if the benchmarks say so.

### Deckhand (simple, some mistakes)
- **Bid:** add rough values: Pirate Lord .9, Pirate .7, Tigress .55, Escape 0; Jolly Roger 11–14 .65, 6–10 .35, 1–5 .15; other 14s .45, 12–13 .25, the rest .04. Multiply by (4 / seats)^0.7, add a random −0.5 to +0.5, round and clamp.
- **Play:** strength is Pirate Lord, Pirate, Jolly Roger by rank, other numbers by rank, Escape. If it still needs tricks, play the strongest card that would be winning right now, else the weakest. If it has enough, play the strongest card that would not be winning, else the weakest. One move in five is random.

### First Mate (good heuristics)
- **Two tables, learned by self-play** for every seat count and hand size: the chance a card takes a trick when its holder wants tricks (W), and when its holder bid zero (W0). Card kinds: each rank of the three colored suits pooled, each Jolly Roger rank, Escape, Pirate, Pirate Lord; the Tigress counts as a Pirate in W and an Escape in W0. Start from the Deckhand values, play about 30,000 rounds per seat count and hand size, replace values with observed frequencies, repeat three times, and commit the tables. To fill W0, force one random seat to bid zero in part of those rounds. This is a one-off background job.
- **Bid:** treating cards as independent, W gives the chance P(j) of taking j tricks. A bid k ≥ 1 is worth Σ P(j) × (20k if j = k, else −10 × |j − k|). A zero bid is worth (2 × P0 − 1) × 10 × cards dealt, where P0 is the product of (1 − W0). Bid the most valuable.
- **Play:** for each legal card, estimate the chance it ends up winning the trick, from unseen cards and the suits each player has shown they lack. Wanting tricks: if some card holds with 70% or better (certainty when playing last), play the weakest such card; otherwise play the likeliest winner if it has 45% or every remaining trick is needed; otherwise discard the weakest. Not wanting: play the card least likely to win, shedding the strongest among equals.

### Captain (simulation)
- Sample 30 possible deals of the unseen cards, matching hand sizes and shown voids.
- **Bid:** for every possible bid, play each sampled round out with First Mate play for everyone, the others bidding like First Mates and the Captain chasing that bid, and pick the best average score, bonuses included. Don't estimate a trick count once and score every bid against it: how you play depends on what you bid, and that shortcut cost the prototype 16 points of win rate.
- **Play:** try each legal card in each sample, finish the round with First Mate play, and score own round points minus 0.2 × the opponents' average. This makes it duck tricks it doesn't want and break other people's bids.
- 30 samples is enough: in the prototype 5, 15, 30 and 60 samples won 52%, 72%, 79% and 79% against a simpler First Mate. Use a fixed count, not a time limit, so decisions can be tested. Its slowest C++ decision took about 5 ms, so a much slower JavaScript version should still fit inside the bot pause; move bots to a worker thread if a decision ever blocks the server for more than 50 ms.
- With the Ghost, every bot treats the Ghost's play as one random unseen card.

### Style without sabotage
Style may only choose among bids whose value is within a small margin of the best: cautious takes the lowest (margin 10 points), zero-lover takes 0 (margin 10), bold takes the highest (margin 5, no more). Pip picks at random among bids within 5. At Deckhand, personality shows only in the banter. Never shift a bid by a whole trick: in the prototype, a bot that always bid one above its best estimate won 2% of games against three unchanged copies, and one below won 14%, where 25% is a fair share.

### Targets
Prototype results, one bot against copies of another:

| Matchup | Win rate | Fair share |
|---|---|---|
| First Mate vs 3 Deckhands | 59% | 25% |
| Captain vs 3 First Mates | 55% | 25% |
| Captain vs 5 First Mates | 44% | 17% |
| Captain vs 3 Deckhands | 78% | 25% |

`npm run bench` runs seat-rotated games, at least 1,000 per matchup, with confidence intervals. Required at 4 seats: First Mate wins at least 45% against Deckhands; Captain at least 45% against First Mates, with the interval above 35%; Captain's exact-bid rate beats First Mate's (prototype: about 72% against 60%); each character stays within 5 points of the plain bot at its level. The Captain assumes others play like First Mates, which flatters that benchmark, so report Captain against Deckhands too. Report misses honestly; never loosen targets, peek or special-case.

A bot receives only its own hand and public information. Test it: two games that differ only in unseen cards give the same decision when the bot's own random seed is the same.

### Banter
Short lines written in advance (no AI service), at least 8 per character for each of: bid, won trick, lost trick, made bid, missed bid, game won, game lost. Shown as a speech bubble. Family friendly, teasing but never mean, never hinting at cards held, at most one bubble at a time and roughly one per trick, no line twice in a game (stay silent instead). A toggle turns it off. Match these voices:

| Who | Sample lines |
|---|---|
| Marlowe | "Two tricks. No more. I've got knees to think of." / "Bah. The tide did that." |
| Ines | "Count them, friends. I'll wait." / "A scratch. I let you have it." |
| Finch | "Zero. Definitely zero. Please be zero." / "Oh no. That one's mine now." |
| Quill | "Precisely as diagnosed." / "A minor complication." |
| Pip | "I got one! Did everyone see?" / "Was that the good card? That was the good card." |
| Vance | "How generous of you, dear." / "I only take what's left lying about." |
| Tobias | "Stew's on me if I make this." / "Ha! Second helpings for you." |
</bots>

<architecture>
## Architecture

**Default stack:** TypeScript strict throughout; React and Vite client; Node server with WebSockets; SQLite; Vitest, fast-check and Playwright; ESLint and Prettier. One repository:

```
packages/engine   pure rules and scoring: no network, DOM, clock or Math.random
packages/bots     receive only player views
packages/server   rooms, authority, persistence, serves the built client
packages/client   the phone app; never decides a rule
```

Enforce boundaries with lint rules.

**The server is the only authority.** It shuffles, validates every action against a schema, runs bots and sends each connection only what that seat may see. Clients send intentions.

**Messages**
- After each change the server sends every seat a full snapshot of its view plus the events that just happened, for animation. No patching: a reconnect is just another snapshot.
- Each action carries a unique ID and the round, phase and trick it was made for. Ignore repeated IDs. Reject an action that no longer matches, or a card played out of turn, and answer with a fresh snapshot.
- Don't reject by a global version number: during bidding every other player's bid changes it, which would throw away valid bids. A new bid replaces your earlier one until the last bid arrives.
- The first message carries a protocol version.

**Engine:** an explicit state machine (lobby, dealing, bidding, playing, trick end, round end, game over). A game is config + seed + action log and replays exactly. Shuffle with a seeded generator with at least 128 bits of state, seeded from the system's secure random source, so nobody can search for the seed from their own hand.

**Staying connected**
- A dropped connection is normal: phones lock between turns all the time. Reconnect on `visibilitychange`, `pageshow` and `online`, with a heartbeat both ways. Show "Reconnecting…" only after 2 seconds.
- A stored token rejoins silently, but it is only a convenience. Signing in with name and PIN on any device must reclaim your seat, because storage can be empty: a new phone, cleared data, a site saved to an iPhone home screen (which doesn't share Safari's storage), or a new LAN address (a different site to the browser).
- Persist every accepted action before broadcasting, so a restart resumes games.
- No turn timer by default.

**Plain http on a home network** is not a secure context. Expect no service worker, screen wake lock, Share sheet, clipboard access, `crypto.randomUUID` or `crypto.subtle`, and no install prompt in Chrome. Detect features and degrade quietly. Make tokens and game IDs on the server; client action IDs can use `crypto.getRandomValues`, which still works. `localhost` counts as secure, so these bugs hide during development: test against the computer's LAN IP address too.

**Two ways to host, one codebase**
- `npm run lan`: starts everything on my computer and prints the local address and a QR code. The README covers: keep the computer awake and plugged in while playing, allow Node through the firewall, and use the main Wi-Fi, since guest networks often stop devices seeing each other.
- Online: a container or simple service I can deploy, with HTTPS. Research current hosting options and prices, recommend one, and write step-by-step `docs/DEPLOY.md`. The leaderboard needs storage that survives restarts and redeploys; check this for the host you recommend. If it sleeps when idle, show a friendly waiting screen and stay awake while a game is open. Don't create accounts or spend money; I will.
- LAN and online keep separate leaderboards. Export and import move one into the other: every game has a unique ID so importing twice changes nothing, and profiles are matched by name only after showing me the matches. The export holds PIN hashes, so say it is private.

**Safety, sized for a family game:** PINs stored only as salted slow hashes; after 5 wrong tries wait a minute; limit room-code guesses; creating a profile or room online requires a family passphrase that I set; collect no other personal data. A 4-digit PIN is weak by nature, so tell players not to reuse an important one.
</architecture>

<testing>
## Testing

- **Rules tests, each named:** every worked example above; follow-suit with and without the suit; specials always legal; Escape, Pirate or Pirate Lord leading; Tigress both ways; each step of the win order; all Escapes; hand caps at 7 and 8 seats; all four scoring rows; each bonus; no bonus on a missed bid; negative totals; ties; every Ghost rule.
- **Property tests:** 68 unique cards always accounted for; exactly one winner per trick; tricks taken sum to the hand size (including the Ghost's).
- **Privacy:** no message to a seat ever contains another hand, the deck, the seed or an unrevealed bid.
- **Stress:** 10,000 bot games across 2–8 seats with no crash or stuck state.
- **Multiplayer browser tests:** several Playwright contexts, in WebKit and Chromium at phone sizes, complete a game through the UI. Cover: all bids arriving at once; double taps; reload mid-turn; the socket dropping during bidding; rejoining by PIN from a fresh browser; server restart; host leaving; rotation; and one run against the LAN IP over plain http.
- **Look:** screenshot every screen at 360×550, 375×629, 390×664 and 412×839 (portrait) and 667×320, 750×342 and 863×360 (landscape). Include the crowded cases: 8 seats with 8 cards, 6 seats with 10 cards, and 2 seats with the Ghost. Inspect, zoom, fix, and repeat for at least two passes.
- **Real phones:** you can't test these, so write me a 10-minute checklist in `docs/PHONE-CHECK.md`, including lock and unlock, rotate, and save to home screen.
- After the engine and again at the end, a fresh subagent compares code and tests against this file and reports correctness gaps only.
- Never weaken, skip or special-case a test to get it passing.
</testing>

<milestones>
## Milestones

Each ends with `npm run verify` (types, lint, tests, build) passing, a git commit and an updated `PROGRESS.md`.

0. Plan, scaffold, `CLAUDE.md`, worked examples as failing tests.
1. Engine and scoring; rules review.
2. Server: rooms, views, messages, persistence, reconnects, Deckhand bots.
3. Card gallery and theme, then a playable game on phones in both orientations, with scorecard and rule card.
4. Profiles, PINs and leaderboard.
5. First Mate, Captain, characters, banter, benchmarks.
6. Art, animation and polish; screenshot passes.
7. LAN command, deploy guide, export/import, hardening, final review, `README.md`, `docs/ARCHITECTURE.md`, `docs/AI.md`.
</milestones>

<working_style>
## How to work

- Tell me your plan in a few sentences, then start without waiting.
- Give a short update when you start a new part. Keep going until the definition of done holds; a finished milestone or a summary is not a stopping point.
- Decide reasonable things yourself and log them. Ask only if the rules here contradict each other, or a step would destroy work, need an account, key or money, or change things on this computer beyond the project. Installing npm packages and test browsers is fine.
- Show evidence when you say something works: command output or screenshots.
- Keep `npm test` fast; run long simulations separately and leave some CPU free.
- Check library docs or types instead of guessing. Put extra ideas in `IDEAS.md` rather than building them.
</working_style>

<definition_of_done>
## Definition of done, each shown in the conversation

- [ ] `npm ci` then `npm run verify` passes
- [ ] All named rules tests and every worked example pass
- [ ] 10,000-game stress run is clean
- [ ] Multiplayer browser tests pass, including simultaneous bids, rejoin by PIN and restart
- [ ] A game plays over the LAN IP address on plain http
- [ ] `npm run lan` prints an address and QR code
- [ ] Privacy tests pass for views and bots
- [ ] Benchmarks reported against targets
- [ ] Card gallery and screenshots reviewed in both orientations
- [ ] Leaderboard survives a server restart
- [ ] All docs written, including deploy guide and phone checklist
</definition_of_done>

Finish with a short report: how to start it, what to check on real phones, what is unfinished, benchmark results and decisions I may want to change.

Now read this whole file, tell me your plan briefly, and begin milestone 0.
