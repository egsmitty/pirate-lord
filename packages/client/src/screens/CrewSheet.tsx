import { useState } from 'react';
import { app, useApp } from '../app/app';
import { Button, Confirm, Sheet } from '../app/ui';
import { Portrait } from '../art/Portrait';

/** For the captain: a lost phone, or somebody who shouldn't be on the list. */
export function CrewSheet({ onClose }: { onClose: () => void }) {
  const { welcome, me } = useApp();
  const [asked, setAsked] = useState<{ name: string; what: 'free' | 'remove' } | null>(null);
  const crew = (welcome?.crew ?? []).filter(({ name }) => name !== me?.name);
  if (asked) {
    const { name, what } = asked;
    return (
      <Confirm
        title={what === 'free' ? `Sign ${name} out?` : `Remove ${name}?`}
        yes={what === 'free' ? 'Sign out' : 'Remove'}
        onYes={() => {
          void app
            .try(what === 'free' ? 'freeName' : 'removeFromCrew', { name })
            .then(() => app.refreshHome())
            .then(() => setAsked(null));
        }}
        onNo={() => setAsked(null)}
      >
        <p>
          {what === 'free'
            ? 'On every phone. Whoever taps that name next, with the passphrase, gets it. Good for a lost phone.'
            : 'Their name and all their scores leave the leaderboard. This can’t be undone.'}
        </p>
      </Confirm>
    );
  }
  return (
    <Sheet title="Your crew" className="small" onClose={onClose}>
      {crew.length === 0 && <p>Nobody but you so far.</p>}
      <ul className="crew-list">
        {crew.map(({ name, avatar }) => (
          <li key={name}>
            <Portrait face={{ kind: 'animal', who: avatar }} />
            <b>{name}</b>
            <Button label={`Sign ${name} out`} onClick={() => setAsked({ name, what: 'free' })}>
              Sign out
            </Button>
            <Button
              kind="danger"
              label={`Remove ${name}`}
              onClick={() => setAsked({ name, what: 'remove' })}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
