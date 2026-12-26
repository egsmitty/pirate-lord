import { useEffect, useState } from 'react';
import { ROUNDS } from '@pirate/engine';
import { app, useApp } from '../app/app';
import { canInstall, install, isApple, isInstalled } from '../app/device';
import { Button, Code, Confirm, Sheet } from '../app/ui';
import { Portrait } from '../art/Portrait';
import { HowTo } from './HowTo';
import { LeaderboardScreen } from './Leaderboard';
import { ProfileSheet } from './ProfileSheet';
import { Title } from './SignIn';

type Open = null | 'join' | 'howto' | 'leaderboard' | 'install' | 'profile';

/** Home: carry on, start something, or look something up. */
export function HomeScreen() {
  const { me, welcome, invite } = useApp();
  const [open, setOpen] = useState<Open>(null);
  useEffect(() => void app.refreshHome(), []);

  const captain = !!me && !me.guest && welcome?.captain === me.name;
  const [leaving, setLeaving] = useState(false);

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
          {!me?.guest && (
            <Button icon="trophy" onClick={() => setOpen('leaderboard')}>
              Leaderboard
            </Button>
          )}
          <Button icon="book" onClick={() => setOpen('howto')}>
            How to play
          </Button>
        </div>
      </div>
      <footer className="me">
        {me && (
          <>
            <Portrait face={{ kind: 'animal', who: me.avatar }} />
            <span>
              {me.name}
              {me.guest && <small>Guest</small>}
              {captain && <small>Captain</small>}
            </span>
            <div>
              <Button kind="wood" icon="edit" onClick={() => setOpen('profile')}>
                Customize profile
              </Button>
              <Button
                kind="wood"
                icon="swap"
                onClick={() => (captain ? setLeaving(true) : void app.signOut())}
              >
                Not you?
              </Button>
            </div>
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
      {open === 'profile' && me && (
        <ProfileSheet me={me} captain={captain} onClose={() => setOpen(null)} />
      )}
      {leaving && (
        <Confirm
          title="Leave the captain’s post?"
          yes="Sign out"
          no="Stay"
          onYes={() => void app.signOut()}
          onNo={() => setLeaving(false)}
        >
          <p>
            If this is your only signed-in phone, the next person who taps your name with the
            passphrase becomes captain.
          </p>
        </Confirm>
      )}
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
