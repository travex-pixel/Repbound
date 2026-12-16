import { useEffect, useMemo, useRef, useState } from 'react';
import type { HeroAppearance, Morphology, Workout } from '../../core/types';
import { EXERCISES } from '../../core/workouts/catalog';
import { limits, type TrainingGoals, type Measure } from '../../core/workouts/goals';
import { records } from './recordSeries';
import { bestFor, goalChoices, goalName, goalProgress, sameMeasure } from './goalProgress';
import { Picture } from './Picture';
import { dayLabel } from './memories';
import { landscape } from '../../render/athlete/landscape';
import './goals.css';

export type GoalPage = 'overview' | 'weekly' | Measure;
export function Pennant({ done = false }: { done?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden shapeRendering="crispEdges">
      <path fill="#9cb2c8" d="M5 2h2v17h4v2H1v-2h4z" />
      <path fill={done ? '#ffb057' : '#6ee3cb'} d="M7 3h6v1h3v1h5v8h-6v-1h-3v-1H7z" />
      <path fill="#fff3c6" d="M7 3h6v1H7zM4 1h4v2H4z" />
      <path fill="#12304a" d="M8 5h2v2H8zM10 7h2v2h-2zM12 5h2v2h-2zM14 7h2v2h-2zM16 9h2v2h-2z" />
    </svg>
  );
}
function Vista() {
  const bg = useRef<HTMLCanvasElement>(null);
  useEffect(() => landscape(bg.current!.getContext('2d')!, 0), []);
  return <canvas width={240} height={170} ref={bg} aria-hidden />;
}
function Track({ amount, target, unit }: { amount: number; target: number; unit: string }) {
  return (
    <div className="aim-track" data-met={amount >= target}>
      <span>
        {amount} / {target} {unit === 'days' && target === 1 ? 'day' : unit}
      </span>
      <progress max={target} value={Math.min(amount, target)} aria-label={'Progress in ' + unit} />
    </div>
  );
}
const plural = (value: number, unit: string) =>
  value === 1 && ['days', 'reps'].includes(unit) ? unit.slice(0, -1) : unit;
const increments = { reps: 1, kg: 2.5, km: 0.5, m: 50, s: 5, min: 5 };
const labelFor = (m: Measure) =>
  goalName(m) + ' · ' + (m.unit === 'kg' ? 'Top weight' : m.unit === 'km' ? 'Distance' : m.unit);
