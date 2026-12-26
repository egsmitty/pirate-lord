import { useState } from 'react';
import { STRINGS } from '@pirate/engine';
import { AVATARS, NAME_MAX, NAME_MIN, type AvatarId } from '@pirate/server/protocol';
import { app, useApp } from '../app/app';
import { NetError } from '../app/net';
import { Button, Code, Confirm, Sheet } from '../app/ui';
import { AVATAR_NAMES } from '../art/animals';
import { Picture } from '../art/ink';
import { Portrait } from '../art/Portrait';
import { Emblem } from '../art/scenes';

const SAILED = 'That table has already sailed. With the passphrase you can start another.';

/** Who are you? Tap your name, or join the crew. */
export function SignIn() {
  const { welcome, invite, inviteKey, returning, outside } = useApp();
  const crew = welcome?.crew ?? [];
  // Whoever was sent a link is most likely new. A list of other people's names would only invite
  // them to tap one, and play as somebody else.
  const [joining, setJoining] = useState(invite !== null);
  const [guest, setGuest] = useState(false);
  /** The name somebody tapped that is in use on another phone. */
  const [inUse, setInUse] = useState<null | { name: string; passphrase?: string | undefined }>(
    null,
  );
  /** Who is waiting for the family passphrase. */
  const [asking, setAsking] = useState<null | { name: string; wrong: boolean }>(null);
  // The names are for the family only. An invitation is enough to make a pirate, not to see them.
  const gate = (welcome?.locked ?? false) && !(joining && inviteKey);
  const isNew = !gate && (joining || crew.length === 0);
  const signIn = async (name: string, passphrase?: string, takeOver = false) => {
    try {
      await app.signIn(name, passphrase, takeOver);
    } catch (error) {
      if (error instanceof NetError && error.code === 'wrongPassphrase') {
        if (inviteKey && !passphrase) app.note(SAILED);
        setAsking({ name, wrong: passphrase !== undefined });
      } else if (error instanceof NetError && error.code === 'nameInUse')
        setInUse({ name, passphrase });
      else app.note((error as Error).message);
    }
  };
  const banner = invite && (
    <p className="banner">
      You’re invited to table <Code code={invite} />
    </p>
  );
  if (returning !== null)
    return (
      <main className="screen signin">
        <Title />
        {banner}
        <section className="panel">
          <h2>Who’s coming aboard?</h2>
          <Button kind="main" onClick={() => void app.comeBack(true)}>
            {returning ? `I’m ${returning}` : 'Me, as always'}
          </Button>
          <Button icon="add" onClick={() => void app.comeBack(false)}>
            Someone new
          </Button>
        </section>
      </main>
    );
  if (outside)
    return (
      <main className="screen signin" key="outside">
        <Title />
        <section className="panel" role="status">
          <h2>Is it really you, {outside.name}?</h2>
          <p>{outside.how}</p>
          <p>This page goes on by itself. You can also come back to it later.</p>
          <Button kind="wood" icon="back" onClick={() => app.stopKnocking()}>
            Back
          </Button>
        </section>
      </main>
    );
  if (gate)
    return (
      <main className="screen signin" key="gate">
        <Title />
        {banner}
        <Gate onBack={inviteKey ? () => setJoining(true) : undefined} />
      </main>
    );
  return (
    <main className="screen signin" key={isNew ? 'new' : 'names'}>
      <Title small={isNew} />
      {banner}
      {!isNew && (
        <section className="panel">
          <h2>Who’s playing?</h2>
          <ul className="names">
            {crew.map(({ name, avatar, here }) => (
              <li key={name}>
                <button type="button" onClick={() => void signIn(name)}>
                  <Portrait face={{ kind: 'animal', who: avatar }} />
                  <span>{name}</span>
                  {here && <small>Playing now</small>}
                </button>
              </li>
            ))}
          </ul>
          <Button
            kind="main"
            onClick={() => {
              setGuest(false);
              setJoining(true);
            }}
          >
            I’m new here
          </Button>
          <Button
            onClick={() => {
              setGuest(true);
              setJoining(true);
            }}
          >
            Play as a guest
          </Button>
        </section>
      )}
      {isNew && (
        <NewProfile
          visiting={guest}
          first={
            // Without the names there is no telling which are taken.
            (welcome?.locked
              ? null
              : AVATARS.find((it) => crew.every((one) => one.avatar !== it))) ??
            AVATARS[Math.floor(Math.random() * AVATARS.length)]!
          }
          onBack={crew.length || welcome?.locked ? () => setJoining(false) : undefined}
          back={invite ? 'I’ve played before' : 'Back'}
          onKnown={(name) => void signIn(name)}
        />
      )}
      {inUse && (
        <Confirm
          title={`Are you ${inUse.name}?`}
          yes={`I’m ${inUse.name}`}
          onYes={() => {
            setInUse(null);
            void signIn(inUse.name, inUse.passphrase, true);
          }}
          onNo={() => {
            setInUse(null);
            setJoining(true);
          }}
          no="I’m new here"
        >
          <p>
            <b>{inUse.name}</b> is playing on another phone right now. If that isn’t you, make a
            pirate of your own.
          </p>
        </Confirm>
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

/** Online, before any name is shown. */
export function Gate({ onBack }: { onBack: (() => void) | undefined }) {
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = async () => {
    setBusy(true);
    try {
      await app.unlock(phrase);
    } catch (problem) {
      const wrong = problem instanceof NetError && problem.code === 'wrongPassphrase';
      setError(wrong ? 'That wasn’t it. Try again.' : (problem as Error).message);
    }
    setBusy(false);
  };
  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault();
        if (phrase.trim() && !busy) void open();
      }}
    >
      <h2>Family only!</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <label className="field">
        Family passphrase
        <input
          value={phrase}
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="go"
          onChange={(event) => setPhrase(event.target.value)}
        />
      </label>
      <p>After that, this phone stays signed in.</p>
      <button type="submit" className="button main" disabled={!phrase.trim() || busy}>
        Go on
      </button>
      {onBack && <Button onClick={onBack}>I’m new here</Button>}
    </form>
  );
}

export function AvatarPicker({
  avatar,
  onPick,
}: {
  avatar: AvatarId;
  onPick: (who: AvatarId) => void;
}) {
  return (
    <fieldset className="avatars">
      <legend>Your picture</legend>
      {AVATARS.map((who) => (
        <label key={who} className={who === avatar ? 'chosen' : ''}>
          <input
            type="radio"
            name="avatar"
            checked={who === avatar}
            onChange={() => onPick(who)}
            aria-label={AVATAR_NAMES[who]}
          />
          <Portrait face={{ kind: 'animal', who }} />
        </label>
      ))}
    </fieldset>
  );
}

export function NewProfile({
  visiting = false,
  first,
  onBack,
  back,
  onKnown,
}: {
  visiting?: boolean;
  /** A picture nobody has yet. */
  first: AvatarId;
  onBack: (() => void) | undefined;
  back: string;
  onKnown: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>(first);
  const [guest, setGuest] = useState(visiting);
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [known, setKnown] = useState(false);
  /** The invitation no longer counts: the game has started, or the table is gone. */
  const [passphrase, setPassphrase] = useState(false);
  const length = [...name.trim()].length;
  const ready = length >= NAME_MIN && length <= NAME_MAX && (!passphrase || phrase.trim() !== '');

  const join = async () => {
    setBusy(true);
    try {
      await app.signUp(name, avatar, guest, passphrase ? phrase : '');
    } catch (problem) {
      const refused = problem instanceof NetError && problem.code === 'wrongPassphrase';
      setError(refused && !passphrase ? SAILED : (problem as Error).message);
      if (refused) setPassphrase(true);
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
      <h2>Make your pirate</h2>
      {error && (
        <p className="error" role="alert">
          {error} {known && <Button onClick={() => onKnown(name.trim())}>Yes, that’s me</Button>}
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
      <AvatarPicker avatar={avatar} onPick={setAvatar} />
      <label className="visiting">
        <input
          type="checkbox"
          checked={guest}
          onChange={(event) => setGuest(event.target.checked)}
        />
        <span>
          <b>Just a guest</b> – not on the leaderboard
        </span>
      </label>
      <button type="submit" className="button main" disabled={!ready || busy}>
        Climb aboard
      </button>
      {onBack && (
        <Button kind="wood" icon={back === 'Back' ? 'back' : 'swap'} onClick={onBack}>
          {back}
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
          {wrong ? 'That wasn’t it. Try again.' : 'After that, this phone stays signed in.'}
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
