import type { ExerciseSet, Workout, WorkoutTemplate } from '../../core/types';
import { getExercise } from '../../core/workouts/catalog';
import type { Move } from './director';

import { movement } from '../../core/workouts/library';
export const modeOf = (id: string) => movement(id)?.[2] ?? 'Weight';
export const draftKey = 'repbound:athlete:gym';
export const favKey = 'repbound:athlete:favourites';
export type Row = { kg: string; reps: string; done: boolean };
export type Block = { id: string; note?: string; rows: Row[] };
export type Draft = {
  guided?: boolean;
  skipped?: string[];
  owner: string;
  id: string;
  start: number;
  title: string;
  notes: string;
  minutes: string;
  date: string;
  rest: number;
  until: number;
  blocks: Block[];
  edit?: { id: string; loggedAt: string };
};
export const nameOf = (id: string) => movement(id)?.[0] ?? getExercise(id)?.name ?? id;
export function valid(row: Row, id = '') {
  return (
    /^\d+$/.test(row.reps) &&
    +row.reps >= 1 &&
    +row.reps <= (['Seconds', 'Metres'].includes(modeOf(id)) ? 100000 : 100) &&
    (!row.kg || (/^\d+(\.\d+)?$/.test(row.kg) && +row.kg <= 500))
  );
}
export function blocks(sets: ExerciseSet[], done = false) {
  const result: Block[] = [];
  for (const set of sets) {
    if (
      !set || (set.note!==undefined && typeof set.note!=='string') ||
      typeof set.exerciseId !== 'string' ||
      !Number.isInteger(set.sets) ||
      set.sets < 1 ||
      set.sets > 20
    )
      throw Error('Invalid set');
    if (result.at(-1)?.id !== set.exerciseId || set.note)
      result.push({ id: set.exerciseId, ...(set.note ? { note: set.note } : {}), rows: [] });
    for (let i = 0; i < set.sets; i++)
      result
        .at(-1)!
        .rows.push({
          kg: (set.assistanceKg ?? set.loadKg)?.toString() ?? '',
          reps: String(set.seconds ?? set.metres ?? set.reps),
          done,
        });
  }
  return result;
}
export function completed(list: Block[]): ExerciseSet[] {
  return list.flatMap((b) =>
    b.rows
      .filter((r) => r.done)
      .map((row, index) => {
        if (!valid(row, b.id)) throw Error('Check the marked sets.');
        const type = modeOf(b.id);
        const base = {
          exerciseId: b.id,
          sets: 1,
          ...(!index && b.note?.trim() ? { note: b.note.trim() } : {}),
        };
        if (type === 'Seconds' || type === 'Metres')
          return { ...base, reps: 1, [type === 'Seconds' ? 'seconds' : 'metres']: +row.reps };
        return {
          ...base,
          reps: +row.reps,
          ...(row.kg && type !== 'Reps'
            ? { [type === 'Assisted' ? 'assistanceKg' : 'loadKg']: +row.kg }
            : {}),
        };
      })
  );
}
export function summary(sets: ExerciseSet[]) {
  const count = sets.reduce((n, s) => n + s.sets, 0);
  const volume = sets.reduce((n, s) => n + s.sets * s.reps * (s.loadKg ?? 0), 0);
  return (
    count +
    ' set' +
    (count === 1 ? '' : 's') +
    (volume ? ' · ' + Number(volume.toFixed(2)).toLocaleString('en-AU') + ' kg lifted' : '')
  );
}
export function begin(owner: string, now: string, source?: Workout | WorkoutTemplate, edit?: Workout): Draft {
  return {
    owner,
    id: crypto.randomUUID(),
    start: Date.now(),
    title: source && 'name' in source ? source.name : (source?.title ?? ''),
    notes: edit?.notes ?? '',
    date: (edit?.performedAt ?? now).slice(0, 10),
    minutes: edit ? String(edit.durationMin) : '',
    rest: 0,
    until: 0,
    blocks: blocks(source?.exercises ?? [], !!edit),
    edit: edit && { id: edit.id, loggedAt: edit.loggedAt },
  };
}
export function readDraft(raw: string | null, owner: string): Draft | undefined {
  if (!raw) return;
  try {
    const d: Draft = JSON.parse(raw);
    if (
      (!d.edit || (typeof d.edit.id === 'string' && typeof d.edit.loggedAt === 'string')) &&
      (d.guided === undefined || typeof d.guided === "boolean") &&
      (d.skipped === undefined || (Array.isArray(d.skipped) && d.skipped.every(x=>typeof x==="string"))) &&
      d.owner === owner &&
      typeof d.id === 'string' &&
      [d.start, d.until, d.rest].every(Number.isFinite) &&
      [d.title, d.notes, d.date, d.minutes].every((x) => typeof x === 'string') &&
      d.blocks.every(
        (b) =>
          typeof b.id === 'string' &&
          (b.note === undefined || typeof b.note === 'string') &&
          b.rows.length > 0 &&
          b.rows.every(
            (r) =>
              (!r.done || valid(r, b.id)) &&
              typeof r.done === 'boolean' &&
              typeof r.reps === 'string' &&
              typeof r.kg === 'string'
          )
      )
    )
      return d;
  } catch {
    /* Retain the original bytes until explicitly discarded. */
  }
}
export const kit = (id: string) =>
  movement(id)?.[1] ??
  (getExercise(id)?.category === 'bodyweight'
    ? 'Bodyweight'
    : /^(leg-|lat-|woodchop|face-pull|tricep)/.test(id)
      ? 'Machine'
      : /dumbbell|bicep|lateral|goblet|farmers/.test(id)
        ? 'Dumbbell'
        : id === 'kettlebell-swing'
          ? 'Kettlebell'
          : 'Barbell');
const families: Record<string, Move> = {
  'bench-press': 'bench',
  'incline-press': 'incline',
  'dumbbell-bench-press': 'proud',
  'overhead-press': 'press',
  'clean-and-press': 'press',
  row: 'row',
  'dumbbell-row': 'row',
  'lat-pulldown': 'pull',
  'bicep-curl': 'curl',
  'tricep-extension': 'extend',
  deadlift: 'hinge',
  'romanian-deadlift': 'hinge',
  lunge: 'lunge',
  'box-jump': 'jump',
  'push-up': 'pushup',
  plank: 'brace',
};
export function family(id: string): Move {
  if (!getExercise(id)) return 'proud';
  return families[id] ?? (id.includes('squat') ? 'squat' : 'proud');
}
