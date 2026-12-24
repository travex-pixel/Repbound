import { useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../core/types';
import { Picture } from '../ui/athlete/Picture';
import { Race } from './Race';
import { snapshot, invite, link, type Lane, type Mode, type Room, type Runner } from './sprint';
import { play } from '../ui/hooks';

const endpoint = 'http://127.0.0.1:4190/race';
const session = 'rb:club:v1';
function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(session) ?? 'null') as { code: string; token: string } | null;
  } catch {
    return null;
  }
}
function Lobby({
  runner,
  mode,
  tv,
  code,
  motion,
  quit,
}: {
  runner: Runner;
  mode: Mode;
  tv: boolean;
  code: string;
  motion: boolean;
  quit: () => void;
}) {
  const [room, refresh] = useState<Room>();
  const [error, warn] = useState('');
  const auth = useRef(readSession());
  const init = useRef(false),
    seq = useRef(0),
    latest = useRef(0);
  const update = useRef<() => void>(() => {});
  async function send(op: string, target?: string) {
    const args = {
      v: 1,
      op,
      code,
      ...auth.current,
      heat: room?.heat,
      target,
      seq: (seq.current = Math.max(seq.current + 1, Date.now())),
      ...(op === 'create' || op === 'join' ? { tv, mode, runner } : {}),
    };
    const sent = performance.now();
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(3000),
      });
      const data = await res.json();
      if (data.error) throw Error(data.error);
      if (op === 'leave') return;
      const next: Room = data.room;
      if (latest.current > next.now) return;
      latest.current = next.now;
      next.now += (performance.now() - sent) / 2;
      if (!auth.current) {
        auth.current = { code: next.code, token: data.token };
        sessionStorage.setItem(session, JSON.stringify(auth.current));
      }
      refresh(next);
      warn('');
    } catch (e) {
      warn(
        e instanceof TypeError
          ? 'Local host unavailable. Start the race host or leave.'
          : (e as Error).message
      );
    }
  }
  useEffect(() => {
    update.current = () => void send('get');
  });
  useEffect(() => {
    if (!init.current) {
      init.current = true;
      void send(auth.current ? 'get' : code ? 'join' : 'create');
    }
    const timer = setInterval(
      () => {
        if (!document.hidden && auth.current) update.current();
      },
      room?.start ? 145 : 550
    );
    return () => clearInterval(timer);
    // One connection per mount. Polls use the latest heat number.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.start]);
  function leave() {
    if (auth.current) void send('leave');
    sessionStorage.removeItem(session);
    quit();
  }
  if (!room || !room.self)
    return (
      <>
        <p>{error || (!room ? 'Connecting to local host…' : 'Waiting for approval · ' + room.code)}</p>
        <button onClick={leave}>Leave</button>
      </>
    );
  const mine = room.lanes.find((l) => l.id === room.self);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {room.start ? (
        <Race
          key={room.heat}
          motion={motion}
          room={room}
          jump={() => void send('jump')}
          quit={leave}
          rematch={room.host ? () => void send('rematch') : undefined}
        />
      ) : (
        <>
          <div className="ar-brow">
            {room.mode} · Local room<button onClick={leave}>{room.host ? 'Close room' : 'Leave'}</button>
          </div>
          <div className="ar-code">{room.code}</div>
          {room.host && (
            <p>Give this code only to people you know. Each player chooses Join on this computer.</p>
          )}
          {room.waiting.map((p) => (
            <div className="ar-list" key={p.id}>
              <b>{p.alias}</b>
              <button onClick={() => void send('accept', p.id)}>Accept</button>
              <button onClick={() => void send('remove', p.id)}>Decline</button>
            </div>
          ))}
          <div className="ar-team">
            {room.lanes.map((l) => (
              <div key={l.id}>
                <Picture
                  studio
                  motion={motion}
                  label={l.runner.alias}
                  look={l.runner.look}
                  morph={l.runner.morph}
                  action={l.kudos.length ? 'proud' : 'idle'}
                />
                <strong>
                  {l.runner.alias} {l.ready ? '✓' : ''}
                </strong>
                <small>
                  {l.kudos.length} kudos{room.mode === 'Athlete' ? ' · +' + l.runner.edge + '%' : ''}
                </small>
                {mine && mine !== l && (
                  <button
                    disabled={l.kudos.includes(room.self)}
                    aria-label={'Kudos ' + l.runner.alias}
                    onClick={() => {
                      play('equip');
                      void send('kudos', l.id);
                    }}
                  >
                    {l.kudos.includes(room.self) ? 'Sent ✓' : 'Give kudos'}
                  </button>
                )}
                {room.host && mine !== l && (
                  <button aria-label={'Remove ' + l.runner.alias} onClick={() => void send('remove', l.id)}>
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
          {mine && !mine.ready && (
            <button className="rb-main" onClick={() => void send('ready')}>
              Ready
            </button>
          )}
          {room.host ? (
            <button
              disabled={room.lanes.length < 2 || room.lanes.some((l) => !l.ready)}
              className="rb-main"
              onClick={() => void send('start')}
            >
              Start race
            </button>
          ) : (
            mine?.ready && <p>Waiting for the host</p>
          )}
        </>
      )}
    </>
  );
}

export function Arena({
  look,
  morph,
  motion,
  points,
  close,
}: {
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  points: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [challenge] = useState(() => {
    try {
      return invite(location.hash);
    } catch {
      return null;
    }
  });
  const [mode, change] = useState<Mode>(challenge?.mode ?? 'Fair Play');
  const [alias, name] = useState('');
  const [url, show] = useState(''),
    [msg, say] = useState('');
  const [race, start] = useState<Room>();
  const [local] = useState(
    () =>
      ['localhost', '127.0.0.1'].includes(location.hostname) &&
      ['3000', '4102', '4103'].includes(location.port)
  );
  const [online, connect] = useState<'host' | 'join' | 'tv' | 'resume'>();
  const [code, enter] = useState(''),
    [panel, party] = useState(false);
  const runner = snapshot(alias || 'Rookie', look, morph, points, mode);
  const [discard, ignore] = useState(false);
  const rival = discard ? null : challenge;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function run() {
    show('');
    say('');
    start({
      host: true,
      mode,
      code: '',
      spectator: false,
      self: 'me',
      waiting: [],
      heat: (race?.heat ?? 0) + 1,
      start: 3000,
      now: 0,
      lanes: [{ runner, id: 'me', ready: true, jumps: [], kudos: [] }, ...(rival ? [rival.lane] : [])],
    });
  }
  function share(l: Lane) {
    show(location.origin + location.pathname + link(mode, l));
  }
  return (
    <dialog
      ref={dialog}
      className="ar-modal"
      aria-label="Sunset Sprint"
      onCancel={(e) => {
        e.preventDefault();
        if (!online) close();
      }}
    >
      {online ? (
        <Lobby
          runner={runner}
          mode={mode}
          tv={online === 'tv'}
          code={online === 'join' ? code : ''}
          motion={motion}
          quit={() => connect(undefined)}
        />
      ) : race ? (
        <>
          <Race key={race.heat} room={race} motion={motion} quit={close} rematch={run} share={share} />
          {url && (
            <div className="ar-share">
              <p>
                Anyone with the link sees your race alias, look, virtual bonus and jump replay. Self-reported,
                no workout details.
              </p>
              <input aria-label="Race link" readOnly value={url} onFocus={(e) => e.target.select()} />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    say('Copied');
                  } catch {
                    say('Select the link to copy');
                  }
                }}
              >
                {msg || 'Copy challenge link'}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="ar-brow">
            Hurdles · 14 gates<button onClick={close}>Close</button>
          </div>
          <h2>Sunset Sprint</h2>
          {rival ? (
            <div className="ar-team">
              {[runner, rival.lane.runner].map((r, i) => (
                <div key={i}>
                  <Picture label={r.alias} studio motion={motion} look={r.look} morph={r.morph} />
                  {r.alias} · +{r.edge}%
                </div>
              ))}
            </div>
          ) : (
            <Picture label="Race athlete" motion={motion} look={look} morph={morph} action="proud" />
          )}
          {rival ? (
            <p>
              {mode} · Race a shared replay. <button onClick={() => ignore(true)}>Decline</button>
            </p>
          ) : (
            <div className="rb-choice">
              {(['Fair Play', 'Athlete'] as const).map((m) => (
                <button key={m} aria-pressed={mode === m} onClick={() => change(m)}>
                  {m}
                </button>
              ))}
            </div>
          )}
          <p>
            {mode === 'Fair Play'
              ? 'Equal timing for everyone.'
              : 'Your Speed and Endurance points give +' +
                runner.edge +
                '% jump tolerance (max 10%). Self-reported. Same gold zone.'}{' '}
            Tap on green. Gold earns 3 points, green earns 2.
          </p>
          <input
            aria-label="Race alias"
            placeholder="Race alias · optional"
            maxLength={16}
            value={alias}
            onChange={(e) => name(e.target.value)}
          />
          {!panel ? (
            <>
              <button className="rb-main" onClick={run}>
                {rival ? 'Race replay' : 'Run & challenge'}
              </button>
              <p>
                {rival
                  ? 'Recorded opponent · no live connection'
                  : 'Finish a run to send a replay to a mate.'}
              </p>
              {local && !rival && <button onClick={() => party(true)}>Local party</button>}
            </>
          ) : (
            <>
              <p>
                Local test only. Joining shares your alias, athlete look and game bonus with room
                participants. No account or history.
              </p>
              {readSession() ? (
                <button onClick={() => connect('resume')}>Reconnect</button>
              ) : (
                <>
                  <div className="rb-choice">
                    <button onClick={() => connect('host')}>Host race</button>
                    <button onClick={() => connect('tv')}>Host TV</button>
                  </div>
                  <div className="ar-list">
                    <input
                      aria-label="Room code"
                      placeholder="Room code"
                      maxLength={8}
                      value={code}
                      onChange={(e) => enter(e.target.value.toUpperCase().trim())}
                    />
                    <button disabled={code.length !== 8} onClick={() => connect('join')}>
                      Join
                    </button>
                  </div>
                </>
              )}
              <button onClick={() => party(false)}>Back</button>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
