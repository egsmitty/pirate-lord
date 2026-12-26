import { useEffect, useState } from 'react';
import type { Leaderboard, LeaderboardRow } from '@pirate/server/protocol';
import { app } from '../app/app';
import { plural, total } from '../app/words';
import { Button, Sheet } from '../app/ui';
import { Portrait } from '../art/Portrait';

const percent = (rate: number | null) => (rate === null ? '–' : `${Math.round(100 * rate)}%`);

export function LeaderboardScreen({ onBack }: { onBack: () => void }) {
  const [humansOnly, setHumansOnly] = useState(true);
  const [board, setBoard] = useState<Leaderboard | null>(null);
  useEffect(() => {
    let current = true;
    app
      .ask('leaderboard', { humansOnly })
      .then((data) => current && setBoard(data))
      .catch((error: Error) => app.note(error.message));
    return () => void (current = false);
  }, [humansOnly]);
  return <LeaderboardView {...{ board, humansOnly, setHumansOnly, onBack }} />;
}

export function LeaderboardView({
  board,
  humansOnly,
  setHumansOnly,
  onBack,
}: {
  board: Leaderboard | null;
  humansOnly: boolean;
  setHumansOnly: (on: boolean) => void;
  onBack: () => void;
}) {
  const [open, setOpen] = useState<LeaderboardRow | null>(null);
  return (
    <main className="screen leaderboard">
      <header className="bar">
        <Button kind="wood" icon="back" onClick={onBack}>
          Back
        </Button>
        <h1>Leaderboard</h1>
      </header>
      <div className="tabs" role="radiogroup" aria-label="Which games">
        <button
          type="button"
          role="radio"
          aria-checked={humansOnly}
          onClick={() => setHumansOnly(true)}
        >
          Humans only
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!humansOnly}
          onClick={() => setHumansOnly(false)}
        >
          All games
        </button>
      </div>
      <section className="panel board">
        {board && board.rows.length === 0 && (
          <p className="lead">
            {humansOnly
              ? 'No finished games without bots yet. Those with bots are under “All games”.'
              : 'No finished games yet. The first name here could be yours!'}
          </p>
        )}
        {board && board.rows.length > 0 && (
          <ol>
            {board.rows.map((row, i) => (
              <li key={row.profileId}>
                <button type="button" onClick={() => setOpen(row)}>
                  <b className={`medal medal${i + 1}`}>{i + 1}</b>
                  <Portrait face={{ kind: 'animal', who: row.avatar }} />
                  <span>
                    <strong>{row.name}</strong>
                    <small>
                      {plural(row.games, 'game')} · {percent(row.winRate)} won
                    </small>
                    <small>Average {total(Math.round(row.average))}</small>
                  </span>
                  <em>
                    {row.wins}
                    <small>{row.wins === 1 ? 'win' : 'wins'}</small>
                  </em>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
      {open && board && <PersonSheet row={open} board={board} onClose={() => setOpen(null)} />}
    </main>
  );
}

function PersonSheet({
  row,
  board,
  onClose,
}: {
  row: LeaderboardRow;
  board: Leaderboard;
  onClose: () => void;
}) {
  const facts: [string, string, string?][] = [
    ['Games', String(row.games)],
    ['Wins', `${row.wins} (${percent(row.winRate)})`],
    ['Average score', total(Math.round(row.average))],
    ['Best round', total(row.bestRound)],
    [
      'Edge',
      `${row.edge.toFixed(2)}×`,
      'Wins compared with an even chance at each table. 1 is par.',
    ],
    ['Exact bids', percent(row.exactRate)],
    ['Zero bids made', row.zeroBids ? `${percent(row.zeroRate)} of ${row.zeroBids}` : 'none tried'],
    ['Pirates captured', String(row.piratesCaptured), 'By their Pirate Lord'],
  ];
  const rivals = board.pairs.flatMap((pair) => {
    if (pair.a !== row.profileId && pair.b !== row.profileId) return [];
    const mine = pair.a === row.profileId;
    const other = board.rows.find((it) => it.profileId === (mine ? pair.b : pair.a));
    if (!other) return [];
    return [
      {
        other,
        above: mine ? pair.aAbove : pair.bAbove,
        below: mine ? pair.bAbove : pair.aAbove,
        level: pair.level,
      },
    ];
  });
  return (
    <Sheet title={row.name} onClose={onClose}>
      <dl className="facts">
        {facts.map(([name, value, help]) => (
          <div key={name}>
            <dt>
              {name}
              {help && <small>{help}</small>}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {rivals.length > 0 && (
        <>
          <h3>Head to head</h3>
          <ul className="rivals">
            {rivals.map(({ other, above, below, level }) => (
              <li key={other.profileId}>
                <Portrait face={{ kind: 'animal', who: other.avatar }} />
                <span>
                  Above <b>{other.name}</b> {plural(above, 'time')}, below {plural(below, 'time')}
                  {level > 0 && `, level ${plural(level, 'time')}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
