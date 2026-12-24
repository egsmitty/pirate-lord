# Pirate Lord

Family card game for phones. `SPEC.md` is the authority on rules and behavior.

- Check with `npm run verify`. UI or server changes: also `npm run test:browser`. Layout: `npm run screens`.
- `packages/engine` is pure. Only the server decides rules; the client draws `PlayerView`s. Lint enforces it.
- Never send a seat anything that isn't in `viewFor`.
- Never weaken a test or a bot target to make it pass. Report misses in `PROGRESS.md`.
- better-sqlite3 is pinned to 12.9.0: later 12.x have no prebuilt Windows binary for Node 20.
- Log choices in `DECISIONS.md` and extra ideas in `IDEAS.md`.
