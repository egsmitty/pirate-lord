import QRCode from 'qrcode';
import { useMemo, useState } from 'react';
import {
  CHARACTER_IDS,
  CHARACTERS,
  LEVEL_HELP,
  LEVEL_NAMES,
  LEVELS,
  type CharacterId,
  type Level,
} from '@pirate/bots/characters';
import { MAX_SEATS, MIN_SEATS } from '@pirate/engine';
import type { RoomSnapshot, SeatInfo } from '@pirate/server/protocol';
import { app, useApp } from '../app/app';
import { Button, Confirm, Sheet, Code, SpeedChoice } from '../app/ui';
import { faceOf, Portrait } from '../art/Portrait';

/** The link to share. A page opened as "localhost" would share a link that works nowhere else. */
function inviteLink(code: string, shareUrl: string | null): string {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return `${local && shareUrl ? shareUrl : location.origin}/j/${code}`;
}

const idOf = (seat: SeatInfo) => (seat.kind === 'bot' ? seat.character : seat.profileId);

export function Lobby({ room }: { room: RoomSnapshot }) {
  const { welcome } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const host = room.host === room.me;
  // The QR code and Share carry a secret that lets people straight in; the short one is for typing.
  const address = inviteLink(room.code, welcome?.shareUrl ?? null);
  const link = inviteLink(room.invite ?? room.code, welcome?.shareUrl ?? null);
  const change = (ask: Parameters<typeof app.try<'lobby'>>[1]['change']) =>
    void app.try('lobby', { change: ask });
  // A sheet follows its pirate, also when they move to another seat.
  const openSeat = room.seats.findIndex((it) => idOf(it) === open);
  const taken = room.seats.flatMap((it) => (it.kind === 'bot' ? [it.character] : []));
  const enough = room.seats.length >= MIN_SEATS;
  const company = room.seats.some((it, i) => it.kind === 'person' && i !== room.me);

  return (
    <main className="screen lobby">
      <section className="ship" aria-label="Seats">
        <ShipTable />
        <p className="ship-code">
          Table <Code code={room.code} />
        </p>
        <ol>
          {room.seats.map((it, i) => (
            <li key={i} style={place(i, room.seats.length)}>
              <button
                type="button"
                className={it.present ? '' : 'away'}
                disabled={!host}
                onClick={() => setOpen(idOf(it))}
              >
                <Portrait face={faceOf(it)} />
                <span>{it.kind === 'bot' ? CHARACTERS[it.character].short : it.name}</span>
                <small>
                  {it.kind === 'bot'
                    ? LEVEL_NAMES[it.level]
                    : i === room.host
                      ? 'Host'
                      : it.present
                        ? 'Ready'
                        : 'Away'}
                </small>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel invite">
        <div className="share">
          <Qr text={link} />
          <div>
            <p>
              <strong>Scan to join.</strong> Or open:
            </p>
            <p className="address">{address}</p>
            {'share' in navigator && (
              <Button
                icon="share"
                onClick={() =>
                  void navigator
                    .share({ title: 'Pirate Lord', text: 'Come and play!', url: link })
                    .catch(() => {})
                }
              >
                Share
              </Button>
            )}
          </div>
        </div>
        {host ? (
          <>
            <div className="pair">
              <Button
                icon="bot"
                disabled={room.seats.length >= MAX_SEATS}
                onClick={() => setOpen('add')}
              >
                Add a bot
              </Button>
              <Button kind="main" disabled={!enough} onClick={() => void app.try('start', {})}>
                Set sail!
              </Button>
            </div>
            <SpeedChoice
              speed={room.speed}
              onChange={(speed) => void app.try('setSpeed', { speed })}
            />
            <p className="hint">
              {enough
                ? 'Tap a seat to change it.'
                : 'You need at least two. Invite someone or add a bot.'}
            </p>
          </>
        ) : (
          <p className="waiting">Waiting for {room.seats[room.host]?.name} to start…</p>
        )}
        <Button
          kind="wood"
          icon="leave"
          onClick={() => (host && company ? setLeaving(true) : void app.leaveTable())}
        >
          Leave
        </Button>
      </section>

      {leaving && (
        <Confirm
          title="Close the table?"
          yes="Leave"
          no="Stay"
          onYes={() => void app.leaveTable()}
          onNo={() => setLeaving(false)}
        >
          <p>You’re the host. If you leave, everyone goes home.</p>
        </Confirm>
      )}
      {open === 'add' && (
        <BotSheet
          title="Add a bot"
          taken={taken}
          first={{ character: CHARACTER_IDS.find((id) => !taken.includes(id))!, level: 'deckhand' }}
          yes="Welcome aboard"
          onDone={(bot) => {
            change({ type: 'addBot', ...bot });
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {openSeat >= 0 && (
        <SeatSheet
          key={open}
          room={room}
          seat={openSeat}
          taken={taken}
          moving={moving}
          onMove={async (to) => {
            // One step at a time: the next one starts from where this one ends.
            setMoving(true);
            await app.try('lobby', { change: { type: 'move', seat: openSeat, to } });
            setMoving(false);
          }}
          onRemove={() => {
            change({ type: 'remove', seat: openSeat });
            setOpen(null);
          }}
          onBot={(bot) => {
            change({ type: 'setBot', seat: openSeat, ...bot });
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

/** Seats around an oval, the first at the bottom, then clockwise like the game. */
function place(seat: number, seats: number) {
  const angle = (seat / seats) * 2 * Math.PI + Math.PI / 2;
  return { left: `${50 + 39 * Math.cos(angle)}%`, top: `${50 + 37 * Math.sin(angle)}%` };
}

function ShipTable() {
  return (
    <svg className="ship-table" viewBox="0 0 200 160" aria-hidden>
      <ellipse cx="100" cy="86" rx="74" ry="52" fill="#2a1e17" opacity=".5" />
      <ellipse cx="100" cy="80" rx="74" ry="52" fill="#7a5130" stroke="#2a1e17" strokeWidth="2.4" />
      <ellipse cx="100" cy="80" rx="66" ry="45" fill="#0f3d4c" stroke="#e0b252" strokeWidth="1.6" />
      <path
        d="M54 62q20-10 42 0t48-2M50 84q24 10 48 0t52 2M62 104q18 8 38 0t38 0"
        fill="none"
        stroke="#2f6474"
        strokeWidth="1.6"
      />
    </svg>
  );
}

type Bot = { character: CharacterId; level: Level };

function BotSheet(props: {
  title: string;
  taken: CharacterId[];
  first: Bot;
  yes: string;
  onDone: (bot: Bot) => void;
  onClose: () => void;
}) {
  const [bot, setBot] = useState(props.first);
  return (
    <Sheet
      title={props.title}
      onClose={props.onClose}
      footer={
        <Button kind="main" onClick={() => props.onDone(bot)}>
          {props.yes}
        </Button>
      }
    >
      <BotChoice bot={bot} taken={props.taken} onChange={setBot} />
    </Sheet>
  );
}

function BotChoice({
  bot,
  taken,
  onChange,
}: {
  bot: Bot;
  taken: CharacterId[];
  onChange: (bot: Bot) => void;
}) {
  return (
    <>
      <div className="levels" role="radiogroup" aria-label="Level">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={bot.level === level}
            onClick={() => onChange({ ...bot, level })}
          >
            <strong>{LEVEL_NAMES[level]}</strong>
            <small>{LEVEL_HELP[level]}</small>
          </button>
        ))}
      </div>
      <div className="crew" role="radiogroup" aria-label="Character">
        {CHARACTER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={bot.character === id}
            disabled={taken.includes(id) && bot.character !== id}
            onClick={() => onChange({ ...bot, character: id })}
          >
            <Portrait face={{ kind: 'crew', who: id }} />
            <span>
              <strong>{CHARACTERS[id].name}</strong>
              <small>
                {taken.includes(id) && bot.character !== id
                  ? 'Already aboard'
                  : CHARACTERS[id].about}
              </small>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function SeatSheet({
  room,
  seat,
  taken,
  moving,
  onMove,
  onRemove,
  onBot,
  onClose,
}: {
  room: RoomSnapshot;
  seat: number;
  taken: CharacterId[];
  moving: boolean;
  onMove: (to: number) => Promise<void>;
  onRemove: () => void;
  onBot: (bot: Bot) => void;
  onClose: () => void;
}) {
  const it = room.seats[seat]!;
  const count = room.seats.length;
  const [bot, setBot] = useState<Bot | null>(it.kind === 'bot' ? it : null);
  const changed =
    it.kind === 'bot' && bot && (bot.character !== it.character || bot.level !== it.level);
  return (
    <Sheet
      title={it.name}
      onClose={onClose}
      footer={
        <>
          {seat !== room.me && (
            <Button kind="danger" onClick={onRemove}>
              Remove
            </Button>
          )}
          <Button
            kind="main"
            onClick={() =>
              changed ? onBot({ character: bot.character, level: bot.level }) : onClose()
            }
          >
            {changed ? 'Save' : 'Done'}
          </Button>
        </>
      }
    >
      {count > 1 && (
        <div className="pair">
          <Button disabled={moving} onClick={() => void onMove((seat + count - 1) % count)}>
            Move back a seat
          </Button>
          <Button disabled={moving} onClick={() => void onMove((seat + 1) % count)}>
            Move on a seat
          </Button>
        </div>
      )}
      {bot && <BotChoice bot={bot} taken={taken} onChange={setBot} />}
    </Sheet>
  );
}

function Qr({ text }: { text: string }) {
  const { path, size } = useMemo(() => {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
    let d = '';
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, size: modules.size };
  }, [text]);
  return (
    <svg
      className="qr"
      data-link={text}
      viewBox={`-3 -3 ${size + 6} ${size + 6}`}
      role="img"
      aria-label="QR code with the link to this table"
    >
      <rect x="-3" y="-3" width={size + 6} height={size + 6} fill="#fff" />
      <path d={path} fill="#000" shapeRendering="crispEdges" />
    </svg>
  );
}
