# Pirate Lord

A pirate trick-taking card game for 2 to 8 people, each on their own phone, tablet or computer. Bots fill
empty seats.

Bid how many tricks you will win, then win exactly that many. Ten rounds, from one card each to ten. The
rules are in the game, under "How to play" and "Rules".

## At the table

- **Join** by scanning the table's QR code, tapping a shared link or typing its four letters.
- **Host:** whoever makes the table. Only they add bots, set the speed, start, end or repeat a game. If they
  leave the lobby it closes; so does a lobby where nothing happens for 15 minutes.
- **Somebody's phone died?** Their seat waits for them. After a minute a First Mate, a bot, can play on until
  they are back.
- **Your profile:** "Customize profile" on the home screen changes your name or picture, or deletes you.
- **Guests** play like anyone, but stay off the family's list and leaderboard.
- **The Tigress** is a Pirate or an Escape, as you choose. As an Escape she rows away in the boat.
- **The leaderboard** opens on games between humans only; "All games" adds those with bots.

## Play at home

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```
npm ci          # once
npm run lan
```

On Windows you can also double-click `Pirate Lord.cmd`, which does both and opens the game
in a window the size of an iPhone 16.

Scan the QR code with every phone, or type the address it shows. Every table has a QR code of its own
that leads straight to it.

- Keep the computer awake and plugged in while you play.
- The first time, Windows asks about the firewall: allow Node on **private** networks.
- Put the phones on the main Wi-Fi. Guest networks often stop devices from seeing each other.
- Ctrl+C stops the game. A game in progress is saved and goes on when you start again.

Profiles and the leaderboard are in the `data` folder.

## For the computer

| Command                                          | What                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| `npm run export` / `npm run import -- file.json` | moves the leaderboard                                                            |
| `npm run dev`                                    | development, at http://localhost:5173                                            |
| `npm run verify`                                 | types, lint, tests, build                                                        |
| `npm run test:browser`                           | whole games on simulated phones (once: `npx playwright install webkit chromium`) |

## Play with people elsewhere

[docs/DEPLOY.md](docs/DEPLOY.md) puts it online. There a family passphrase keeps strangers out: until it is
typed, no names and no leaderboard are shown. A table's QR code or link lets people in without it, until that
game starts.

Online, **your phone is the key to your name**. Whoever wants to sign in as you on another device has to be let
in: tap "Yes, that's me" on the one that is signed in. A name that no phone is signed in to, or that nobody
used for 30 days, only takes the passphrase. **The captain** can let anyone in, sign out a lost phone and remove
somebody, under "Customize profile", "Manage the crew".

More: [how it is built](docs/ARCHITECTURE.md), [the bots](docs/AI.md),
[phone checklist](docs/PHONE-CHECK.md), [decisions](DECISIONS.md), [progress](PROGRESS.md).
