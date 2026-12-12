import { useState } from 'react';
import type { Workout, BodyRegion, HeroAppearance, Morphology } from '../../core/types';
import { EXERCISES } from '../../core/workouts/catalog';
import { isoWithOffset } from '../../state/clock';
import { Stage } from './Stage';
import { moves } from './director';
import { regions, sports, sportOf, type Sport } from './model';

export type Session = Omit<Workout, 'id' | 'source' | 'loggedAt'>;
export function Log({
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
  const [effort, setEffort] = useState(initial?.rpe);
  const [detail, expand] = useState(false);
  const [intervals, interval] = useState(initial?.notes?.match(/^Sprint intervals: (\d+)$/)?.[1] ?? '');
  const [duration, setDuration] = useState(initial ? String(initial.durationMin) : '');
  const [region, setRegion] = useState<BodyRegion>(initial?.region ?? 'full');
  const [distance, setDistance] = useState(initial?.distanceKm?.toString() ?? '');
  const [exercise, setExercise] = useState(initial?.exercises?.[0]?.exerciseId ?? '');
  const [date, setDate] = useState(editing ? initial!.performedAt.slice(0, 10) : now().slice(0, 10));
  const [error, setError] = useState('');
  const category = sports[sport];
  const lifting = category === 'strength' || category === 'bodyweight';
  const measured = ['cycle', 'swim', 'walk', 'run'].includes(category);
  const complex = (initial?.exercises?.length ?? 0) > 1;
  const set = initial?.exercises?.[0]?.exerciseId === exercise ? initial.exercises[0] : undefined;
  return (
    <form
      className="rb-stack rb-quick"
      onInvalid={(e) => {
        if ((e.target as HTMLElement).closest('[hidden]')) expand(true);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const clock = now();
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
        const load = data.get('load');
        const exercises = complex
          ? initial?.exercises
          : lifting && exercise
            ? [
                {
                  exerciseId: exercise,
                  sets: Number(data.get('sets')),
                  reps: Number(data.get('reps')),
                  loadKg: load ? Number(load) : undefined,
                },
              ]
            : undefined;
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
              : editing && !(sport === 'Sprints' && /^Sprint intervals: \d+$/.test(initial?.notes ?? ''))
                ? initial?.notes
                : undefined,
          region: lifting ? region : unchanged ? initial.region : undefined,
          exercises,
        });
      }}
    >
      <div className="rb-choice">
        <h2>{sport}</h2>
        {!editing && (
          <button type="button" onClick={change}>
            Change activity
          </button>
        )}
      </div>
      {!detail && <Stage kind="preview" look={look} morph={morph} move={moves[sport]} motion={motion} />}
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
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
          <div className="rb-choice">
            {[15, 30, 45, 60].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={duration === String(n)}
                onClick={() => setDuration(String(n))}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div hidden={detail} className="rb-stack">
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
        <button type="button" aria-expanded={detail} onClick={() => expand(!detail)}>
          {detail
            ? 'Back to quick log'
            : lifting
              ? 'Focus, exercises & date'
              : measured
                ? 'Distance, details & date'
                : 'Details & date'}
        </button>
        <div hidden={!detail} className="rb-stack rb-box">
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
          {lifting && !complex && (
            <label>
              Focus
              <select aria-label="Focus" value={region} onChange={(e) => setRegion(e.target.value as BodyRegion)}>
                {Object.entries(regions).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          )}
          {measured && (
            <label>
              Distance in km · optional
              <input
                type="number"
                step="any"
                min="0.001"
                max="300"
                inputMode="decimal"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                placeholder="Leave blank if unknown"
              />
            </label>
          )}
          {complex && (
            <p>
              Includes {initial!.exercises!.length} exercises. Only repeat if the sets match.
              <br />
              {initial!
                .exercises!.map(
                  (x) =>
                    x.exerciseId +
                    ' · ' +
                    x.sets +
                    ' × ' +
                    x.reps +
                    (x.loadKg != null ? ' · ' + x.loadKg + ' kg' : '')
                )
                .join(', ')}
            </p>
          )}

          <div className="rb-stack">
            {lifting && !complex && (
              <label>
                Exercise · optional
                <select value={exercise} onChange={(e) => setExercise(e.target.value)}>
                  <option value="">General session</option>
                  {EXERCISES.filter((x) => x.category === category).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {exercise && !complex && (
              <div key={exercise} className="rb-fields">
                <label>
                  Sets
                  <input
                    name="sets"
                    type="number"
                    inputMode="numeric"
                    required
                    min="1"
                    max="20"
                    defaultValue={set?.sets}
                  />
                </label>
                <label>
                  Reps
                  <input
                    name="reps"
                    type="number"
                    inputMode="numeric"
                    required
                    min="1"
                    max="100"
                    defaultValue={set?.reps}
                  />
                </label>
                <label>
                  Kg · optional
                  <input
                    name="load"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    min="0"
                    defaultValue={set?.loadKg}
                  />
                </label>
              </div>
            )}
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
              Training date
              <input
                type="date"
                required
                value={date}
                max={now().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            {date !== now().slice(0, 10) && !editing && <p>Earlier sessions use noon in your local time.</p>}
          </div>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      <button className="rb-main" data-sfx="none">
        {editing ? 'Save correction' : 'Save workout'}
      </button>
    </form>
  );
}
