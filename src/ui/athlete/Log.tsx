import { useState } from 'react';
import type { Workout, BodyRegion } from '../../core/types';
import { EXERCISES } from '../../core/workouts/catalog';
import { isoWithOffset } from '../../state/clock';
import { choices, regions, sports, sportOf, type Sport } from './model';

export type Session = Omit<Workout, 'id' | 'source' | 'loggedAt'>;
export function Log({
  initial,
  editing,
  now,
  submit,
}: {
  initial?: Workout;
  editing: boolean;
  now: () => string;
  submit(session: Session): void;
}) {
  const [sport, setSport] = useState<Sport>(initial ? sportOf(initial) : 'Strength');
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
      className="rb-stack"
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
        const effort = String(data.get('effort') ?? '');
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
          rpe: effort ? Number(effort) : undefined,
          region: lifting ? region : unchanged ? initial.region : undefined,
          exercises,
        });
      }}
    >
      <div className="rb-box rb-stack">
        <label>
          Activity
          <select
            aria-label="Activity"
            value={sport}
            disabled={complex}
            onChange={(e) => {
              setSport(e.target.value as Sport);
              setDistance('');
              setExercise('');
            }}
          >
            {choices.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Minutes
          <input
            inputMode="numeric"
            type="number"
            placeholder="Time you trained"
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
                  x.exerciseId + ' · ' + x.sets + ' × ' + x.reps + (x.loadKg != null ? ' · ' + x.loadKg + ' kg' : '')
              )
              .join(', ')}
          </p>
        )}
        <details open={!!exercise && !complex}>
          <summary>{lifting && !complex ? 'Exercise, effort & date' : 'Effort & date'}</summary>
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
              Effort out of 10 · optional
              <input
                name="effort"
                type="number"
                min="1"
                max="10"
                step="any"
                defaultValue={initial?.rpe}
                inputMode="decimal"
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
        </details>
      </div>
      <p>Only record a session you completed. Rest days need no entry.</p>
      {error && <p role="alert">{error}</p>}
      <button className="rb-main" data-sfx="log_stamp">
        {editing ? 'Save correction' : 'Save workout'}
      </button>
    </form>
  );
}
