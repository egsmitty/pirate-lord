import { useEffect, useState } from 'react';
import type { Knock } from '@pirate/server/protocol';
import { app } from '../app/app';
import { Button, Sheet } from '../app/ui';

/** This may appear under a finger that was about to play a card. */
const WAKE = 800;

/** Another phone wants in as you or, for the captain, as anyone. */
export function KnockSheet({ knock }: { knock: Knock }) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setAwake(true), WAKE);
    return () => clearTimeout(timer);
  }, []);
  const { id, name, mine } = knock;
  return (
    <Sheet
      title={mine ? 'Is that you?' : `Let ${name} in?`}
      className="small"
      footer={
        <>
          <Button disabled={!awake} onClick={() => app.answerKnock(id, false)}>
            No
          </Button>
          <Button kind="main" disabled={!awake} onClick={() => app.answerKnock(id, true)}>
            {mine ? 'Yes, that’s me' : 'Yes'}
          </Button>
        </>
      }
    >
      <p>
        {mine ? (
          <>Another phone or computer wants to sign in as you.</>
        ) : (
          <>
            Somebody wants to sign in as <b>{name}</b>. Say yes only if you know it’s them.
          </>
        )}
      </p>
    </Sheet>
  );
}
