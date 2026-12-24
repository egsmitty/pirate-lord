# Pirate Lord

A pirate trick-taking card game for 2 to 8 people, each on their own phone. Bots fill empty seats.

## Play at home

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```
npm ci          # once
npm run lan
```

On Windows you can also double-click `Pirate Lord.cmd`, which does both and opens the game
in a window the size of an iPhone 16.

Scan the QR code with every phone, or type the address it shows.

- Keep the computer awake and plugged in while you play.
- The first time, Windows asks about the firewall: allow Node on **private** networks.
- Put the phones on the main Wi-Fi. Guest networks often stop devices from seeing each other.
- Ctrl+C stops the game. A game in progress is saved and goes on when you start again.

Profiles and the leaderboard are in the `data` folder.

| Command                                          | What                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| `npm run reset-pin -- Grandma Jo`                | gives someone a new PIN                                                          |
| `npm run export` / `npm run import -- file.json` | moves the leaderboard; **the file holds PIN hashes, keep it private**            |
| `npm run dev`                                    | development, at http://localhost:5173                                            |
| `npm run verify`                                 | types, lint, tests, build                                                        |
| `npm run test:browser`                           | whole games on simulated phones (once: `npx playwright install webkit chromium`) |

To play with people elsewhere, see [docs/DEPLOY.md](docs/DEPLOY.md). Also:
[how it is built](docs/ARCHITECTURE.md), [the bots](docs/AI.md),
[phone checklist](docs/PHONE-CHECK.md), [decisions](DECISIONS.md), [progress](PROGRESS.md).
