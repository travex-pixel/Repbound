'use client';
// The session form shared by logging (template confirm, custom) and editing.
import { useMemo, useState } from 'react';
import type { ActivityCategory, ExerciseSet, Workout, WorkoutTemplate } from '../../core/types';
import { ACTIVITY_CATEGORIES, EXERCISES, getExercise } from '../../core/workouts';
import { CategoryIcon, IconClose, IconPlus, IconSearch } from '../icons';
import { Stepper } from '../kit';
import { CATEGORY_LABEL, EFFORTS, WHEN_OPTIONS, effortForRpe, rpeForEffort, whenToIso, type EffortId, type When } from '../format';

export interface Draft {
  category: ActivityCategory;
  title?: string;
  durationMin: number;
  effort: EffortId;
  when: When;
  distanceKm: number;
  exercises: ExerciseSet[];
  templateId?: string;
}

export const CARDIO: readonly ActivityCategory[] = ['run', 'walk', 'cycle', 'swim'];
const hasExercises = (c: ActivityCategory) => c === 'strength' || c === 'bodyweight';

export function draftFromTemplate(t: WorkoutTemplate, title?: string): Draft {
  return {
    category: t.category, title: title ?? t.name, durationMin: t.durationMin, effort: effortForRpe(t.rpe), when: 'now',
    distanceKm: t.distanceKm ?? 0, exercises: (t.exercises ?? []).map((e) => ({ ...e })), templateId: t.builtIn || t.id ? t.id : undefined,
  };
}
export function draftFromWorkout(w: Workout): Draft {
  return {
    category: w.category, title: w.title, durationMin: w.durationMin, effort: effortForRpe(w.rpe), when: 'now',
    distanceKm: w.distanceKm ?? 0, exercises: (w.exercises ?? []).map((e) => ({ ...e })), templateId: w.templateId,
  };
}
/** A usual distance for each cardio category: the form opens here, and the chips jump to the common ones. */
export const DISTANCE_PRESETS: Partial<Record<ActivityCategory, readonly number[]>> = {
  run: [3, 5, 10, 21.1], walk: [2, 5, 10], cycle: [10, 20, 40], swim: [0.5, 1, 2],
};
export const DEFAULT_DISTANCE: Partial<Record<ActivityCategory, number>> = { run: 5, walk: 3, cycle: 15, swim: 1 };

export function blankDraft(category: ActivityCategory): Draft {
  const dur = category === 'mobility' ? 30 : 45;
  return { category, durationMin: dur, effort: 'moderate', when: 'now', distanceKm: DEFAULT_DISTANCE[category] ?? 0, exercises: [] };
}

/** Fields of a store.logWorkout call (the store adds id, loggedAt and source). */
export function draftToWorkout(d: Draft, nowIso: string, keepTime?: string) {
  const w: Omit<Workout, 'id' | 'loggedAt' | 'source'> = {
    performedAt: keepTime ?? whenToIso(nowIso, d.when),
    category: d.category,
    durationMin: d.durationMin,
    rpe: rpeForEffort(d.effort),
  };
  if (d.title) w.title = d.title;
  if (CARDIO.includes(d.category) && d.distanceKm > 0) w.distanceKm = d.distanceKm;
  if (hasExercises(d.category) && d.exercises.length) w.exercises = d.exercises;
  if (d.templateId) w.templateId = d.templateId;
  return w;
}

export function CategoryPicker({ onPick }: { onPick(c: ActivityCategory): void }) {
  return (
    <div className="cat-grid" data-testid="category-picker">
      {ACTIVITY_CATEGORIES.map((c) => (
        <button key={c} className="tile" style={{ minHeight: 84, alignItems: 'center' }} data-testid={`cat-${c}`} onClick={() => onPick(c)}>
          <CategoryIcon category={c} style={{ width: 28, height: 28 }} />
          <span className="t-name">{CATEGORY_LABEL[c]}</span>
        </button>
      ))}
    </div>
  );
}

