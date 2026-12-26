import { useEffect } from 'react';
import { app, useApp } from './app/app';
import { useWakeLock } from './app/device';
import { Button } from './app/ui';
import { Backdrop } from './art/Backdrop';
import { HomeScreen } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { KnockSheet } from './screens/Knocks';
import { SignIn, Title } from './screens/SignIn';
import { Table, type TableActions } from './table/Table';

const actions: TableActions = {
  act: (move) => app.act(move),
  hurry: () => app.hurry(),
  startRound: (round) => app.startRound(round),
  setSpeed: (speed) => void app.try('setSpeed', { speed }),
  skipShow: (seq) => app.skipShow(seq),
  note: (text) => app.note(text),
  leave: () => void app.leaveTable(),
  endGame: () => void app.try('endGame', {}),
  playAgain: () => void app.try('playAgain', {}),
  handOver: (seat) => void app.try('handOver', { seat }),
  setBanter: (on) => app.setBanter(on),
};

export function App() {
  const { ready, offline, replaced, me, room, note, banter, knocks } = useApp();
  useEffect(() => app.start(), []);
  return (
    <>
      <Backdrop />
      {replaced ? (
        <main className="screen center">
          <Title />
          <section className="panel">
            <h2>You’re playing on another screen</h2>
            <p>Only one can hold your cards at a time.</p>
            <Button kind="main" onClick={() => app.takeOver()}>
              Play here instead
            </Button>
          </section>
        </main>
      ) : !ready ? (
        <main className="screen center" aria-busy>
          <Title />
          <p className="flavor">
            {offline ? 'Waking the crew. This can take a minute…' : 'Hoisting the sails…'}
          </p>
        </main>
      ) : !me ? (
        <SignIn />
      ) : !room ? (
        <HomeScreen />
      ) : room.view ? (
        <AtTable>
          <Table room={room} actions={actions} banter={banter} />
        </AtTable>
      ) : (
        <Lobby room={room} />
      )}
      {me && !replaced && knocks[0] && <KnockSheet key={knocks[0].id} knock={knocks[0]} />}
      {ready && offline && !replaced && (
        <p className="reconnecting" role="status">
          Reconnecting…
        </p>
      )}
      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}
    </>
  );
}

function AtTable({ children }: { children: React.ReactNode }) {
  useWakeLock();
  return children;
}
