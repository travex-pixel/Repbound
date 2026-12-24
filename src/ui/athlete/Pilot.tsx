'use client';
import {suggest,extraRep,memoryLine} from './effort'
import {voiceOf,lines} from './dialogue'
import { appearanceOf } from '../../core/character/appearance';
import { fullKit } from '../../core/character/style';
import { Visitors } from './Visitors';
import { Insignia } from './Insignia';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bootRuntime, requestPersistence, type GameRuntime } from '../../state/boot';
import { readTrace } from './hurdles';
import type { Target, Workout } from '../../core/types';
import { SAVE_PREFIX, BACKUP_PREFIX } from '../../core/save/store';
import { registerItems } from '../../core/items/inventory';
import { loadRegistry } from '../../assets/registry';
import { RULES } from '../../core/progression';
import { themes } from '../../audio/themes';
import { sfx } from '../../audio/sfx';
import { installTapSounds, play } from '../hooks';
import { BootScreen } from '../BootScreen';
import { Customise, sample, partner, Tile } from './Customise';
import { Journey } from './Progress';
import { Mirror } from './Mirror';
import { readPlans, bookKey, type Plan } from './Splits';
import { Log, type Session } from './Log';
import { Backup } from './Backup';
import { Picture, download } from './Picture';
import { confirmWrite, consentKey, diaryKey, record, sportOf, timeline } from './model';
import { Camp } from './Stage';
import { Reward } from './Reward';
import { Hevy } from './Hevy';
import {fromHevy} from '../../core/workouts/hevy'
import './glow.css'
import { Activities } from './Activities';
import { earned, milestones, training } from './training';
import type { Sport } from './model';
import { Dock } from './Dock';
import { GoalBook, Pennant, type GoalPage } from './GoalBook';
import { getPlan, goalProgress, goalReaction } from './goalProgress';
import { Goals, aspiration } from './Ambition';
import { Gym } from './Gym';
import { begin, draftKey, readDraft, favKey, nameOf, type Draft } from './gym';
import { choices } from './model';
import { illustration, routes, examples, type SampleCount, type Route } from './illustration';
import { Memories } from './Memories';
import { highlights } from './memories';
import { labels } from './Regions';
import './pilot.css';
import './reel.css';
import './touch.css';
import './heartbeat.css';
import './awards.css';
import './form.css';
import './retreat.css';
import './arena.css'
import {Arena} from '../../arena/Arena'
import {Pins,EditRoutine,readPrefs,type Prefs} from './Pins'
import type {WorkoutTemplate} from '../../core/types'

import { Decorate,Inventory } from './Room';
import { Awards } from './Awards';
import { Shop, ShopButton, type Fitting } from './Shop';
import { dayLabel } from './memories';

const titles = {
  intro: 'Your training. Your athlete.',
  home: 'Home',
  look: 'Make it yours',
  log: 'Train',
  gym: 'Gym mode',
  quick: 'Log workout',
  edit: 'Correct a workout',
  mirror: 'Me',
  history: 'History',
  journal: 'Training journal',
  settings: 'Settings',
  backup: 'Backup & restore',
  reward: 'Workout saved',
  reel: 'Memories',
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
      throw Error(
        'This browser is linked to an online account. Open Repbound in another browser to keep your saves separate.'
      );
  }
  registerItems((await loadRegistry()).items());
  rt.store.boot();
  if (rt.store.getState().isDemo) rt.store.exitDemo();
  const save = rt.store.getState().save;
  if (
    (!save && [SAVE_PREFIX, BACKUP_PREFIX].some((k) => rt.storage.getItem(k + 'player') !== null)) ||
    (save && save.slot !== 'player')
  )
    throw Error(
      'Your existing history could not be read safely. Keep this browser data and contact the organiser.'
    );
  if (save && rt.storage.getItem(consentKey)) record(rt, 'return');
  return rt;
}