export function SessionForm(props: { draft: Draft; onChange(d: Draft): void; hideWhen?: boolean }) {
  const { draft: d, onChange, hideWhen } = props;
  const set = (p: Partial<Draft>) => onChange({ ...d, ...p });
  return (
    <div className="stack">
      {!hideWhen && (
        <div className="stack tight">
          <span className="label">When</span>
          <div className="seg" role="group" aria-label="When">
            {WHEN_OPTIONS.map((o) => (
              <button key={o.id} className={`chip ${d.when === o.id ? 'on' : ''}`} data-testid={`when-${o.id}`} aria-pressed={d.when === o.id} onClick={() => set({ when: o.id })}>{o.label}</button>
            ))}
          </div>
        </div>
      )}
      <div className="row between">
        <span className="label">Duration</span>
        <Stepper value={d.durationMin} min={1} max={600} step={5} unit="min" testid="duration" onChange={(v) => set({ durationMin: v })} />
      </div>
      <div className="stack tight">
        <span className="label">Effort</span>
        <div className="seg" role="group" aria-label="Effort">
          {EFFORTS.map((e) => (
            <button key={e.id} className={`chip ${d.effort === e.id ? 'on' : ''}`} data-testid={`effort-${e.id}`} aria-pressed={d.effort === e.id} onClick={() => set({ effort: e.id })}>{e.label}</button>
          ))}
        </div>
      </div>
      {CARDIO.includes(d.category) && (
        <div className="stack tight">
          <div className="row between">
            <span className="label">Distance</span>
            <Stepper value={d.distanceKm} min={0} max={300} step={0.5} unit="km" testid="distance" onChange={(v) => set({ distanceKm: Math.round(v * 10) / 10 })} />
          </div>
          <div className="seg" role="group" aria-label="Usual distances">
            {(DISTANCE_PRESETS[d.category] ?? []).map((km) => (
              <button key={km} className={`chip ${d.distanceKm === km ? 'on' : ''}`} data-testid={`distance-${km}`} aria-pressed={d.distanceKm === km} onClick={() => set({ distanceKm: km })}>{km} km</button>
            ))}
          </div>
        </div>
      )}
      {hasExercises(d.category) && <ExerciseEditor category={d.category} items={d.exercises} onChange={(exercises) => set({ exercises })} />}
    </div>
  );
}

/** Keep the text being typed until blur, including an empty field or a trailing decimal separator. */
function ExerciseNumber({ label, unit, value, min, max, onChange }: {
  label: string; unit: 'kg' | 'sets' | 'reps'; value: number; min: number; max: number; onChange(value: number): void;
}) {
  const [text, setText] = useState<string | null>(null);
  const decimal = unit === 'kg';
  function edit(next: string) {
    if (!(decimal ? /^\d*(?:[.,]\d*)?$/ : /^\d*$/).test(next)) return;
    setText(next);
    const parsed = Number(next.replace(',', '.'));
    onChange(Number.isNaN(parsed) ? min : Math.min(max, Math.max(min, parsed)));
  }
  return <label className="mini-field grow">
    <input inputMode={decimal ? 'decimal' : 'numeric'} aria-label={label} value={text ?? value}
      onChange={event => edit(event.target.value)} onBlur={() => setText(null)} />
    <span>{unit}</span>
  </label>;
}

function ExerciseEditor(props: { category: ActivityCategory; items: ExerciseSet[]; onChange(e: ExerciseSet[]): void }) {
  const { category, items, onChange } = props;
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return EXERCISES.filter((e) => e.category === category && (!needle || e.name.toLowerCase().includes(needle))).slice(0, 8);
  }, [q, category]);
  const upd = (i: number, p: Partial<ExerciseSet>) => onChange(items.map((e, j) => (j === i ? { ...e, ...p } : e)));
  return (
    <div className="stack tight">
      <span className="label">Exercises</span>
      {items.map((e, i) => {
        const def = getExercise(e.exerciseId);
        return (
          <div className="ex-row" key={i} data-testid={`exercise-${i}`}>
            <div className="row between"><b>{def?.name ?? e.exerciseId}</b>
              <button className="icon-btn" aria-label="Remove exercise" onClick={() => onChange(items.filter((_, j) => j !== i))}><IconClose /></button></div>
            <div className="row" style={{ gap: 6 }}>
              <ExerciseNumber label="Sets" unit="sets" value={e.sets} min={1} max={20} onChange={v => upd(i, { sets: v })} />
              <span className="muted">×</span>
              <ExerciseNumber label="Reps" unit="reps" value={e.reps} min={1} max={100} onChange={v => upd(i, { reps: v })} />
              {category === 'strength' && (<>
                <span className="muted">×</span>
                <ExerciseNumber label="Load in kilograms" unit="kg" value={e.loadKg ?? 0} min={0} max={500} onChange={v => upd(i, { loadKg: v })} />
              </>)}
            </div>
          </div>
        );
      })}
      {adding ? (
        <div className="stack tight">
          <div className="row"><IconSearch width={22} height={22} className="muted" />
            <input className="field" autoFocus placeholder="Search exercises" aria-label="Search exercises" data-testid="exercise-search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="list">
            {matches.map((m) => (
              <button key={m.id} className="li" data-testid={`pick-${m.id}`} onClick={() => {
                onChange([...items, { exerciseId: m.id, sets: 3, reps: 10, ...(category === 'strength' ? { loadKg: 20 } : {}) }]);
                setAdding(false); setQ('');
              }}><span className="main"><b>{m.name}</b><small>{m.region}</small></span></button>
            ))}
            {matches.length === 0 && <p className="muted">No match. Try another word.</p>}
          </div>
        </div>
      ) : (
        <button className="btn ghost" data-testid="btn-add-exercise" onClick={() => setAdding(true)}><IconPlus width={20} height={20} />Add exercise</button>
      )}
    </div>
  );
}
