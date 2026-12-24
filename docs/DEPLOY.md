# Putting it online

You only need this to play with people who aren't on your Wi-Fi. At home, `npm run lan` is enough.

## Recommendation: Fly.io

Checked on 24 December 2026. Prices change, so look at the linked pages before you decide.

| Host                                            | Cost for this game                                                                          | Leaderboard survives redeploys?                                                                                 | When idle                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **[Fly.io](https://docs.fly.io/about/pricing)** | $3.69 a month if it never slept (512 MB), plus $0.15 per GB of disk. Asleep, you pay cents. | Yes, on a volume, with [daily snapshots kept 5 days](https://docs.fly.io/volumes/overview)                      | Sleeps, wakes in a few seconds                                                                  |
| [Railway](https://docs.railway.com/pricing)     | $5 a month, usage included                                                                  | Yes, on a volume ($0.15 per GB)                                                                                 | Can sleep; the first visit [may show an error](https://docs.railway.com/reference/app-sleeping) |
| [Render](https://render.com/pricing)            | $7 a month plus $0.25 per GB of disk                                                        | Only on a paid service                                                                                          | Paid: always on                                                                                 |
| Render free                                     | $0                                                                                          | **No.** [Free services can't have a disk](https://render.com/docs/free), so every restart wipes the leaderboard | Sleeps after 15 minutes, wakes in about a minute                                                |

Fly.io is the cheapest one that keeps the leaderboard and sleeps by itself. A card is needed beyond
the small trial credit. The `Dockerfile` works on any of them.

**How sleep behaves here:** the server stops when no phone is connected. A phone with the game open
is a connection, so it stays awake during play. The first visitor afterwards sees the game's waiting
screen for a moment. Every move is saved before it is shown, so even an unlucky stop loses nothing.
Fly's pages don't say in so many words that an idle WebSocket counts as a connection. If the server
ever stops in the middle of an evening, set `min_machines_running = 1` in `fly.toml`.

## Step by step

You make the account; everything else is commands in this folder.

1. Sign up at <https://fly.io> and install the tool, in PowerShell:
   `powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"`. Open a new window, then `fly auth login`.
2. Pick a name nobody has, for example `smith-pirates`. The address becomes
   `https://smith-pirates.fly.dev`. Create the app:

   ```
   fly apps create smith-pirates
   ```

   Put the same name after `app =` in `fly.toml`, and a [region](https://fly.io/docs/reference/regions/)
   near you after `primary_region =`.

3. Make the disk that holds profiles and the leaderboard, in the same region:

   ```
   fly volumes create pirate_data --size 1 --region iad
   ```

   Fly warns that one volume isn't a backup. That's true; see "Backups".

4. Choose the family passphrase. It is asked when someone makes a profile or, once per phone, opens a
   table. Without it the server refuses to start.

   ```
   fly secrets set FAMILY_PASSPHRASE="something only we know"
   ```

5. Launch, with exactly one machine, because the game lives in one place:

   ```
   fly deploy --ha=false
   ```

6. Open the address, make a profile and start a table. Send the family the link and the passphrase.

**Updating:** `fly deploy --ha=false` again. Games in progress carry on; phones reconnect and reload
by themselves.

## Looking after it

Open a shell on the server with `fly ssh console`. If it says no machine is running, open the game in
a browser first to wake it. Then:

```
cd /app
export NODE_ENV=production DATA_DIR=/data
node packages/server/dist/reset-pin.js Grandma Jo      # a new PIN; signs that person's devices out
node packages/server/dist/export.js /data/export.json  # everything, for a backup or a move
```

**Backups.** Now and then, after the export above:

```
fly ssh sftp get /data/export.json
```

The file holds PIN hashes, and a 4-digit PIN is easy to work out from one. **Keep it private**, and
delete the copy on the server: `fly ssh console -C "rm /data/export.json"`.

## Moving games between home and online

The two keep separate leaderboards. To add the games from home to the online one:

```
npm run export -- home.json                       # on your computer
fly ssh sftp put home.json /data/home.json
fly ssh console
  cd /app; export NODE_ENV=production DATA_DIR=/data
  node packages/server/dist/import.js /data/home.json         # only shows who matches whom
  node packages/server/dist/import.js /data/home.json --yes   # does it
  rm /data/home.json
```

People are matched by name, and the first command shows the matches before anything changes. Every
game has its own ID, so importing twice changes nothing. The other way round, use
`npm run import -- export.json` at home, with the game stopped.

## Another host

Anything that runs a container, keeps a disk and passes WebSockets through works:

- mount the disk at `/data`, and set `FAMILY_PASSPHRASE`
- run **one** instance
- put https in front (the hosts above do); the server trusts the host's proxy for visitors' addresses
- health check: `GET /healthz`