// A separate, explicitly labelled example. No store or player input.
function Introduction({
  motion,
  female,
  swap,
}: {
  motion: boolean;
  female: boolean;
  swap: (f: boolean) => void;
}) {
  const [route, show] = useState<Route>('Upper');
  const [count, setCount] = useState<SampleCount>(100);
  const example = female ? partner : sample;
  const start = useMemo(() => illustration(), []);
  const morph = useMemo(() => illustration(route, count), [route, count]);
  return (
    <div className="rb-example">
      <div className="demo-switch" role="group" aria-label="Training examples">
        {routes.map((r) => (
          <button key={r} aria-pressed={route === r} onClick={() => show(r)}>
            {r}
          </button>
        ))}
      </div>
      <div className="demo-scene">
        <Picture
          motion={motion}
          label={`Demo. Same athlete before and after ${count} ${route.toLowerCase()} workouts`}
          companion={example}
          companionMorph={morph}
          look={example}
          rear={route === 'Back'}
          morph={start}
        />
        <div className="demo-captions" role="status">
          <span>Start</span>
          <span className="demo-arrow" aria-hidden="true">
            →
          </span>
          <span>After {count} workouts</span>
          <span className="demo-sr">Demo · {route}</span>
        </div>
      </div>
      <div className="demo-controls" role="group" aria-label="Example workout count">
        <span>Demo</span>
        {examples.map((n) => (
          <button
            key={n}
            aria-label={`Preview ${n} workouts`}
            aria-pressed={count === n}
            onClick={() => setCount(n)}
          >
            {n}
          </button>
        ))}
        <button className="switch-athlete" onClick={() => swap(!female)}>
          <Tile look={appearanceOf(female ? sample : partner)} morph={start} crop={[40, 17, 37]} />
          Switch athlete
        </button>
      </div>
    </div>
  );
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
  const [, refreshDate] = useState('');
  const calendarDay = rt.clock().slice(0, 10);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) refreshDate(rt.clock().slice(0,10)); };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [rt]);
  const [invited]=useState(()=>location.hash.startsWith('#heat='))
  const history = useMemo(() => timeline(save?.workouts ?? [], calendarDay), [save?.workouts, calendarDay]);
  const { rows, now, latest } = history;
  const reel = useMemo(() => highlights(history), [history]);
  const feature = reel[0];
  const away = latest && Date.parse(rt.clock()) - Date.parse(latest.performedAt) >= 14 * 86400000;
  const [screen, setScreen] = useState<Screen>(() =>
    !storage.getItem(consentKey) ? 'intro' : save ? 'home' : 'look'
  );
  const [female, swap] = useState(false);
  const [panelMode,showPanel]=useState<'home'|'items'>();
  const shuttleKey='repbound:athlete:flight';
  const [flight,saveFlight]=useState(()=>Number(storage.getItem(shuttleKey))||0);
  const [cabinet, showCabinet] = useState(false);
  const [fitting, openShop] = useState<Fitting>();
  const [memory, setMemory] = useState(0);
  const [initialRegion, inspect] = useState<Target>();
  const [statsFirst, openStats] = useState(false);
  const [selected, select] = useState<Workout>();
  const [priorForm, setPriorForm] = useState<Record<Target, number>>();
  const [arena,racing]=useState(false)
  const [cool,relax]=useState(false)
  const [voice,tone]=useState(()=>voiceOf(storage.getItem('repbound:athlete:voice')))
  const [talk,chat]=useState(()=>storage.getItem('repbound:athlete:talk')!=='off')
  const [pose,celebrate]=useState<'proud'|'wave'|'smile'>(()=>{const p=storage.getItem('repbound:athlete:pose');return p==='wave'||p==='smile'?p:'proud'})
  const [reaction, setReaction] = useState<Workout>();
  const [flag, setFlag] = useState(false);
  const [fixedBuild, freeze] = useState(() => storage.getItem('repbound:athlete:fixed') === 'yes');
  const startingBuild = useMemo(() => timeline([]).now.morphology, []);
  const appearanceMorph = fixedBuild ? startingBuild : history.current;
  const [goalPage, openGoals] = useState<GoalPage>();
  const plan = useMemo(() => getPlan(save?.trainingGoals, Number(storage.getItem('repbound:athlete:cadence'))), [save?.trainingGoals, storage]);
  const marks = useMemo(() => goalProgress(plan,rows,calendarDay), [plan,rows,calendarDay]);
  const [newSession,justLogged]=useState(false);
  const goalUpdate = useMemo(() => newSession && reaction && screen === 'reward' ? goalReaction(plan,rows,calendarDay,reaction.id) : undefined, [plan,rows,calendarDay,reaction,screen,newSession]);
  const doneGoal = !!marks.first || !!plan.weekly && marks.weeklyValue >= plan.weekly.target;
  const souvenirs = useMemo(
    () =>
      ['Strength', 'Run', 'Basketball'].reduce(
        (mask, name, i) => (rows.filter((w) => sportOf(w) === name).length >= 3 ? mask | (1 << i) : mask),
        0
      ),
    [rows]
  );
  const [runBest, setRunBest] = useState(() => Number(storage.getItem('repbound:athlete:hurdles')) || 0);
  const [trace, setTrace] = useState(() => readTrace(storage.getItem('repbound:athlete:ghost'), runBest));
  const [dinkBest, setDinkBest] = useState(() => Number(storage.getItem('repbound:athlete:dinks')) || 0);
  const [best, setBest] = useState(() => Number(storage.getItem('repbound:athlete:hoops')) || 0);
  const [pr, setPr] = useState(false);
  const [choice, pick] = useState<Sport>('Strength');
  const hapticKey = 'repbound:athlete:haptics';
  const haptics = storage.getItem(hapticKey) === 'yes';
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
  const goalKey = 'repbound:athlete:goal';
  const [goal, goalSet] = useState(() => Number(storage.getItem(goalKey)) || 0);
  const target = useMemo(() => aspiration(goal, rows, now), [goal, rows, now]);
  const musicKey = 'repbound:athlete:music';
  const tuneKey = 'repbound:athlete:tune';
  const [theme, chooseTheme] = useState(
    () => themes.find((t) => t === storage.getItem(tuneKey)) ?? themes[0]
  );
  const [music, volume] = useState(() =>
    Number(storage.getItem(musicKey) ?? (settings?.sound === false ? 0 : 0.16))
  );
  useEffect(() => {
    sfx.selectTheme(theme);
    sfx.setMusic(music);
  }, [music, theme]);
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) sfx.suspend();
      else void sfx.resume();
    };
    const pause = () => sfx.suspend();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
      sfx.setMusic(0);
    };
  }, []);
  const sound = useSyncExternalStore(sfx.subscribe, sfx.getState, () => 'unavailable');
  useEffect(() => {
    const viewport = window.visualViewport;
    function fit() {
      const shell = panel.current?.parentElement;
      if (!shell || !viewport) return;
      const keyboard = viewport.scale === 1 && viewport.height < window.innerHeight - 90;
      shell.dataset.keyboard = keyboard ? 'open' : 'closed';
      shell.style.height = keyboard ? viewport.height + 'px' : '';
      if (
        keyboard &&
        (document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement)
      )
        document.activeElement.scrollIntoView({ block: 'center' });
    }
    viewport?.addEventListener('resize', fit);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystem(media.matches);
    media.addEventListener('change', onChange);
    const stop = installTapSounds();
    return () => {
      viewport?.removeEventListener('resize', fit);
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
  function go(next: Screen, stats = false, region?: Target) {
    if(next!=='reward') justLogged(false);
    openGoals(undefined);importing(false);relax(false);manage(undefined);showPanel(undefined);
    inspect(region);
    if (next !== 'reel') setMemory(0);
    openStats(stats);
    setError('');
    setMessage('');

    openShop(undefined);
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
  const owner = save?.createdAt ?? '';
  const prefKey='repbound:athlete:shortcuts:'+owner;
  const [prefs,updatePrefs]=useState(()=>readPrefs(storage.getItem(prefKey)))
  const recall=useMemo(()=>latest&&memoryLine(rows,latest),[latest,rows])
  const [editingRoutine,manage]=useState<{source:WorkoutTemplate;copy:boolean}>()
  function prefer(v:Partial<Prefs>){
    const next={...prefs,...v};updatePrefs(next);storage.setItem(prefKey,JSON.stringify(next))
    void storage.flush().then(()=>{if(storage.lastError)setError('Could not save device preferences.')})
  }
  const [hevy,importing]=useState(false)
  const [raw, setRaw] = useState(() => storage.getItem(draftKey));
  const lead=!raw&&save?.templates?.find(t=>t.exercises?.length&&'gym:'+t.id===prefs.links[0]?.id)
  const draft = useMemo(() => readDraft(raw, owner), [raw, owner]);
  const [plans, setPlans] = useState(() => readPlans(storage));
  const [preset, loadPlan] = useState<Plan>();
  const [pins, pin] = useState(() => storage.getItem(favKey)?.split('|') ?? []);
  const favourites = choices.filter((s) => pins.includes(s));
  function update(d?: Draft) {
    const data = d ? JSON.stringify(d) : null;
    if (data) storage.setItem(draftKey, data);
    else storage.removeItem(draftKey);
    setRaw(data);
    void storage.flush().then(() => {
      if (storage.lastError) setError('Draft write failed. Keep this tab open and retry.');
    });
  }
  function start(source?: Parameters<typeof begin>[2], edit?: Workout, notes?: string) {
    if (raw) {
      go('gym');
      setMessage('Finish or discard the current draft first.');
      return;
    }
    try {
      const session = begin(owner, rt.clock(), source, edit);
      if(source&&!edit&&source.id!=='preview'&&session.blocks.length){
        session.guided=true
        if('name' in source)suggest(session,rows,rt.clock())
      }
      if(notes)session.notes=notes;
      update(session);
      go('gym');
    } catch {
      setError('Could not read this routine. Your history is unchanged.');
    }
  }
  function log(session: Session, gym?: Draft,hevyId?:string) {
    if (readOnly) return;
    const edit = gym?.edit ? rows.find((w) => w.id === gym.edit!.id) : screen === 'edit' && selected;
    if (gym?.edit && !edit) return setError('This session no longer exists.');
    if (edit && edit.source.kind !== 'manual'&&!fromHevy(edit)) return;
    const similar = rows.some(
      (w) =>
        w.id !== (edit ? edit.id : null) &&
        w.category === session.category &&
        Math.abs(Date.parse(w.performedAt) - Date.parse(session.performedAt)) <=
          RULES.duplicate.windowMin * 60000 &&
        Math.abs(w.durationMin - session.durationMin) <= w.durationMin * RULES.duplicate.durationTolerance
    );
    if (similar)
      return setError(
        'A similar session is already in your journal within ten minutes of this one. Review it before logging again.'
      );
    run(
      () => {
        const result = edit
          ? store.editWorkout(edit.id, session)
          : store.logWorkout(gym ? { ...session, id: gym.id } : session,hevyId);
        if (!result.ok) throw Error(result.errors.join(' '));
        if (gym && !store.getState().storageError) {
          storage.removeItem(draftKey);
        }
        const { reward } = result;
        store.consumeReward(reward.id);
        setPriorForm(
          !edit && reward.workout?.performedAt.slice(0, 10) === calendarDay
            ? history.form.current.rate
            : undefined
        );
        setReaction(reward.workout ?? undefined);
        setFlag(
          milestones.some((m) => m[0] === reward.after.totals.activeDays) &&
            reward.before.totals.activeDays < reward.after.totals.activeDays
        );
        setPr(!!reward.after.rewards.find((r) => r.workoutId === reward.workout?.id)?.personalBests.length);
        if (!edit) record(rt, 'logged');
      },
      () => {
        if (gym) setRaw(null);
        if (edit) {
          go('journal');
          setMessage('Correction saved.');
        } else {
          justLogged(true);
          go('reward');
          if (haptics && motion && typeof navigator.vibrate === 'function') {
            try {
              navigator.vibrate(22);
            } catch {
              /* Optional device feedback */
            }
          }
        }
      }
    );
  }
  const look = current?.appearance ?? sample;
  const achievement = now.totals.activeDays;
  const flags = [1, 5, 20].filter((days) => achievement >= days).length;
  const scores = useMemo(() => training(rows, now), [rows, now]);
  function toggleFavourite(id: Sport) {
    const next = favourites.includes(id) ? favourites.filter((x) => x !== id) : [id, ...favourites];
    storage.setItem(favKey, next.join('|'));
    pin(next);
  }
  function repeat(w: Workout) {
    if (w.exercises?.length) return start(w);
    select(w);
    go('quick');
  }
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

  const active = ['quick', 'gym', 'reward', 'log'].includes(screen)
    ? 'log'
    : screen === 'home'
      ? 'home'
      : 'mirror';
  const goalButton = !readOnly && <button className="aim-link" aria-label="Goals" disabled={busy||failed} onClick={()=>openGoals('overview')} data-done={doneGoal}>
    <Pennant done={doneGoal}/>Goals
    {(plan.weekly || plan.personal) && <i style={{width: Math.min(100,100*(plan.weekly ? marks.weeklyValue/plan.weekly.target : marks.value/plan.personal!.target))+'%'}}/>}
  </button>;
  const gear = (
    <button
      aria-label="Settings"
      className="gear-link"
      disabled={busy || failed}
      onClick={() => go('settings')}
    >
      <Insignia name="Gear" />
    </button>
  );
  const hoops = {
    best,
    saveBest: (value: number) => {
      if (!readOnly) {
        setBest(value);
        storage.setItem('repbound:athlete:hoops', String(value));
      }
    },
    onStart: () => record(rt, 'court_started'),
    owned: !!current?.locker?.owned.includes('court'),
    onRound: () => {
      if (!readOnly && !current?.locker?.owned.includes('court'))
        void run(
          () => store.style({ kind: 'round' }),
          () => {
            record(rt, 'claim_court');
            play('item_unlock');
          }
        );
    },
  };
  const detail = ['edit', 'backup', 'look'].includes(screen);
  return (
    <main className="rb" data-motion={motion ? 'on' : 'off'} data-screen={screen}>
      {hevy&&!readOnly&&!failed&&<Hevy now={rt.clock} rows={rows} busy={busy} resume={!!raw} error={error} close={()=>{importing(false);setError('')}} save={(s,id)=>log(s,undefined,id)} start={s=>start({...s,name:s.title||'Hevy workout',id:'preview',builtIn:false},undefined,s.notes)}/>}
      {arena&&current&&<Arena look={look} morph={appearanceMorph} motion={motion} points={scores[1].score+scores[2].score} close={()=>racing(false)}/>}
      {current&&!readOnly&&!failed&&!error&&panelMode==='home'&&<Decorate hero={current} morph={appearanceMorph} motion={motion} busy={busy}
          close={()=>showPanel(undefined)} save={room=>run(()=>store.style({kind:'decorate',room}),()=>{play('equip');go('home')})}/>}
      {current&&!readOnly&&!failed&&!error&&panelMode==='items'&&<Inventory hero={current} morph={appearanceMorph} motion={motion} busy={busy}
          edit={()=>go('look')} furnish={()=>showPanel('home')} medals={()=>{showPanel(undefined);showCabinet(true)}} close={()=>showPanel(undefined)}
          wear={wear=>run(()=>store.style({kind:'wear',wear}),()=>{play('equip');showPanel(undefined)})}/>}
      {goalPage && current && !readOnly && !failed && !error && (
        <GoalBook plan={plan} initial={goalPage} rows={rows} today={calendarDay} busy={busy}
          close={()=>openGoals(undefined)} look={look} morph={appearanceMorph} motion={motion}
          save={(next,done)=>void run(()=>store.setTrainingGoals(next),()=>{play('equip');done()})}/>
      )}
      {cabinet && current && (screen==='mirror'||screen==='home') && !failed && !error && (
        <Awards list={current.awards??[]} today={rt.clock().slice(0,10)} busy={busy}
          close={()=>showCabinet(false)}
          save={readOnly?undefined:(action,success)=>void run(()=>store.award(action),success)}
        />
      )}
      {fitting && current && !readOnly && !failed && !error && (
        <Shop
          baseline={!fixedBuild && rows.length ? startingBuild : undefined}
          fitting={fitting}
          furnish={fitting.draft?undefined:()=>{openShop(undefined);showPanel('home')}}
          hero={current}
          busy={busy}
          morph={appearanceMorph}
          motion={motion}
          save={(action, success) => void run(() => store.style(action), success)}
          diary={(e) => record(rt, e)}
          close={() => openShop(undefined)}
          challenge={
            <Camp
              {...hoops}
              challenge
              flags={flags}
              souvenirs={souvenirs}
              look={fitting.draft ?? look}
              morph={appearanceMorph}
              motion={motion}
              onFlag={() => {}}
              onRest={() => {}}
            />
          }
        />
      )}
      <div className="rb-shell">
        <header>
          {overview ? (
            <strong>
              REP<span>BOUND</span>
            </strong>
          ) : (
            <h1 ref={heading} tabIndex={-1}>
              {screen === 'reward'
                ? pr
                  ? 'Personal best!'
                  : 'Nice work, ' + current?.name + '!'
                : screen === 'look' && current
                  ? 'Change look'
                  : titles[screen]}
            </h1>
          )}
          {screen === 'mirror' ? (
            <div className="head-tools">
              {goalButton}

              {!readOnly && (
                <button className="change-look" onClick={() => go('look')}>
                  <Insignia name="Shirt" />
                  Change look
                </button>
              )}
              {gear}
            </div>
          ) : screen==='home' ? (
            <div className="head-tools">
              {goalButton}
             {!readOnly&&<button className="den-open" onClick={()=>showPanel('home')}>
              <svg width="21" height="21" viewBox="0 0 20 20" aria-hidden shapeRendering="crispEdges"><path fill="#ffad69" d="M1 10 10 1 19 10H16V18H4V10Z"/><path fill="#783b39" d="M7 18V11H13V18Z"/><path fill="#fff4c6" d="M14 2H16V7H14Z M9 6H11V9H9Z"/></svg>
              Decorate</button>}
             {gear}</div>
          ) : detail ? (
            <button
              disabled={busy || failed}
              onClick={() =>
                go(
                  screen === 'edit'
                    ? 'journal'
                    : screen === 'backup'
                      ? save
                        ? 'settings'
                        : 'intro'
                      : save
                        ? 'mirror'
                        : 'intro'
                )
              }
            >
              ← Back
            </button>
          ) : screen === 'settings' ? (
            <button onClick={home} disabled={busy || failed}>
              Done
            </button>
          ) : screen === 'journal' || screen === 'reel' ? (
            <button disabled={busy || failed} onClick={() => go('history')}>
              Close
            </button>
          ) : (
            <small>
              {screen === 'intro'
                ? 'SEASON ZERO'
                : screen === 'log' || screen === 'history'
                  ? gear
                  : 'REPBOUND'}
            </small>
          )}
        </header>
        <div ref={panel} className="rb-page">
          {failed && (
            <div
              ref={(el) => el?.scrollIntoView({ block: 'nearest' })}
              role="alert"
              className="rb-box rb-stack"
            >
              <h2>Save unconfirmed</h2>
              <p>
                Keep this tab open. Your latest changes are in memory. Free some device space and try again.
              </p>
              <button onClick={() => run(() => {}, retry.current)}>Retry saving</button>
              {save && (
                <button
                  onClick={() => {
                    const text = store.exportSave();
                    if (text)
                      download(new Blob([text], { type: 'application/json' }), 'repbound-recovery.json');
                  }}
                >
                  Download recovery file
                </button>
              )}
            </div>
          )}
          {busy && (
            <p className="write-progress" role="status">
              Saving on this device…
            </p>
          )}
          {error && (
            <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="rb-error" role="alert">
              {error}
            </p>
          )}
          {message && screen !== 'home' && (
            <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="status" className="rb-notice">
              {message}
            </p>
          )}
          <fieldset disabled={busy || failed} className="rb-stack">
            {screen === 'intro' && (
              <>
                <Introduction motion={motion} female={female} swap={swap} />
                <div className="rb-stack rb-intro">
                  <h1 ref={heading} tabIndex={-1}>
                    Grow through <em>sweat.</em>
                  </h1>
                  <p>
                    {save
                      ? 'Your saved look and workouts will carry over. Both versions share one training history.'
                      : 'Your real workouts shape your athlete. Try a different training focus above.'}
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
                <div className="rb-name">
                  <h1 tabIndex={-1} ref={heading}>
                    {current.name}
                  </h1>
                  {readOnly ? (
                    <small>{achievement} ACTIVE DAYS</small>
                  ) : (
                    <Visitors
                      label={
                        away
                          ? 'Welcome back'
                          : target ||
                            (plan.weekly
                              ? marks.weeklyValue + ' / ' + plan.weekly.target + (plan.weekly.unit==='days'?' DAYS':' MIN') + ' · LAST 7'
                              : achievement + ' ACTIVE ' + (achievement === 1 ? 'DAY' : 'DAYS'))
                      }
                      hero={current}
                      morph={appearanceMorph}
                      clock={store.clock}
                      choose={(action) =>
                        run(
                          () => store.visitLake(action),
                          () =>
                            play(
                              action === 'collect' || (typeof action === 'object' && action?.claim)
                                ? 'item_unlock'
                                : 'equip'
                            )
                        )
                      }
                    />
                  )}
                </div>
                {message && (
                  <div role="status" className="lake-status">
                    {message}
                  </div>
                )}
                <div className="lake-frame">
                  {invited&&<button className="ar-invite" onClick={()=>racing(true)}>Race invite</button>}
                  <Camp
                    key={JSON.stringify(current.locker?.retreat)}
                    sprint={()=>racing(true)}
                    greetingLine={recall||lines[voice][0]}
                    recall={latest&&recall?()=>{setReaction(latest);setFlag(false);setPr(false);setPriorForm(undefined);go('reward')}:undefined}
                    talk={talk} cool={cool} away={!!away}
                    room={current.locker?.retreat} awards={current.awards}
                    openAwards={()=>showCabinet(true)}
                    shuttle={{best:flight,saveBest:v=>{if(!readOnly){
                      saveFlight(v);try{storage.setItem(shuttleKey,String(v))}catch{setMessage('Shuttle best saved for this visit only.')}
                    }}}}
                    hurdles={{
                      best: runBest,
                      trace,
                      relay: !!current.locker?.relay,
                      unlock: () =>
                        void run(
                          () => store.style({ kind: 'relay' }),
                          () => play('item_unlock')
                        ),
                      equip: () =>
                        void run(
                          () =>
                            store.style({
                              kind: 'wear',
                              wear: { ...appearanceOf(look).wear, shoeStyle: 5, trainers: undefined },
                            }),
                          () => {
                            play('equip');
                            go('mirror');
                          }
                        ),
                      saveBest: (value, times) => {
                        if (!readOnly) {
                          setRunBest(value);
                          setTrace(times);
                          try {
                            storage.setItem('repbound:athlete:hurdles', String(value));
                            storage.setItem('repbound:athlete:ghost', JSON.stringify(times));
                          } catch {
                            setMessage('Running best kept for this visit only.');
                          }
                        }
                      },
                    }}
                    pickleball={{
                      best: dinkBest,
                      saveBest: (value) => {
                        if (!readOnly) {
                          setDinkBest(value);
                          storage.setItem('repbound:athlete:dinks', String(value));
                        }
                      },
                    }}
                    friend={current.lake?.active}
                    petLook={current.lake?.styles?.[current.lake?.active??0]}
                    coat={current.lake?.coat}
                    lights={current.lake?.lights}
                    {...hoops}
                    wearPrize={() =>
                      run(
                        () => store.style({ kind: 'wear', wear: fullKit(appearanceOf(look).wear, 'court') }),
                        () => {
                          record(rt, 'wear_court');
                          play('equip');
                          go('mirror');
                        }
                      )
                    }
                    flags={flags}
                    souvenirs={souvenirs}
                    last={latest ? sportOf(latest) : undefined}
                    motion={motion && !arena}
                    look={look}
                    morph={appearanceMorph}
                    onFlag={() => go(feature ? 'reel' : 'history')}
                    onRest={() => {
                      if (latest?.performedAt.slice(0, 10) !== rt.clock().slice(0, 10))
                        record(rt, 'rest_interaction');
                    }}
                  />
                </div>
                <button
                  className="rb-scoreline"
                  aria-label="Training statistics"
                  onClick={() => go('mirror', true)}
                >
                  {scores.map(({ name, score }) => (
                    <span key={name}>
                      {name}
                      <b className={score >= 10000 ? 'score-long' : score >= 1000 ? 'score-wide' : undefined}>
                        <Insignia name={name} />
                        {score}
                      </b>
                      <i style={{ width: (score / (score + 120)) * 100 + '%' }} />
                    </span>
                  ))}
                </button>
                {game.repaired.length > 0 && <p role="status">{game.repaired.join(' ')}</p>}
                {readOnly ? (
                  <p role="alert">Newer save opened read-only. Export your original from Settings.</p>
                ) : (
                  <>
                    {feature && (
                      <button className="reel-entry" aria-label="Open memories" onClick={() => go('reel')}>
                        <Insignia name="Reel" />
                        <span>{feature.titles[0]}</span>
                        <b>{motion ? 'Replay' : 'View'} ›</b>
                      </button>
                    )}
                    <div className="home-action">
                      {!raw&&<div className="ar-pins">
                      <Pins primary={lead||undefined} key={owner} plans={plans??[]} rows={rows} templates={save?.templates??[]} pins={prefs.links} save={links=>prefer({links})} start={start} quick={(sport,plan,row)=>{select(row);loadPlan(plan);pick(sport);go('quick')}}/>
                      {latest?.source.kind === 'manual' && prefs.links.length===0 && (
                        <button
                          className="repeat-line"
                          aria-label={'Repeat ' + sportOf(latest) + ' · ' + latest.durationMin + ' min'}
                          onClick={() => repeat(latest)}
                        >
                          <span>
                            {latest.targets?.length
                              ? latest.targets
                                  .slice(0, 2)
                                  .map((k) => labels[k])
                                  .join(' + ') + (latest.targets.length > 2 ? ' …' : '')
                              : sportOf(latest)}{' '}
                            · {latest.durationMin} min
                          </span>
                          <b>{latest.exercises?.length?'Start again':'Repeat'} ↻</b>
                        </button>
                      )}
                      </div>}
                      <div className="den-train" data-routine={!!lead}>
                      <button
                        className="rb-main"
                        onClick={() => {
                          if(lead)return start(lead)
                          select(undefined);
                          go(raw ? 'gym' : 'log');
                        }}
                      >
                        {raw ? 'Resume workout' : lead ? 'Start '+prefs.links[0].label : 'Log workout'}
                        <span aria-hidden="true">{raw||lead ? '▶︎' : '＋'}</span>
                      </button>
                      {lead?<button className="den-gym" onClick={()=>{select(undefined);go('log')}}>Already trained?</button>:!raw&&<button className="den-gym"  aria-label="Start a gym workout" onClick={()=>go('gym')}><Insignia name="Strength"/>Gym</button>}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
            {screen === 'look' && !readOnly && (
              <Customise
                initial={female ? partner : sample}
                fixed={fixedBuild}
                shop={
                  current
                    ? (draft, apply) => <ShopButton open={() => openShop({ draft, apply })} />
                    : undefined
                }
                hero={current}
                morph={appearanceMorph}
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
                    () => go(current ? 'mirror' : 'home')
                  );
                }}
              />
            )}
            {screen === 'log' && readOnly && <p role="alert">This newer save is read-only.</p>}
            {!readOnly && screen === 'log' && (
              <Activities openImport={()=>{setError('');importing(true)}}
                plans={plans ?? []}
                load={(p) => {
                  select(undefined);
                  pick('Strength');
                  loadPlan(p);
                  go('quick');
                }}
                favourites={favourites}
                star={toggleFavourite}
                resume={!!raw}
                gym={() => go('gym')}
                rows={rows}
                pick={(s) => {
                  select(undefined);
                  loadPlan(undefined);
                  pick(s);
                  go('quick');
                }}
                repeat={repeat}
              />
            )}
            {!readOnly && (screen === 'quick' || screen === 'edit') && (
              <Log
                milestone={plan.personal}
                sessions={rows}
                previous={rows.findLast((w) => w.category === 'strength' && !w.exercises?.length)}
                custom={plans}
                pin={(v) =>
                  run(
                    () => storage.setItem(bookKey, JSON.stringify(v)),
                    () => setPlans(v)
                  )
                }
                key={preset?.name}
                preset={screen === 'quick' && !selected && choice === 'Strength' ? preset : undefined}
                remembered={rows.findLast((w) => sportOf(w) === choice && !w.exercises?.length)?.durationMin}
                favourite={favourites.includes(selected ? sportOf(selected) : choice)}
                star={() => toggleFavourite(selected ? sportOf(selected) : choice)}
                initial={selected}
                editing={screen === 'edit'}
                choice={choice}
                look={look}
                morph={appearanceMorph}
                motion={motion}
                change={() => {
                  select(undefined);
                  go('log');
                }}
                submit={log}
                now={store.clock}
              />
            )}
            {!readOnly &&
              screen === 'gym' &&
              (raw && !draft ? (
                <>
                  <p>This draft could not be opened for this athlete.</p>
                  <button
                    onClick={() => {
                      if (confirm('Permanently discard this device draft?')) update();
                    }}
                  >
                    Discard draft
                  </button>
                </>
              ) : (
                <>
                {editingRoutine&&<EditRoutine {...editingRoutine} close={()=>manage(undefined)} save={t=>run(()=>store.reviseRoutine(editingRoutine.source,t,editingRoutine.copy),()=>manage(undefined))}/>}
                <Gym
                  manage={(source,copy)=>manage({source,copy})}
                  local={prefs} star={v=>prefer(v)}
                  pin={t=>{const id='gym:'+t.id
                   if(prefs.links.length===2&&!prefs.links.some(x=>x.id===id)&&!confirm('Replace your second shortcut?'))return
                   prefer({links:[{id,label:t.name.slice(0,24)},...prefs.links.filter(k=>k.id!==id)].slice(0,2)})
                   go('home')
                  }}
                  remove={(t) => {
                    if (confirm('Remove the routine ' + t.name + '? Your sessions will stay in History.'))
                      run(
                        () => store.removeRoutine(t),
                        () => setMessage('Routine removed.')
                      );
                  }}
                  draft={draft}
                  routines={save?.templates ?? []}
                  now={store.clock}
                  start={start}
                  update={update}
                  save={log}
                  rows={rows}
                  look={look}
                  morph={appearanceMorph}
                  motion={motion}
                /></>
              ))}
            {screen === 'reward' && reaction && (
              <Reward
                fixed={fixedBuild}
                lake={current?.lake}
                count={rows.length}
                previous={
                  rows.filter(
                    (w) =>
                      w.id !== reaction.id &&
                      sportOf(w) === sportOf(reaction) &&
                      Date.parse(w.performedAt) <= Date.parse(reaction.performedAt)
                  ).length
                }
                memory={reel.find((m) => m.workout.id === reaction.id)?.titles[0]}
                look={look}
                morph={appearanceMorph}
                motion={motion}
                session={reaction}
                regions={history.regions.get(reaction.id)}
                rates={history.form.current.rate}
                prior={priorForm}
                routine={(done) =>
                  run(() => store.saveRoutine(reaction.id, reaction.title || 'Gym workout'), done)
                }
                credit={now.rewards.find((r) => r.workoutId === reaction.id)}
                flag={flag}
                days={achievement}
                goalUpdate={goalUpdate}
                extra={extraRep(rows,reaction)}
                line={lines[voice][1+rows.length%2]}
                talk={talk} signature={pose}
                home={()=>{home();relax(true)}}
                progress={(region) => go('mirror', false, region)}
              />
            )}
            {screen === 'history' && (
              <>
                <div className="rb-choice rb-tabs">
                  <button onClick={() => go('mirror')}>Athlete</button>
                  <button onClick={() => go('mirror', true)}>Progress</button>
                  <button aria-pressed="true" onClick={() => go('history')}>
                    History
                  </button>
                </div>
                {stats}
                <Journey
                  reel={reel}
                  replay={(i) => {
                    setMemory(i);
                    go('reel');
                  }}
                  look={look}
                  weekly={plan.weekly}
                  weeklyValue={marks.weeklyValue}
                  setWeekly={readOnly ? undefined : () => openGoals('weekly')}
                  history={history}
                  today={rt.clock()}
                  open={() => go('journal')}
                />
              </>
            )}
            {screen === 'journal' && (
              <>
                {stats}
                {!rows.length && <p>Your training journal is empty.</p>}
                {[...rows].reverse().map((w) => (
                  <div className="rb-box rb-stack" key={w.id}>
                    <small>
                      {dayLabel(w.performedAt)} · {w.source.kind === 'manual' ? 'SELF-REPORTED' : fromHevy(w)?'HEVY · SELF-REPORTED':'IMPORTED'}
                    </small>
                    <h3>
                      {w.title || sportOf(w)} · {w.durationMin} min
                      {w.distanceKm != null ? ' · ' + w.distanceKm + ' km' : ''}
                    </h3>
                    <p>
                      {earned(
                        w,
                        now.rewards.find((r) => r.workoutId === w.id)
                      )}
                    </p>
                    {!!w.exercises?.length && (w.source.kind === 'manual'||fromHevy(w)) && !readOnly && (
                      <button
                        onClick={() =>
                          run(
                            () => store.saveRoutine(w.id, w.title || 'Gym workout'),
                            () => setMessage('Routine saved in Gym mode.')
                          )
                        }
                      >
                        Save as routine
                      </button>
                    )}
                    {w.notes && <p>{w.notes}</p>}
                    {w.exercises?.map((x, i) => (
                      <p key={i}>
                        {nameOf(x.exerciseId)} · {x.sets} × {x.seconds?x.seconds+' sec':x.metres?x.metres+' m':x.reps}
                        {x.assistanceKg!==undefined?' · '+x.assistanceKg+' kg assist':''}
                        {x.note&&<small>{x.note}</small>}
                        {x.loadKg != null ? ' · ' + x.loadKg + ' kg' : ''}
                      </p>
                    ))}
                    {!readOnly && (w.source.kind === 'manual'||fromHevy(w)) && (
                      <div className="rb-choice">
                        <button
                          onClick={() => {
                            if (w.exercises?.length) return start(w, w);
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
                                  dayLabel(w.performedAt) +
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
            {screen === 'reel' && feature && (
              <Memories
                initial={memory}
                history={history}
                reel={reel}
                look={look}
                motion={motion}
                fixed={fixedBuild}
                inspect={() => go('mirror')}
              />
            )}
            {screen === 'mirror' && current && (
              <Mirror
                setGoal={readOnly ? undefined : openGoals}
                tools={!readOnly&&<div className="den-actions">
                  <ShopButton open={()=>openShop({})}/>
                  <button onClick={()=>showPanel('items')}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden shapeRendering="crispEdges"><path fill="#8fe4cf" d="M6 5V2H14V5H17V8H19V18H1V8H3V5Z"/><path fill="#26636b" d="M8 4H12V6H8Z M4 11H16V17H4Z"/><path fill="#ffde95" d="M5 12H15V13H5Z"/></svg> Inventory</button></div>}
                awards={()=>showCabinet(true)}
                story={() => go('history')}
                statsFirst={statsFirst}
                initial={initialRegion}
                rt={rt}
                history={history}
                hero={current}
              />
            )}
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
                {!readOnly && (
                  <>
                    <Goals
                      id={goal}
                      choose={(i) =>
                        run(
                          () => storage.setItem(goalKey, String(i)),
                          () => goalSet(i)
                        )
                      }
                    />
                  </>
                )}
                {!readOnly && (
                  <>
                    <div className="rb-choice">
                      <button
                        aria-label="Music"
                        aria-pressed={music > 0}
                        onClick={() => {
                          const n = music ? 0 : 0.16;
                          run(
                            () => storage.setItem(musicKey, String(n)),
                            () => volume(n)
                          );
                        }}
                      >
                        Music · {music ? 'On' : 'Off'}
                      </button>
                      <input
                        aria-label="Music volume"
                        type="range"
                        min="0"
                        max="1"
                        step=".01"
                        value={music}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          volume(n);
                          storage.setItem(musicKey, String(n));
                          void storage.flush().then(() => {
                            if (storage.lastError) setError('Music preference could not be saved.');
                          });
                        }}
                      />
                    </div>
                    <details className="reel-settings">
                      <summary>Soundtrack · {theme}</summary>
                      <div className="rb-stack">
                        {themes.map((t) => (
                          <button
                            key={t}
                            aria-pressed={t === theme}
                            onClick={() =>
                              run(
                                () => storage.setItem(tuneKey, t),
                                () => chooseTheme(t)
                              )
                            }
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </details>
                    <details className="reel-settings">
                      <summary>Sound effects</summary>
                      <div className="rb-stack">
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
                          Effects · {sound}
                        </label>
                        {typeof navigator.vibrate === 'function' && (
                          <label className="rb-check">
                            <input
                              type="checkbox"
                              checked={haptics}
                              onChange={(e) => {
                                const yes = e.target.checked;
                                run(
                                  () =>
                                    yes ? storage.setItem(hapticKey, 'yes') : storage.removeItem(hapticKey),
                                  () => {}
                                );
                              }}
                            />
                            Try a vibration on save with motion on
                          </label>
                        )}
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
                      </div>
                    </details>
                    <details className="reel-settings">
                      <summary>Appearance &amp; accessibility</summary>
                      <div className="rb-stack">
                    <div className="rb-stack">
                      <h3>Training buddy</h3>
                      <button aria-pressed={talk} onClick={()=>run(()=>storage.setItem('repbound:athlete:talk',talk?'off':'on'),()=>chat(!talk))}>Dialogue · {talk?'On':'Off'}</button>
                      {talk&&<div className="rb-choice">{Object.keys(lines).map(k=><button key={k} aria-pressed={voice===k} onClick={()=>run(()=>storage.setItem('repbound:athlete:voice',k),()=>tone(voiceOf(k)))}>{k}</button>)}</div>}
                      <h3>After a workout</h3>
                      <div className="rb-choice">{(['proud','wave','smile'] as const).map((key,i)=><button key={key} aria-pressed={pose===key} onClick={()=>run(()=>storage.setItem('repbound:athlete:pose',key),()=>celebrate(key))}>{['Flex','Wave','Smile'][i]}</button>)}</div>
                    </div>
                        <label className="rb-check">
                          <input
                            type="checkbox"
                            checked={fixedBuild}
                            onChange={() =>
                              run(
                                () => storage.setItem('repbound:athlete:fixed', fixedBuild ? 'no' : 'yes'),
                                () => freeze(!fixedBuild)
                              )
                            }
                          />
                          Hide build changes outside Me. Form still updates.
                        </label>
                        <div role="group" aria-label="Reduced motion">
                          <p>Reduced motion</p>
                          <div className="rb-choice">
                            {(['system', 'on', 'off'] as const).map((value) => (
                              <button
                                key={value}
                                aria-pressed={settings.reducedMotion === value}
                                onClick={() =>
                                  run(
                                    () => store.updateSettings({ reducedMotion: value }),
                                    () => {}
                                  )
                                }
                              >
                                {value === 'system' ? 'Device' : value === 'on' ? 'On' : 'Off'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </details>
                  </>
                )}
                <button className="backup-link" onClick={() => go('backup')}>
                  Backup & restore
                </button>
                <p>Local save only. Keep a separate backup.</p>
                <details className="reel-settings" open={diary}>
                  <summary>Privacy &amp; pilot diary</summary>
                  <div className="rb-stack">
                    <p>
                      Keep dates and actions including outfit previews, claims, equips and hoops here. Nothing
                      is sent. Turning this off erases the diary.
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
                </details>
                <details>
                  <summary>Advanced</summary>
                  {/* A full navigation releases the exclusive writer lock before Classic reopens IndexedDB. */}
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a className="rb-classic" href="/">
                    Open Classic
                  </a>
                </details>
                {!readOnly && (
                  <details>
                    <summary>Remove my data</summary>
                    <div className="rb-stack">
                      <p>
                        This deletes your athlete, shared training history, local backup and diary. Download
                        an external backup first.
                      </p>
                      <button
                        className="rb-warn"
                        onClick={() => {
                          if (
                            window.prompt(
                              'Type DELETE to erase this player and local backups from both modes.'
                            ) !== 'DELETE'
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
        {current && screen !== 'intro' && screen !== 'look' && (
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
