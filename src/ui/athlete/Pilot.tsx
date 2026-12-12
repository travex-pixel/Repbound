'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bootRuntime, requestPersistence, type GameRuntime } from '../../state/boot';
import type { Workout } from '../../core/types';
import { SAVE_PREFIX, BACKUP_PREFIX } from '../../core/save/store';
import { registerItems } from '../../core/items/inventory';
import { loadRegistry } from '../../assets/registry';
import { RULES } from '../../core/progression';
import { sfx } from '../../audio/sfx';
import { installTapSounds, play } from '../hooks';
import { BootScreen } from '../BootScreen';
import { Customise, sample } from './Customise';
import { Mirror } from './Mirror';
import { Log, type Session } from './Log';
import { Backup } from './Backup';
import { Picture, download } from './Picture';
import { confirmWrite, consentKey, diaryKey, focus, record, sportOf, timeline } from './model';
import { Dock } from './Dock';
import './pilot.css';

const titles = {
  intro: 'Your training. Your athlete.',
  home: 'Hearth',
  look: 'Make it yours',
  log: 'Log a workout',
  edit: 'Correct a workout',
  mirror: 'The Mirror',
  history: 'Journey',
  settings: 'Profile',
  backup: 'Your history',
  reward: 'Workout saved',
  rest: 'Time to recharge',
};
type Screen = keyof typeof titles;
let shared: Promise<GameRuntime> | undefined;
async function open() {
  const rt = await bootRuntime();
  if (rt.storage.backend !== 'indexeddb')
    throw Error(
      'Reliable device storage is unavailable. Open in a regular Safari or Chrome tab with storage enabled.'
    );
  // A linked Classic save can upload automatically when Classic opens again.
  // Do not put local pilot records into an account's existing upload stream.
  for (let i = 0; i < rt.storage.length; i++) {
    const key = rt.storage.key(i);
    if (key?.startsWith('repbound:linked:') && rt.storage.getItem(key) === 'player')
      throw Error('This browser is linked to an online account. Use a separate browser for the local pilot.');
  }
  registerItems((await loadRegistry()).items());
  rt.store.boot();
  if (rt.store.getState().isDemo) rt.store.exitDemo();
  const save = rt.store.getState().save;
  if (
    (!save && [SAVE_PREFIX, BACKUP_PREFIX].some((k) => rt.storage.getItem(k + 'player') !== null)) ||
    (save && save.slot !== 'player')
  )
    throw Error('Your existing history could not be read safely. Keep this browser data and contact the organiser.');
  if (save && rt.storage.getItem(consentKey)) record(rt, 'return');
  return rt;
}

export function Pilot() {
  const [runtime, setRuntime] = useState<GameRuntime>();
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let live = true;
    (shared ??= open()).then(
      (rt) => {
        if (live) setRuntime(rt);
      },
      (e) => {
        if (live) setFailure(String(e));
      }
    );
    return () => {
      live = false;
    };
  }, []);
  if (failure) return <BootScreen message={failure} />;
  return runtime ? <Dashboard rt={runtime} /> : <BootScreen />;
}

