# The bots

A bot gets the same view as a player, plus a random seed. Tests check that two games differing only in
unseen cards give the same decision.

- **Deckhand** adds up rough card values and plays simply, with one random move in five.
- **First Mate** bids from tables of how often each card takes a trick, learned by self-play
  (`npm run learn`), and estimates each card's chance while playing.
- **Captain** imagines 30 ways the unseen cards could lie and plays each to the end for every choice.
  Its slowest decision measured alone was 19 ms, so it needs no worker thread.

Characters may only choose among bids worth nearly as much as the best one.

## What tuning changed

Cards aren't independent, so bidding on the learned chances at face value was too bold: cautious Marlowe
beat plain First Mates in 35% of games. The First Mate now trusts the chances at 80% (`TRUST` in
`mate.ts`). In 2,000-game runs this raised exact bids from 56% to about 62%, and brought all four styles
within 5 points of fair. The tables were relearned afterwards.

## Benchmarks

Run `npm run bench`; results are in [PROGRESS.md](../PROGRESS.md).
