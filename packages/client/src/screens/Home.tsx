import { useEffect, useState } from 'react';
import { ROUNDS } from '@pirate/engine';
import { app, useApp } from '../app/app';
import { canInstall, install, isApple, isInstalled } from '../app/device';
import { Button, Code, Sheet } from '../app/ui';
import { Portrait } from '../art/Portrait';
import { HowTo } from './HowTo';
import { LeaderboardScreen } from './Leaderboard';
import { Title } from './SignIn';

type Open = null | 'join' | 'howto' | 'leaderboard' | 'install';

/** Home: carry on, start something, or look something up. */
export function HomeScreen() {
  const { me, welcome, invite } = useApp();
  const [open, setOpen] = useState<Open>(null);
  useEffect(() => void app.refreshHome(), []);

  const create = async (vsBots: boolean) => {
    try {
      await app.createRoom(vsBots);
    } catch (error) {
      app.note((error as Error).message);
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
              {game.round ? `Round ${game.round} of ${ROUNDS}` : <Code code={game.code} />} with{' '}
              {game.crew.filter((name) => name !== me?.name).join(', ') || 'nobody yet'}
            </small>
          </button>
        ))}
        <Button
          icon="add"
          kind={games.length ? 'plain' : 'main'}
          onClick={() => void create(false)}
        >
          Create game
        </Button>
        <Button icon="join" onClick={() => setOpen('join')}>
          Join game
        </Button>
        <Button icon="bot" onClick={() => void create(true)}>
          Play vs bots
        </Button>
        <div className="pair">
          <Button icon="trophy" onClick={() => setOpen('leaderboard')}>
            Leaderboard
          </Button>
          <Button icon="book" onClick={() => setOpen('howto')}>
            How to play
          </Button>
        </div>
      </div>
      <footer className="me">
        {me && (
          <>
            <Portrait face={{ kind: 'animal', who: me.avatar }} />
            <span>{me.name}</span>
            <Button kind="wood" icon="swap" onClick={() => void app.signOut()}>
              Not you?
            </Button>
          </>
        )}
        {!isInstalled() && (isApple() || canInstall()) && (
          <Button
            kind="wood"
            icon="add"
            onClick={() => (canInstall() ? install() : setOpen('install'))}
          >
            Add to home screen
          </Button>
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
            <li>Open the game from its new icon and tap your name once.</li>
          </ol>
        </Sheet>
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