function Dashboard({ rt }: { rt: GameRuntime }) {
  const { store, storage } = rt;
  const game = useSyncExternalStore(store.subscribe, store.getState);
  const { save, readOnly } = game;
  const current = save?.hero;
  const history = useMemo(() => timeline(save?.workouts ?? []), [save?.workouts]);
  const { rows, now, latest } = history;
  const [screen, setScreen] = useState<Screen>(() =>
    !storage.getItem(consentKey) ? 'intro' : save ? 'home' : 'look'
  );
  const [selected, select] = useState<Workout>();
  const [reaction, setReaction] = useState<Workout>();
  const [flag, setFlag] = useState(false);
  const [pr, setPr] = useState(false);
  const [wave, greet] = useState(false);
  const [adult, setAdult] = useState(false);
  const [diary, setDiary] = useState(() => !!storage.getItem(diaryKey));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const writeSequence = useRef(0);
  const retry = useRef<() => void>(() => {});
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [system, setSystem] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const settings = save?.settings;
  const motion = settings?.reducedMotion === 'off' || (!system && settings?.reducedMotion !== 'on');
  const sound = useSyncExternalStore(sfx.subscribe, sfx.getState, () => 'unavailable');
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystem(media.matches);
    media.addEventListener('change', onChange);
    const stop = installTapSounds();
    return () => {
      stop();
      media.removeEventListener('change', onChange);
    };
  }, []);
  useEffect(() => {
    sfx.setEnabled(settings?.sound ?? true);
    sfx.setMasterVolume(settings?.soundVolume ?? 0.7);
    sfx.setReduced(!motion);
  }, [settings, motion]);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
    if (screen === 'home') record(rt, 'view');
    if (screen === 'mirror') record(rt, 'mirror');
    if (screen === 'reward') record(rt, 'reaction');
  }, [screen, rt]);
  useEffect(() => {
    if (!wave) return;
    const timer = window.setTimeout(() => greet(false), 1800);
    return () => window.clearTimeout(timer);
  }, [wave]);

  function go(next: Screen) {
    setError('');
    setMessage('');
    greet(false);
    setScreen(next);
  }
  const home = () => go(save ? 'home' : 'look');
  async function run(write: () => void, success: () => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    writeSequence.current++;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      write();
      if (await confirmWrite(rt)) {
        retry.current = success;
        setFailed(true);
        record(rt, 'save_error');
        return;
      }
      setFailed(false);
      success();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete this action.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  function log(session: Session) {
    if (readOnly) return;
    const edit = screen === 'edit' && selected;
    if (edit && edit.source.kind !== 'manual') return;
    const similar = rows.some(
      (w) =>
        w.id !== (edit ? edit.id : null) &&
        w.category === session.category &&
        Math.abs(Date.parse(w.performedAt) - Date.parse(session.performedAt)) <= RULES.duplicate.windowMin * 60000 &&
        Math.abs(w.durationMin - session.durationMin) <= w.durationMin * RULES.duplicate.durationTolerance
    );
    if (similar)
      return setError(
        'A similar session is already in your journal within ten minutes of this one. Review it before logging again.'
      );
    run(
      () => {
        const result = edit ? store.editWorkout(edit.id, session) : store.logWorkout(session);
        if (!result.ok) throw Error(result.errors.join(' '));
        const { reward } = result;
        store.consumeReward(reward.id);
        setReaction(reward.workout ?? undefined);
        setFlag(
          [1, 5, 20].includes(reward.after.totals.activeDays) &&
            reward.before.totals.activeDays < reward.after.totals.activeDays
        );
        setPr(!!reward.after.rewards.find((r) => r.workoutId === reward.workout?.id)?.personalBests.length);
        if (!edit) record(rt, 'logged');
      },
      () => {
        if (edit) {
          go('history');
          setMessage('Correction saved.');
        } else {
          go('reward');
          play('item_unlock');
        }
      }
    );
  }
  const look = current?.appearance ?? sample;
  const achievement = now.totals.activeDays;
  const flags = [1, 5, 20].filter((days) => achievement >= days).length;
  const reactionAction = reaction && ['run', 'walk', 'cycle'].includes(reaction.category) ? 'stride' : 'proud';
  const scene = (screen === 'home' || screen === 'rest' || screen === 'reward' || screen === 'intro') && (
    <Picture
      label={screen === 'intro' ? 'Athlete at a lakeside camp' : current?.name + ' at the Hearth'}
      look={screen === 'intro' ? sample : look}
      morph={now.morphology}
      motion={motion}
      action={wave ? 'wave' : screen === 'reward' ? reactionAction : screen === 'rest' ? 'rest' : 'idle'}
      flags={screen === 'intro' ? 0 : flags}
    />
  );
  const overview = screen === 'intro' || screen === 'home';
  const stats = (
    <div className="rb-stats">
      {[
        [now.totals.sessions, 'Sessions'],
        [Math.round(now.totals.minutes), 'Minutes'],
        [achievement, 'Active days'],
      ].map(([v, k]) => (
        <div key={k}>
          <strong>{v}</strong>
          <span>{k}</span>
        </div>
      ))}
    </div>
  );

  const active =
    screen === 'edit'
      ? 'history'
      : screen === 'reward'
        ? 'log'
        : ['backup', 'look'].includes(screen)
          ? 'settings'
          : screen === 'rest'
            ? 'home'
            : screen;
  const detail = screen !== active || screen === 'look' || screen === 'backup';
  return (
    <main className="rb" data-motion={motion ? 'on' : 'off'} data-screen={screen}>
      <div className="rb-shell">
        <header>
          {overview ? (
            <strong>
              REP<span>BOUND</span>
            </strong>
          ) : (
            <h1 ref={heading} tabIndex={-1}>
              {screen === 'reward' && pr ? 'Personal best!' : titles[screen]}
            </h1>
          )}
          {detail ? (
            <button
              disabled={failed || busy}
              onClick={() =>
                go(
                  screen === 'edit'
                    ? 'history'
                    : screen === 'backup'
                      ? save
                        ? 'settings'
                        : 'look'
                      : screen === 'look'
                        ? save
                          ? 'settings'
                          : 'intro'
                        : 'home'
                )
              }
            >
              ← Back
            </button>
          ) : (
            <small>{screen === 'intro' ? 'SEASON ZERO' : screen === 'home' ? 'LAKESIDE' : 'REPBOUND'}</small>
          )}
        </header>
        <div ref={panel} className="rb-page">
          {failed && (
            <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="alert" className="rb-box rb-stack">
              <h2>Save unconfirmed</h2>
              <p>Keep this tab open. Your latest changes are in memory. Free some device space and try again.</p>
              <button onClick={() => run(() => {}, retry.current)}>Retry saving</button>
              {save && (
                <button
                  onClick={() => {
                    const text = store.exportSave();
                    if (text) download(new Blob([text], { type: 'application/json' }), 'repbound-recovery.json');
                  }}
                >
                  Download recovery file
                </button>
              )}
            </div>
          )}
          {busy && <p role="status">Saving on this device…</p>}
          {error && (
            <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="rb-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="status" className="rb-notice">
              {message}
            </p>
          )}
          <fieldset disabled={busy || failed} className="rb-stack">
            {screen === 'intro' && (
              <>
                {scene}
                <div className="rb-stack rb-intro">
                  <h1 ref={heading} tabIndex={-1}>
                    Your training.
                    <br />
                    <em>Your athlete.</em>
                  </h1>
                  <p>
                    {save
                      ? 'This opens your Classic player. Both modes share your look, settings and training journal.'
                      : 'Log real workouts. Watch your pixel athlete change with the way you train.'}
                  </p>
                  <label className="rb-check">
                    <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                    I’m 18 or older. I understand my history is kept in this browser and I need to back it up.
                  </label>
                  <button
                    className="rb-main"
                    disabled={!adult}
                    onClick={() => run(() => storage.setItem(consentKey, 'yes'), home)}
                  >
                    {save ? 'Open my athlete' : 'Build my athlete'}
                  </button>
                  {!save && (
                    <button
                      disabled={!adult}
                      onClick={() =>
                        run(
                          () => storage.setItem(consentKey, 'yes'),
                          () => go('backup')
                        )
                      }
                    >
                      Restore a backup
                    </button>
                  )}
                </div>
              </>
            )}
            {screen === 'home' && current && (
              <>
                <button
                  className="rb-stage"
                  aria-label="Greet your athlete"
                  onClick={() => {
                    greet(true);
                    if (latest?.performedAt.slice(0, 10) !== rt.clock().slice(0, 10)) record(rt, 'rest_interaction');
                  }}
                >
                  {scene}
                </button>
                <div className="rb-name">
                  <div>
                    <small>{wave ? 'GOOD TO SEE YOU' : 'HEARTH  /  LAKESIDE'}</small>
                    <h1 tabIndex={-1} ref={heading}>
                      {current.name}
                    </h1>
                  </div>
                  {!readOnly && <button onClick={() => go('look')}>Edit look</button>}
                </div>
                {stats}
                {game.repaired.length > 0 && <p role="status">{game.repaired.join(' ')}</p>}
                {readOnly ? (
                  <p role="alert">Newer save opened read-only. Export your original from Settings.</p>
                ) : (
                  <>
                    <button
                      className="rb-main"
                      onClick={() => {
                        select(undefined);
                        go('log');
                      }}
                    >
                      ＋ Log workout
                    </button>
                    {latest && latest.source.kind === 'manual' && (
                      <button
                        onClick={() => {
                          select(latest);
                          go('log');
                        }}
                      >
                        Repeat {sportOf(latest)} · {latest.durationMin} min
                      </button>
                    )}
                  </>
                )}
                <div className="rb-choice">
                  <button
                    onClick={() => {
                      if (latest?.performedAt.slice(0, 10) !== rt.clock().slice(0, 10))
                        record(rt, 'rest_interaction');
                      go('rest');
                    }}
                  >
                    Rest
                  </button>
                </div>
                <p className="rb-caption">
                  {latest
                    ? 'Latest · ' + sportOf(latest) + ' · ' + latest.performedAt.slice(0, 10)
                    : 'Start with a session you’ve already completed.'}
                </p>
              </>
            )}
            {screen === 'look' && !readOnly && (
              <Customise
                hero={current}
                morph={now.morphology}
                motion={motion}
                submit={(name, a, keepDiary) => {
                  void requestPersistence();
                  run(
                    () => {
                      if (current) store.personalise(name, a);
                      else {
                        store.createHero({ name, appearance: a });
                        store.completeOnboarding();
                        if (keepDiary && !storage.getItem(diaryKey)) {
                          storage.setItem(diaryKey, '[]');
                          setDiary(true);
                        }
                        record(rt, 'created');
                      }
                    },
                    () => go('home')
                  );
                }}
              />
            )}
            {screen === 'look' && !current && <button onClick={() => go('backup')}>Restore a backup instead</button>}
            {screen === 'log' && readOnly && <p role="alert">This newer save is read-only.</p>}
            {!readOnly && (screen === 'edit' || screen === 'log') && (
              <Log initial={selected} editing={screen === 'edit'} submit={log} now={store.clock} />
            )}
            {screen === 'reward' && reaction && (
              <>
                {scene}
                <div className="rb-box rb-stack" role="status">
                  <small>SELF-REPORTED · SAVED ON DEVICE</small>
                  <h2>
                    {sportOf(reaction)} · {reaction.durationMin} min
                  </h2>
                  <p>
                    Training focus · {focus(reaction)}.{' '}
                    {flag
                      ? 'You raised a camp flag for ' +
                        achievement +
                        ' active ' +
                        (achievement === 1 ? 'day.' : 'days.')
                      : 'Your session is in the journal.'}
                  </p>
                </div>
                <button className="rb-main" onClick={() => go('mirror')}>
                  See my progress
                </button>
                <button onClick={home}>Return to Hearth</button>
              </>
            )}
            {screen === 'rest' && (
              <>
                {scene}
                <p>Take the time you need. A day off, an injury or a holiday won’t erase your progress.</p>
                <button className="rb-main" onClick={home}>
                  Return to Hearth
                </button>
              </>
            )}
            {screen === 'history' && (
              <>
                {stats}
                {!rows.length && <p>Your training journal is empty.</p>}
                {[...rows].reverse().map((w) => (
                  <div className="rb-box rb-stack" key={w.id}>
                    <small>
                      {w.performedAt.slice(0, 10)} · {w.source.kind === 'manual' ? 'SELF-REPORTED' : 'IMPORTED'}
                    </small>
                    <h3>
                      {w.title || sportOf(w)} · {w.durationMin} min
                      {w.distanceKm != null ? ' · ' + w.distanceKm + ' km' : ''}
                    </h3>
                    {w.exercises?.map((x, i) => (
                      <p key={i}>
                        {x.exerciseId} · {x.sets} × {x.reps}
                        {x.loadKg != null ? ' · ' + x.loadKg + ' kg' : ''}
                      </p>
                    ))}
                    {!readOnly && w.source.kind === 'manual' && (
                      <div className="rb-choice">
                        <button
                          onClick={() => {
                            select(w);
                            go('edit');
                          }}
                        >
                          Correct
                        </button>
                        <button
                          className="rb-warn"
                          onClick={() => {
                            if (
                              !window.confirm(
                                'Remove ' +
                                  sportOf(w) +
                                  ' on ' +
                                  w.performedAt.slice(0, 10) +
                                  '? Your timeline will be recalculated.'
                              )
                            )
                              return;
                            run(
                              () => {
                                const event = store.deleteWorkout(w.id);
                                if (event) store.consumeReward(event.id);
                              },
                              () => setMessage('Session removed.')
                            );
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
            {screen === 'mirror' && current && <Mirror rt={rt} history={history} hero={current} />}
            {screen === 'backup' && (
              <Backup
                rt={rt}
                run={run}
                done={() => {
                  go('home');
                  setMessage('Backup restored on this device.');
                }}
              />
            )}
            {screen === 'settings' && settings && (
              <>
                {!readOnly && <button onClick={() => go('look')}>Edit look</button>}
                <button className="rb-main" onClick={() => go('backup')}>
                  Backup & restore
                </button>
                <p>Stored on this device only. Download a backup after training.</p>
                {!readOnly && (
                  <div className="rb-box rb-stack">
                    <label className="rb-check">
                      <input
                        type="checkbox"
                        checked={settings.sound}
                        onChange={(e) =>
                          run(
                            () => store.updateSettings({ sound: e.target.checked }),
                            () => {}
                          )
                        }
                      />
                      Sound · {sound}
                    </label>
                    <label>
                      Volume
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step=".05"
                        value={settings.soundVolume}
                        onChange={(e) => {
                          // Dragging can start a newer transaction before an older one settles.
                          const sequence = ++writeSequence.current;
                          store.updateSettings({ soundVolume: +e.target.value });
                          void confirmWrite(rt).then((error) => {
                            if (error && sequence === writeSequence.current) {
                              retry.current = () => {};
                              setFailed(true);
                            }
                          });
                        }}
                      />
                    </label>
                    {settings.sound && !settings.soundVolume && <p>Raise the volume to test sound.</p>}
                    <button
                      data-sfx="none"
                      disabled={!settings.sound || !settings.soundVolume}
                      onClick={async () => {
                        await sfx.unlock();
                        play('ui_confirm');
                      }}
                    >
                      Test sound
                    </button>
                    <label>
                      Reduced motion
                      <select
                        value={settings.reducedMotion}
                        onChange={(e) =>
                          run(
                            () =>
                              store.updateSettings({
                                reducedMotion: e.target.value as typeof settings.reducedMotion,
                              }),
                            () => {}
                          )
                        }
                      >
                        <option value="system">Use device setting</option>
                        <option value="on">On</option>
                        <option value="off">Off</option>
                      </select>
                    </label>
                  </div>
                )}
                <div className="rb-box rb-stack">
                  <h2>Optional pilot diary</h2>
                  <p>
                    Keep dates and actions like opening the Mirror here. Nothing is sent. Turning this off erases the
                    diary.
                  </p>
                  <label className="rb-check">
                    <input
                      type="checkbox"
                      checked={diary}
                      onChange={(e) => {
                        const enable = e.target.checked;
                        run(
                          () => {
                            if (enable) storage.setItem(diaryKey, '[]');
                            else storage.removeItem(diaryKey);
                          },
                          () => setDiary(enable)
                        );
                      }}
                    />
                    Keep a local diary
                  </label>
                  {diary && (
                    <>
                      <button
                        onClick={() =>
                          download(
                            new Blob([storage.getItem(diaryKey) ?? '[]'], { type: 'application/json' }),
                            'repbound-diary.json'
                          )
                        }
                      >
                        Download diary
                      </button>
                      <button
                        onClick={() => {
                          record(rt, 'display_interest');
                          setMessage('Interest recorded in your local diary.');
                        }}
                      >
                        I’d try a desk display
                      </button>
                    </>
                  )}
                </div>
                {/* A full navigation releases the exclusive writer lock before Classic reopens IndexedDB. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a className="rb-classic" href="/">
                  Open Classic
                </a>
                {!readOnly && (
                  <details>
                    <summary>Remove my data</summary>
                    <div className="rb-stack">
                      <p>
                        This deletes your local player in both modes, your backup copy and diary. Download an external
                        backup first.
                      </p>
                      <button
                        className="rb-warn"
                        onClick={() => {
                          if (
                            window.prompt('Type DELETE to erase this player and local backups from both modes.') !==
                            'DELETE'
                          )
                            return;
                          run(
                            () => store.resetPlayer(),
                            () => window.location.reload()
                          );
                        }}
                      >
                        Erase this player
                      </button>
                    </div>
                  </details>
                )}
              </>
            )}
          </fieldset>
        </div>
        {current && screen !== 'intro' && (
          <Dock
            locked={busy || failed}
            active={active}
            change={(tab) => {
              if (tab === 'log') select(undefined);
              go(tab);
            }}
          />
        )}
      </div>
    </main>
  );
}