const suggest = (m: Measure, best: number) => {
  const step = increments[m.unit];
  return Math.min(
    limits[m.unit],
    best
      ? +(best + step).toFixed(3)
      : { reps: 10, kg: 20, km: m.id === 'Swim' ? 1 : 5, s: 30, m: 100 }[m.unit]
  );
};
export function GoalBook({
  plan,
  initial,
  rows,
  today,
  look,
  morph,
  motion,
  close,
  busy,
  save,
}: {
  plan: TrainingGoals;
  initial: GoalPage;
  rows: Workout[];
  today: string;
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  close: () => void;
  busy: boolean;
  save: (next: TrainingGoals, done: () => void) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, show] = useState(initial);
  const [removing, remove] = useState(false);
  const [saved, notice] = useState('');
  const [weeklyUnit, unitSet] = useState(plan.weekly?.unit ?? 'days');
  const [entry, edit] = useState<string>();
  const series = useMemo(() => records(rows), [rows]);
  const { weekly, personal } = plan;
  const { days, weeklyValue, value, first } = useMemo(
    () => goalProgress(plan, rows, today),
    [plan, rows, today]
  );
  const choices = useMemo(() => {
    const options = goalChoices(series);
    for (const e of EXERCISES) {
      const option: Measure = { id: e.id, unit: e.bodyweight ? 'reps' : 'kg' };
      if (!options.some((x) => sameMeasure(x, option))) options.push(option);
    }
    for (const m of [personal, typeof initial === 'object' ? initial : null]) {
      if (m && !options.some((x) => sameMeasure(x, m))) options.unshift(m);
    }
    return options;
  }, [series, initial, personal]);
  const selected = typeof page === 'object' ? page : (personal ?? choices[0]);
  const best = bestFor(series, selected).reduce((v, s) => Math.max(v, s.value), 0);
  const weeklyEdit = page === 'weekly';
  const unit = weeklyEdit ? weeklyUnit : selected.unit;
  const existing = weeklyEdit
    ? weekly?.unit === unit
      ? weekly.target
      : undefined
    : personal && sameMeasure(selected, personal)
      ? personal.target
      : undefined;
  const next =
    entry ?? String(existing ?? (weeklyEdit ? (unit === 'days' ? 3 : 90) : suggest(selected, best)));
  const amount = Number(next.replace(',', '.'));
  const decimals = unit === 'kg' || unit === 'km';
  const valid =
    (decimals ? /^\d+(?:[.,]\d{1,3})?$/ : /^\d+$/).test(next) && amount > 0 && amount <= limits[unit];
  const weeklyDone = !!weekly && weeklyValue >= weekly.target;
  const reached = !!first || weeklyDone;
  const pending = personal && !first ? +(personal.target - value).toFixed(3) : 0;
  const hint = first
    ? 'First reached ' + dayLabel(first.day)
    : personal && value
      ? pending + ' ' + plural(pending, personal.unit) + ' between your best and your goal.'
      : weeklyDone
        ? 'Take the next day at your own pace.'
        : personal || weekly
          ? 'Your saved workouts update these goals.'
          : 'Choose one goal or try both.';
  const steps = unit === 'days' ? 1 : increments[unit];
  function adjust(by: number) {
    const minimum = decimals ? 0.001 : 1;
    const next = +((valid ? amount : 0) + by * steps).toFixed(3);
    edit(String(Math.min(limits[unit], Math.max(minimum, next))));
  }
  const leave = () => {
    if (!busy) close();
  };
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    dialog.current?.scrollTo(0, 0);
    dialog.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [page, removing]);
  function open(next: GoalPage) {
    edit(undefined);
    remove(false);
    notice('');
    show(next);
    if (next === 'weekly') unitSet(weekly?.unit ?? 'days');
  }
  function commit(drop = false) {
    if (!valid && !drop) return;
    const data = { ...plan };
    if (weeklyEdit) {
      if (drop) delete data.weekly;
      else data.weekly = { unit: weeklyUnit, target: amount };
    } else {
      if (drop) delete data.personal;
      else data.personal = { ...selected, target: amount };
    }
    save(data, () => {
      open('overview');
      notice(drop ? 'Goal removed' : 'Goal saved');
    });
  }
  const title = removing
    ? 'Remove goal?'
    : page === 'overview'
      ? 'My goals'
      : weeklyEdit
        ? 'Weekly goal'
        : 'Personal goal';
  const progress = weeklyEdit
    ? goalProgress({ weekly: { unit: weeklyUnit, target: 1 } }, rows, today).weeklyValue
    : best;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="aim-title"
      className="aim-book"
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <div className="aim-head">
        <h2 id="aim-title" tabIndex={-1}>
          {title}
        </h2>
        <button
          disabled={busy}
          onClick={page === 'overview' ? leave : () => (removing ? remove(false) : open('overview'))}
        >
          {page === 'overview' ? 'Done' : 'Cancel'}
        </button>
      </div>
      <fieldset disabled={busy}>
        {removing ? (
          <>
            <p>
              Remove this {weeklyEdit ? 'weekly' : 'personal'} goal? All your workouts and records stay saved.
            </p>
            <button onClick={() => commit(true)}>Remove goal</button>
          </>
        ) : page === 'overview' ? (
          <>
            <div className="aim-scene">
              <Vista />
              <Picture
                studio
                motion={motion}
                look={look}
                morph={morph}
                action={reached ? 'proud' : 'wave'}
                label="Your athlete"
              />
              <section>
                <small role="status">
                  <Pennant done={reached} />
                  {saved || 'REPBOUND'}
                </small>
                <h3>
                  {first && weeklyDone
                    ? 'Both goals reached!'
                    : first
                      ? 'Goal reached!'
                      : weeklyDone
                        ? 'Weekly goal met!'
                        : weekly || personal
                          ? 'On your way'
                          : 'Pick your pace'}
                </h3>
                <p>{hint}</p>
              </section>
            </div>
            <button
              className="aim-row"
              aria-label={weekly ? 'Edit weekly goal' : 'Set weekly goal'}
              onClick={() => open('weekly')}
            >
              <span>
                <b>Weekly goal</b>
                <strong>{weekly ? 'Edit' : 'Set goal'} ›</strong>
              </span>
              {weekly ? (
                <Track amount={weeklyValue} target={weekly.target} unit={weekly.unit} />
              ) : (
                <span>Active days or minutes in the last 7 days</span>
              )}
              <span className="aim-week" aria-label="Last seven days ending today">
                {days.map((d, i) => (
                  <i key={i} data-active={d.active} aria-label={d.label + (d.active ? ' active' : '')}>
                    {d.label}
                  </i>
                ))}
              </span>
            </button>
            <button
              className="aim-row"
              aria-label={personal ? 'Edit personal goal' : 'Set personal goal'}
              onClick={() => open(personal ?? choices[0])}
            >
              <span>
                <b>Personal goal</b>
                <strong>{personal ? 'Edit' : 'Set goal'} ›</strong>
              </span>
              {personal ? (
                <>
                  <span>
                    {goalName(personal)} · {first ? 'Reached' : 'Best session'}
                  </span>
                  <Track amount={value} target={personal.target} unit={personal.unit} />
                </>
              ) : (
                <span>Choose a lift, rep total or distance.</span>
              )}
            </button>
            <p className="aim-caption">Private by default. Change your goals anytime.</p>
          </>
        ) : (
          <>
            {weeklyEdit ? (
              <div className="aim-modes">
                {(['days', 'min'] as const).map((u) => (
                  <button
                    key={u}
                    aria-pressed={weeklyUnit === u}
                    onClick={() => {
                      edit(undefined);
                      unitSet(u);
                    }}
                  >
                    {u === 'min' ? 'Minutes' : 'Active days'}
                  </button>
                ))}
              </div>
            ) : (
              <label>
                What are you working towards?
                <select
                  aria-label="Goal activity"
                  value={choices.findIndex((c) => sameMeasure(c, selected))}
                  onChange={(e) => open(choices[Number(e.target.value)])}
                >
                  {choices.map((c, i) => (
                    <option value={i} key={i}>
                      {labelFor(c)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="aim-preview">
              <div>
                <small>{weeklyEdit ? 'Last 7 days' : 'Best session'}</small>
                <b>
                  {progress} {plural(progress, unit)}
                </b>
              </div>
              <Pennant />
              <div>
                <small>Your target</small>
                <b>
                  {valid ? amount : '—'} {plural(amount, unit)}
                </b>
              </div>
            </div>
            {unit === 'days' ? (
              <div className="aim-dates">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button key={n} aria-pressed={amount === n} onClick={() => edit(String(n))}>
                    {n}
                  </button>
                ))}
              </div>
            ) : (
              <div className="aim-adjust">
                <button aria-label="Decrease target" onClick={() => adjust(-1)}>
                  −
                </button>
                <input
                  type="text"
                  aria-label="Goal target"
                  inputMode={decimals ? 'decimal' : 'numeric'}
                  value={next}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  onChange={(e) => edit(e.target.value)}
                />
                <button aria-label="Increase target" onClick={() => adjust(1)}>
                  +
                </button>
              </div>
            )}
            <p>
              {weeklyEdit
                ? (unit === 'days'
                    ? 'Each day counts once, even with multiple workouts.'
                    : 'Minutes from all saved activities count.') + ' The last 7 days always include today.'
                : unit === 'kg'
                  ? 'Your heaviest recorded set counts. Pick a weight that suits you.'
                  : unit === 'km'
                    ? 'Distance in one saved ' +
                      selected.id.toLowerCase() +
                      ' session. Include distance when you log it.'
                    : 'Total ' +
                      (unit === 's' ? 'seconds' : unit === 'm' ? 'metres' : 'reps') +
                      (selected.atKg ? ' at exactly ' + selected.atKg + ' kg' : '') +
                      ' across all matching sets in one workout.'}
            </p>
            {!valid ? (
              <p role="alert">
                Enter {decimals ? 'a positive number with up to 3 decimal places' : 'a whole number'} from{' '}
                {decimals ? '0.001' : '1'} to {limits[unit]} {unit}.
              </p>
            ) : progress >= amount ? (
              <p className="aim-met">You’ve already reached this target.</p>
            ) : null}
            <button className="rb-main" disabled={!valid} onClick={() => commit()}>
              {!weeklyEdit && personal && !sameMeasure(selected, personal)
                ? 'Replace personal goal'
                : 'Save goal'}
            </button>
            {(weeklyEdit ? weekly : personal && sameMeasure(selected, personal)) && (
              <button className="aim-remove" onClick={() => remove(true)}>
                Remove goal
              </button>
            )}
          </>
        )}
      </fieldset>
    </dialog>
  );
}
