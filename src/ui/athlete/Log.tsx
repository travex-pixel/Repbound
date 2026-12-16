import { Split, labels } from './Regions';
import { Library, type Plan } from './Splits';
import type { Target } from '../../core/types';
import { useState } from 'react';
import type { Workout, BodyRegion, HeroAppearance, Morphology } from '../../core/types';

import { isoWithOffset } from '../../state/clock';
import { Stage } from './Stage';
import { moves } from './director';
import { regions, sports, sportOf, type Sport } from './model';

export type Session = Omit<Workout, 'id' | 'source' | 'loggedAt'>;
export function Log({
  milestone,
  sessions,
  preset,
  previous,
  custom,
  pin,
  remembered,
  favourite,
  star,
  initial,
  choice,
  look,
  morph,
  motion,
  change,
  editing,
  now,
  submit,
}: {
  milestone?: import('../../core/workouts/goals').Milestone;
  sessions: Workout[];
  preset?: Plan;
  previous?: Workout;
  custom: Plan[] | null;
  pin: (keys: Plan[]) => void;
  remembered?: number;
  favourite: boolean;
  star: () => void;
  initial?: Workout;
  choice: Sport;
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  change: () => void;
  editing: boolean;
  now: () => string;
  submit(session: Session): void;
}) {
  const sport = initial ? sportOf(initial) : choice;
  const [note,writeNote]=useState(editing?initial?.notes??'':'')
  const [effort, setEffort] = useState(initial?.rpe);
  const [detail, expand] = useState(false);
  const [intervals, interval] = useState(initial?.notes?.match(/^Sprint intervals: (\d+)$/)?.[1] ?? '');
  const [manual, override] = useState(false);
  const [duration, setDuration] = useState(
    preset
      ? String(preset.minutes)
      : initial
        ? String(initial.durationMin)
        : remembered
          ? String(remembered)
          : ''
  );
  const [region, setRegion] = useState<BodyRegion>(
    preset
      ? 'full'
      : (initial?.region ?? (sport === 'Strength' && !initial ? previous?.region : undefined) ?? 'full')
  );
  const [targets, select] = useState<Target[]>(preset?.keys ?? (initial ?? previous)?.targets ?? []);
  const [book, open] = useState(false);
  const strength = sport === 'Strength';

  const [distance, setDistance] = useState(initial?.distanceKm?.toString() ?? '');
  const [date, setDate] = useState(editing ? initial!.performedAt.slice(0, 10) : now().slice(0, 10));
  const [error, setError] = useState('');
  const category = sports[sport];
  const lifting = category === 'strength' || category === 'bodyweight';
  const goalKm = milestone?.id === sport && milestone.unit==='km' ? milestone.target : undefined;
  const measured = ['cycle', 'swim', 'walk', 'run'].includes(category);
  return (
    <form
      className="rb-stack rb-quick"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!Number.isFinite(+duration) || +duration < 1 || +duration > 600)
          return setError('Enter 1–600 minutes.');
        if (distance && (!Number.isFinite(+distance) || +distance <= 0 || +distance > 300))
          return setError('Check the distance in km.');
        if (intervals && (!Number.isInteger(+intervals) || +intervals < 1 || +intervals > 999))
          return setError('Enter 1–999 intervals.');
        const clock = now();
        if (!date || date > clock.slice(0, 10)) return setError('Choose today or an earlier day.');
        const performedAt =
          editing && date === initial!.performedAt.slice(0, 10)
            ? initial!.performedAt
            : date === clock.slice(0, 10)
              ? clock
              : isoWithOffset(new Date(date + 'T12:00:00'));
        if (!date || date > clock.slice(0, 10)) return setError('Choose today or an earlier day.');
        if (
          Number(duration) >= 180 &&
          !window.confirm(
            'Confirm ' +
              duration +
              ' minutes (' +
              Math.floor(+duration / 60) +
              ' hr ' +
              (+duration % 60) +
              ' min) of ' +
              sport +
              '?'
          )
        )
          return;
        const unchanged = initial && sport === sportOf(initial);
        submit({
          category,
          title: unchanged ? initial.title : sport,
          performedAt,
          durationMin: Number(duration),
          distanceKm: measured && distance ? Number(distance) : undefined,
          rpe: effort,
          notes:
            sport === 'Sprints' && intervals
              ? 'Sprint intervals: ' + intervals
              : sport==='Sprints'&&/^Sprint intervals: \d+$/.test(note)?undefined:note.trim()||undefined,
          targets: strength && targets.length ? targets : undefined,
          region:
            strength && targets.length
              ? targets.every((g) => ['thighs', 'quads', 'hamstrings', 'glutes', 'calves'].includes(g))
                ? 'lower'
                : targets.every(
                      (g) => !['thighs', 'quads', 'hamstrings', 'glutes', 'calves', 'core'].includes(g)
                    )
                  ? 'upper'
                  : targets.join() === 'core'
                    ? 'core'
                    : 'full'
              : lifting
                ? region
                : unchanged
                  ? initial.region
                  : undefined,
        });
      }}
    >
      <div className="rb-choice">
        <h2>{sport}</h2>
        <button
          style={{ flex: '0 0 44px' }}
          type="button"
          aria-label="Favourite"
          aria-pressed={favourite}
          onClick={star}
        >
          {favourite ? '★' : '☆'}
        </button>
        {!editing && (
          <button type="button" onClick={change}>
            Change activity
          </button>
        )}
      </div>
      {!detail && strength && (
        <>
          <Split
            look={look}
            morph={morph}
            focus={targets}
            set={(v) => {
              // Exact split recall is a suggestion. Never replace an explicit edit.
              if (!manual && !initial && !preset && !editing) {
                const match = sessions.findLast(
                  (w) =>
                    w.category === 'strength' &&
                    !w.exercises?.length &&
                    w.targets?.length === v.length &&
                    v.every((k) => w.targets!.includes(k))
                );
                setDuration(String(match?.durationMin ?? remembered ?? ''));
              }
              select(v);
              setRegion('full');
            }}
            open={() => open(true)}
          />
          {book && (
            <Library
              plans={custom}
              keys={targets}
              minutes={Number(duration)}
              close={() => open(false)}
              write={pin}
              use={(p) => {
                select(p.keys);
                setRegion('full');
                override(true);
                setDuration(String(p.minutes));
                open(false);
              }}
            />
          )}
          <small className="rb-focus">
            {targets.length
              ? targets.length > 3
                ? targets.length + ' regions selected'
                : targets.map((g) => labels[g]).join(' · ')
              : regions[region]}
          </small>
        </>
      )}
      {!detail && !strength && (
        <Stage kind="preview" look={look} morph={morph} move={moves[sport]} motion={motion} />
      )}
      <div className="rb-stack">
        <div className="rb-duration">
          <label>
            Minutes
            <input
              inputMode="numeric"
              type="number"
              placeholder="Custom"
              min="1"
              max="600"
              step="any"
              value={duration}
              onChange={(e) => {
                setError('');
                override(true);
                setDuration(e.target.value);
              }}
            />
          </label>
          <div className="rb-choice">
            {[15, 30, 45, 60].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={duration === String(n)}
                onClick={() => {
                  setError('');
                  override(true);
                  setDuration(String(n));
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div hidden={detail || strength} className="rb-stack">
          <div className="rb-caption">Effort · {effort ? effort + '/10' : 'optional'}</div>
          <div className="rb-choice">
            {[
              ['Easy', 3],
              ['Steady', 5],
              ['Hard', 7],
              ['Intense', 9],
            ].map(([name, value]) => (
              <button
                type="button"
                key={name}
                aria-pressed={effort === value}
                onClick={() => setEffort(value === effort ? undefined : Number(value))}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        {goalKm && !detail ? (
          <div className="aim-distance">
            <label>
              <span>Goal {goalKm} km</span>
              <input aria-label="Distance (km)" placeholder="Distance (km)" type="number" min="0.001" max="300"
                step="any" inputMode="decimal" value={distance} onChange={e=>setDistance(e.target.value)}/>
            </label>
            <button type="button" onClick={()=>expand(true)}>Details &amp; date</button>
          </div>
        ) : (
        <button type="button" aria-expanded={detail} onClick={() => expand(!detail)}>
          {detail
            ? 'Back to quick log'
            : lifting
              ? 'Focus & date'
              : measured
                ? 'Distance, details & date'
                : 'Details & date'}
        </button>
        )}
        <div hidden={!detail} className="rb-stack rb-box rb-details">
  {(sport!=='Sprints'||(initial?.notes&&!/^Sprint intervals: \d+$/.test(initial.notes)))&&<label>Session notes<input value={note} maxLength={2000} onChange={e=>writeNote(e.target.value)} placeholder="Optional · private"/></label>}
          {sport === 'Sprints' && (!initial?.notes || /^Sprint intervals: \d+$/.test(initial.notes)) && (
            <label>
              Intervals
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999}
                value={intervals}
                onChange={(e) => interval(e.target.value)}
              />
            </label>
          )}
          {lifting && (
            <div className="rb-choice">
              {Object.entries(regions).map(([key, value]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={!targets.length && key === region}
                  onClick={() => {
                    select([]);
                    setRegion(key as BodyRegion);
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          )}
          {measured && (detail || !goalKm) && (
            <label>
              Distance (km)
              <input
                type="number"
                step="any"
                min="0.001"
                max="300"
                inputMode="decimal"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                placeholder="Optional"
              />
            </label>
          )}
          <div className="rb-stack">
            <label>
              Effort · {effort ?? 'optional'}
              <input
                type="range"
                min="0"
                max="10"
                step={1}
                value={effort ?? 0}
                onChange={(e) => setEffort(Number(e.target.value) || undefined)}
              />
            </label>
            <label>
              {date !== now().slice(0, 10) && date !== initial?.performedAt.slice(0, 10)
                ? 'Date · noon'
                : 'Training date'}
              <input
                type="date"
                value={date}
                max={now().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      <button className="rb-main" data-sfx="none" aria-label={editing ? 'Save correction' : 'Save workout'}>
        {editing
          ? 'Save correction'
          : Number(duration) > 0
            ? 'Save · ' + Number(duration) + ' min'
            : 'Save workout'}
      </button>
    </form>
  );
}
