import { useState } from 'react';
import { NAME_MAX, NAME_MIN, type Profile } from '@pirate/server/protocol';
import { app } from '../app/app';
import { Button, Sheet } from '../app/ui';
import { CrewSheet } from './CrewSheet';
import { AvatarPicker } from './SignIn';

/** Another name, another picture, or no profile at all. */
export function ProfileSheet({
  me,
  captain,
  onClose,
}: {
  me: Profile;
  captain: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState(me.avatar);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [crew, setCrew] = useState(false);
  const length = [...name.trim()].length;
  const ready = length >= NAME_MIN && length <= NAME_MAX && !busy;
  if (deleting) return <DeleteSheet me={me} onClose={() => setDeleting(false)} />;

  if (crew) return <CrewSheet onClose={() => setCrew(false)} />;

  const save = async () => {
    setBusy(true);
    try {
      await app.editProfile(name, avatar);
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Customize profile" className="small" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void save();
        }}
      >
        {error && (
          <p className="error" role="alert">
            {error}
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
        <AvatarPicker avatar={avatar} onPick={setAvatar} />
        <button type="submit" className="button main" disabled={!ready}>
          Save
        </button>
        {captain ? (
          <Button onClick={() => setCrew(true)}>Manage the crew</Button>
        ) : (
          <Button kind="danger" onClick={() => setDeleting(true)}>
            Delete my profile
          </Button>
        )}
      </form>
    </Sheet>
  );
}

/** Anyone may pick up a phone, so this takes more than a tap. */
function DeleteSheet({ me, onClose }: { me: Profile; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const sure = typed.trim().toLocaleLowerCase() === me.name.toLocaleLowerCase();
  return (
    <Sheet title="Delete your profile?" className="small" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!sure || busy) return;
          setBusy(true);
          void app.deleteProfile().then(() => setBusy(false));
        }}
      >
        <p>
          <b>{me.name}</b> and all their scores leave the leaderboard. This can’t be undone.
        </p>
        <label className="field">
          Type “{me.name}” to delete
          <input
            value={typed}
            autoComplete="off"
            autoCapitalize="none"
            onChange={(event) => setTyped(event.target.value)}
          />
        </label>
        <Button onClick={onClose}>Keep it</Button>
        <button type="submit" className="button danger" disabled={!sure || busy}>
          Delete for good
        </button>
      </form>
    </Sheet>
  );
}
