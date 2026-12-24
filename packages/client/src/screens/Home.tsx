import { useEffect, useState } from 'react';
import { ROUNDS } from '@pirate/engine';
import { app, useApp } from '../app/app';
import { canInstall, install, isApple, isInstalled } from '../app/device';
import { NetError } from '../app/net';
import { Button, Sheet } from '../app/ui';
import { Portrait } from '../art/Portrait';
import { HowTo } from './HowTo';
import { LeaderboardScreen } from './Leaderboard';
import { Title } from './SignIn';

type Open = null | 'join' | 'howto' | 'leaderboard' | 'install';

/** Home: carry on, start something, or look something up. */
export function HomeScreen() {
  const { me, welcome, invite } = useApp();
  const [open, setOpen] = useState<Open>(null);
  /** Which kind of room is waiting for the family passphrase. */
  const [asking, setAsking] = useState<null | { vsBots: boolean; wrong: boolean }>(null);
  useEffect(() => void app.refreshHome(), []);

  const create = async (vsBots: boolean, passphrase?: string) => {
    try {
      await app.createRoom(vsBots, passphrase);
    } catch (error) {
      if (error instanceof NetError && error.code === 'wrongPassphrase')
        setAsking({ vsBots, wrong: passphrase !== undefined });
      else app.note((error as Error).message);
    }
  };
  const join = async (code: string) => {
    try {
      await app.joinRoom(code);
    } catch (error) {
      app.note((error as Error).message);
    }
  };

  if (open === 'leaderboard') return <LeaderboardScreen onBack={() => setOpen(null)} />;
  // The game that has gone furthest first.
  const games = [...(welcome?.games ?? [])].sort((a, b) => b.round - a.round);
  return (
    <main className="screen home">
      <Title />
      <div className="menu">
        {games.map((game) => (
          <button
            key={game.code}
            type="button"
            className="button main continue"
            onClick={() => void join(game.code)}
          >
            <strong>{game.round ? 'Continue' : 'Back to the lobby'}</strong>
            <small>
              {game.round ? `Round ${game.round} of ${ROUNDS}` : `Table ${game.code}`} with{' '}
              {game.crew.filter((name) => name !== me?.name).join(', ') || 'nobody yet'}
            </small>
          </button>
        ))}
        <Button kind={games.length ? 'plain' : 'main'} onClick={() => void create(false)}>
          Create game
        </Button>
        <Button onClick={() => setOpen('join')}>Join game</Button>
        <Button onClick={() => void create(true)}>Play vs bots</Button>
        <div className="pair">
          <Button onClick={() => setOpen('leaderboard')}>Leaderboard</Button>
          <Button onClick={() => setOpen('howto')}>How to play</Button>
        </div>
      </div>
      <footer className="me">
        {me && (
          <>
            <Portrait face={{ kind: 'animal', who: me.avatar }} />
            <span>{me.name}</span>
            <button type="button" className="link" onClick={() => void app.signOut()}>
              Not you?
            </button>
          </>
        )}
        {!isInstalled() && (isApple() || canInstall()) && (
          <button
            type="button"
            className="link"
            onClick={() => (canInstall() ? install() : setOpen('install'))}
          >
            Add to home screen
          </button>
        )}
      </footer>
      {open === 'howto' && <HowTo onClose={() => setOpen(null)} />}
      {open === 'join' && (
        <JoinSheet first={invite ?? ''} onJoin={join} onClose={() => setOpen(null)} />
      )}
      {open === 'install' && (
        <Sheet title="Add to home screen" className="small" onClose={() => setOpen(null)}>
          <ol className="steps">
            <li>Tap the Share button in Safari’s toolbar.</li>
            <li>Choose “Add to Home Screen”.</li>
            <li>Open the game from its new icon and sign in once with your name and PIN.</li>
          </ol>
        </Sheet>
      )}
      {asking && (
        <PassphraseSheet
          wrong={asking.wrong}
          onClose={() => setAsking(null)}
          onDone={(phrase) => {
            setAsking(null);
            void create(asking.vsBots, phrase);
          }}
        />
      )}
    </main>
  );
}

function JoinSheet({
  first,
  onJoin,
  onClose,
}: {
  first: string;
  onJoin: (code: string) => Promise<void>;
  onClose: () => void;
}) {
  const [code, setCode] = useState(first);
  return (
    <Sheet title="Join game" className="small" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === 4) void onJoin(code);
        }}
      >
        <label className="field">
          The 4 letters on the host’s screen
          <input
            className="code-input"
            value={code}
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) =>
              setCode(
                event.target.value
                  .toUpperCase()
                  .replace(/[^A-Z]/g, '')
                  .slice(0, 4),
              )
            }
          />
        </label>
        <button type="submit" className="button main" disabled={code.length !== 4}>
          Join
        </button>
        <p className="hint">Or point your phone’s camera at the host’s QR code.</p>
      </form>
    </Sheet>
  );
}

function PassphraseSheet({
  wrong,
  onDone,
  onClose,
}: {
  wrong: boolean;
  onDone: (phrase: string) => void;
  onClose: () => void;
}) {
  const [phrase, setPhrase] = useState('');
  return (
    <Sheet title="Family passphrase" className="small" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (phrase.trim()) onDone(phrase);
        }}
      >
        <p className={wrong ? 'error' : ''}>
          {wrong ? 'That wasn’t it. Try again.' : 'Needed once on this phone to open a table.'}
        </p>
        <label className="field">
          Passphrase
          <input
            value={phrase}
            autoFocus
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => setPhrase(event.target.value)}
          />
        </label>
        <button type="submit" className="button main">
          Go on
        </button>
      </form>
    </Sheet>
  );
}
