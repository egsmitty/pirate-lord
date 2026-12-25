import { useState } from 'react';
import { STRINGS } from '@pirate/engine';
import { AVATARS, NAME_MAX, NAME_MIN, type AvatarId } from '@pirate/server/protocol';
import { app, useApp } from '../app/app';
import { NetError } from '../app/net';
import { load } from '../app/storage';
import { Button, Sheet } from '../app/ui';
import { AVATAR_NAMES } from '../art/animals';
import { Picture } from '../art/ink';
import { Portrait } from '../art/Portrait';
import { Emblem } from '../art/scenes';

const SAILED = 'That table has already sailed. With the passphrase you can start another.';

/** Who are you? Tap your name, or join the crew. */
export function SignIn() {
  const { welcome, invite, inviteKey } = useApp();
  const crew = welcome?.crew ?? [];
  const [joining, setJoining] = useState(false);
  /** Who is waiting for the family passphrase. */
  const [asking, setAsking] = useState<null | { name: string; wrong: boolean }>(null);
  const isNew = joining || crew.length === 0;
  const signIn = async (name: string, passphrase?: string) => {
    try {
      await app.signIn(name, passphrase);
    } catch (error) {
      if (error instanceof NetError && error.code === 'wrongPassphrase') {
        if (inviteKey && !passphrase) app.note(SAILED);
        setAsking({ name, wrong: passphrase !== undefined });
      } else app.note((error as Error).message);
    }
  };
  return (
    <main className="screen signin" key={isNew ? 'new' : 'names'}>
      <Title small={isNew} />
      {invite && <p className="banner">You’re invited to table {invite}. First, who are you?</p>}
      {!isNew && (
        <section className="panel">
          <h2>Who’s playing?</h2>
          <ul className="names">
            {crew.map(({ name, avatar }) => (
              <li key={name}>
                <button type="button" onClick={() => void signIn(name)}>
                  <Portrait face={{ kind: 'animal', who: avatar }} />
                  <span>{name}</span>
                </button>
              </li>
            ))}
          </ul>
          <Button kind="main" onClick={() => setJoining(true)}>
            I’m new here
          </Button>
        </section>
      )}
      {isNew && (
        <NewProfile
          passphrase={(welcome?.passphrase ?? false) && !inviteKey}
          first={AVATARS.find((it) => !crew.some(({ avatar }) => avatar === it)) ?? 'parrot'}
          onBack={crew.length ? () => setJoining(false) : undefined}
          onKnown={(name) => void signIn(name)}
        />
      )}
      {asking && (
        <PassphraseSheet
          wrong={asking.wrong}
          onClose={() => setAsking(null)}
          onDone={(phrase) => {
            setAsking(null);
            void signIn(asking.name, phrase);
          }}
        />
      )}
    </main>
  );
}

export function Title({ small = false }: { small?: boolean }) {
  return (
    <div className={`title ${small ? 'small' : ''}`}>
      <Picture>
        <Emblem />
      </Picture>
      <h1>{STRINGS.title}</h1>
    </div>
  );
}

function NewProfile({
  passphrase: asked,
  first,
  onBack,
  onKnown,
}: {
  passphrase: boolean;
  /** A picture nobody has yet. */
  first: AvatarId;
  onBack: (() => void) | undefined;
  onKnown: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>(first);
  const [phrase, setPhrase] = useState(load('passphrase') ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [known, setKnown] = useState(false);
  /** The invitation no longer counts: the game has started, or the table is gone. */
  const [expired, setExpired] = useState(false);
  const passphrase = asked || expired;
  const length = [...name.trim()].length;
  const ready = length >= NAME_MIN && length <= NAME_MAX && (!passphrase || phrase.trim() !== '');

  const join = async () => {
    setBusy(true);
    try {
      await app.signUp(name, avatar, passphrase ? phrase : '');
    } catch (problem) {
      const refused = problem instanceof NetError && problem.code === 'wrongPassphrase';
      setError(refused && !passphrase ? SAILED : (problem as Error).message);
      if (refused) setExpired(true);
      setKnown(problem instanceof NetError && problem.code === 'nameTaken');
    }
    setBusy(false);
  };

  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) void join();
      }}
    >
      <h2>Join the crew</h2>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          {known && (
            <button type="button" className="link" onClick={() => onKnown(name.trim())}>
              Yes, that’s me
            </button>
          )}
        </p>
      )}
      <label className="field">
        Your name
        <input
          value={name}
          maxLength={NAME_MAX}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {passphrase && (
        <label className="field">
          Family passphrase
          <input
            value={phrase}
            autoComplete="off"
            autoCapitalize="none"
            onChange={(event) => setPhrase(event.target.value)}
          />
        </label>
      )}
      <fieldset className="avatars">
        <legend>Your picture</legend>
        {AVATARS.map((who) => (
          <label key={who} className={who === avatar ? 'chosen' : ''}>
            <input
              type="radio"
              name="avatar"
              checked={who === avatar}
              onChange={() => setAvatar(who)}
              aria-label={AVATAR_NAMES[who]}
            />
            <Portrait face={{ kind: 'animal', who }} />
          </label>
        ))}
      </fieldset>
      <button type="submit" className="button main" disabled={!ready || busy}>
        Climb aboard
      </button>
      {onBack && (
        <Button kind="quiet" onClick={onBack}>
          Back
        </Button>
      )}
    </form>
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
          {wrong ? 'That wasn’t it. Try again.' : 'Needed once on this phone.'}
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
