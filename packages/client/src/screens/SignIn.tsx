import { useState } from 'react';
import { STRINGS } from '@pirate/engine';
import { AVATARS, NAME_MAX, NAME_MIN, type AvatarId } from '@pirate/server/protocol';
import { app, useApp } from '../app/app';
import { NetError } from '../app/net';
import { Button } from '../app/ui';
import { AVATAR_NAMES } from '../art/animals';
import { Picture } from '../art/ink';
import { Portrait } from '../art/Portrait';
import { Emblem } from '../art/scenes';

type Step = { at: 'names' } | { at: 'pin'; name: string; avatar: AvatarId } | { at: 'new' };

/** Who are you? Tap your name and type your PIN, or join the crew. */
export function SignIn() {
  const { welcome, invite } = useApp();
  const crew = welcome?.crew ?? [];
  const [chosen, setStep] = useState<Step>({ at: 'names' });
  const step: Step = chosen.at === 'names' && crew.length === 0 ? { at: 'new' } : chosen;
  const back = () => setStep({ at: 'names' });
  return (
    <main className="screen signin" key={step.at}>
      <Title small={step.at !== 'names'} />
      {invite && <p className="banner">You’re invited to table {invite}. First, who are you?</p>}
      {step.at === 'names' && (
        <section className="panel">
          <h2>Who’s playing?</h2>
          <ul className="names">
            {crew.map(({ name, avatar }) => (
              <li key={name}>
                <button type="button" onClick={() => setStep({ at: 'pin', name, avatar })}>
                  <Portrait face={{ kind: 'animal', who: avatar }} />
                  <span>{name}</span>
                </button>
              </li>
            ))}
          </ul>
          <Button kind="main" onClick={() => setStep({ at: 'new' })}>
            I’m new here
          </Button>
        </section>
      )}
      {step.at === 'pin' && <EnterPin {...step} onBack={back} />}
      {step.at === 'new' && (
        <NewProfile
          passphrase={welcome?.passphrase ?? false}
          first={AVATARS.find((it) => !crew.some(({ avatar }) => avatar === it)) ?? 'parrot'}
          onBack={crew.length ? back : undefined}
          onKnown={async (name) => {
            // They may have joined on another phone since this page was opened.
            await app.refreshHome();
            const known = (app.read().welcome?.crew ?? []).find(
              (it) => it.name.toLowerCase() === name.toLowerCase(),
            );
            setStep(known ? { at: 'pin', ...known } : { at: 'names' });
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

function EnterPin({
  name,
  avatar,
  onBack,
}: {
  name: string;
  avatar: AvatarId;
  onBack: () => void;
}) {
  const [error, setError] = useState('');
  return (
    <section className="panel">
      <div className="who">
        <Portrait face={{ kind: 'animal', who: avatar }} />
        <h2>Hello, {name}!</h2>
      </div>
      <PinPad
        prompt="Your 4-digit PIN"
        error={error}
        onDone={async (pin) => {
          try {
            await app.enter(app.ask('signIn', { name, pin }));
          } catch (problem) {
            setError((problem as Error).message);
          }
        }}
      />
      <p className="hint">Forgot it? Ask whoever runs the game to reset it.</p>
      <Button kind="quiet" onClick={onBack}>
        That’s not me
      </Button>
    </section>
  );
}

function NewProfile({
  passphrase,
  first,
  onBack,
  onKnown,
}: {
  passphrase: boolean;
  /** A picture nobody has yet. */
  first: AvatarId;
  onBack: (() => void) | undefined;
  onKnown: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>(first);
  const [phrase, setPhrase] = useState('');
  const [choosingPin, setChoosingPin] = useState(false);
  const [error, setError] = useState('');
  const [known, setKnown] = useState(false);
  const length = [...name.trim()].length;
  const ready = length >= NAME_MIN && length <= NAME_MAX && (!passphrase || phrase.trim() !== '');

  if (choosingPin)
    return (
      <section className="panel">
        <div className="who">
          <Portrait face={{ kind: 'animal', who: avatar }} />
          <h2>{name.trim()}</h2>
        </div>
        <PinPad
          prompt="Choose a 4-digit PIN"
          error={error}
          onDone={async (pin) => {
            try {
              await app.enter(
                app.ask('signUp', { name, avatar, pin, ...(passphrase && { passphrase: phrase }) }),
              );
            } catch (problem) {
              setError((problem as Error).message);
              setKnown(problem instanceof NetError && problem.code === 'nameTaken');
              if (problem instanceof NetError && problem.code !== 'offline') setChoosingPin(false);
            }
          }}
        />
        <p className="hint">
          You’ll need it on a new phone. Pick one that doesn’t protect anything important.
        </p>
        <Button kind="quiet" onClick={() => setChoosingPin(false)}>
          Back
        </Button>
      </section>
    );

  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) setChoosingPin(true);
      }}
    >
      <h2>Join the crew</h2>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          {known && (
            <button type="button" className="link" onClick={() => void onKnown(name.trim())}>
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
          enterKeyHint="next"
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
      <button type="submit" className="button main" disabled={!ready}>
        Next: choose a PIN
      </button>
      {onBack && (
        <Button kind="quiet" onClick={onBack}>
          Back
        </Button>
      )}
    </form>
  );
}

/** Our own number pad: big keys, and no phone keyboard pushing the page around. */
function PinPad({
  prompt,
  error,
  onDone,
}: {
  prompt: string;
  error: string;
  onDone: (pin: string) => Promise<void>;
}) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const press = async (digit: string) => {
    if (busy) return;
    const next = pin + digit;
    setPin(next);
    if (next.length < 4) return;
    setBusy(true);
    await onDone(next);
    setBusy(false);
    setPin('');
  };
  return (
    <div
      className="pinpad"
      onKeyDown={(event) => {
        if (/^\d$/.test(event.key)) void press(event.key);
      }}
    >
      <p className={error ? 'error' : ''} role={error ? 'alert' : undefined}>
        {error || prompt}
      </p>
      <div className="dots" aria-label={`${pin.length} of 4 digits`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < pin.length ? 'full' : ''} />
        ))}
      </div>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button key={digit} type="button" onClick={() => void press(digit)}>
            {digit}
          </button>
        ))}
        <span />
        <button type="button" onClick={() => void press('0')}>
          0
        </button>
        <button type="button" aria-label="Delete" onClick={() => setPin(pin.slice(0, -1))}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M9 5H21V19H9L2 12ZM12 9 18 15M18 9 12 15" />
          </svg>
        </button>
      </div>
    </div>
  );
}
