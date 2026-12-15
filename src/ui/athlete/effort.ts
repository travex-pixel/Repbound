import type { Workout, ExerciseSet } from '../../core/types';
import { getExercise } from '../../core/workouts/catalog';
import { movement } from '../../core/workouts/library';
import { blocks, modeOf, nameOf, type Draft } from './gym';
import { sportOf } from './model';

// Only the current committed projection, in performed order. Never merge by title.
// Catalogue and custom IDs encode kit. Manual Gym rows are working sets in kg.
function previous(rows: Workout[], id: string, until: number, exclude: string) {
  const candidates = rows.filter(
    (w) =>
      w.id !== exclude && Date.parse(w.performedAt) <= until && w.exercises?.some((s) => s.exerciseId === id)
  );
  const last = candidates.at(-1);
  if (
    !last ||
    last.source.kind !== 'manual' ||
    Date.parse(last.performedAt) === until ||
    Date.parse(last.performedAt) === Date.parse(candidates.at(-2)?.performedAt ?? '')
  )
    return;
  return last;
}
function working(w: Workout, id: string) {
  if (
    w.source.kind !== 'manual' ||
    (!getExercise(id) && !movement(id)) ||
    !['Reps', 'Weight'].includes(modeOf(id))
  )
    return;
  const list = w.exercises ?? [];
  const sets = list.filter((s) => s.exerciseId === id);
  if (
    !sets.length ||
    sets.some(
      (s, i) =>
        s !== list[list.indexOf(sets[0]) + i] ||
        s.seconds != null ||
        s.metres != null ||
        s.assistanceKg != null ||
        Object.keys(s).some((k) => !['exerciseId', 'sets', 'reps', 'loadKg', 'note'].includes(k)) ||
        (modeOf(id) === 'Weight' && getExercise(id)?.category !== 'bodyweight'
          ? !s.loadKg
          : modeOf(id) === 'Reps' && s.loadKg != null)
    )
  )
    return;
  const match = blocks(sets);
  if (match.length !== 1) return;
  return sets.flatMap((s) => Array<ExerciseSet>(s.sets).fill(s));
}
export function extraRep(rows: Workout[], current: Workout) {
  const session = rows.find((w) => w.id === current.id);
  if (!session) return;
  for (const id of new Set(session.exercises?.map((x) => x.exerciseId))) {
    const prior = previous(rows, id, Date.parse(session.performedAt), session.id);
    if (
      prior &&
      prior.exercises?.findIndex((s) => s.exerciseId === id) !==
        session.exercises?.findIndex((s) => s.exerciseId === id)
    )
      continue;
    const a = prior && working(prior, id),
      b = working(session, id);
    if (!a || !b || a.length !== b.length || a.some((s, i) => s.loadKg !== b[i].loadKg)) continue;
    const changed = a.filter((s, i) => s.reps !== b[i].reps);
    if (changed.length !== 1) continue;
    const index = a.indexOf(changed[0]);
    if (b[index].reps !== changed[0].reps + 1) continue;
    return {
      name: nameOf(id),
      set: index + 1,
      before: changed[0].reps,
      after: b[index].reps,
      kg: b[index].loadKg,
    };
  }
}
export function memoryLine(rows: Workout[], session: Workout) {
  if (extraRep(rows, session)) return 'One more rep than last time.';
  const sport = sportOf(session);
  if (!session.exercises?.length && !rows.slice(0, rows.indexOf(session)).some((w) => sportOf(w) === sport))
    return 'Our first ' + sport.toLowerCase() + ' · ' + session.durationMin + ' min';
}
// A template is a plan. Suggest recent reps only at the same planned
// loads in a matching routine. Preserve intentional changes and notes.
export function suggest(d: Draft, rows: Workout[], until: string) {
  d.blocks = d.blocks.map((b) => {
    if (d.blocks.filter((x) => x.id === b.id).length !== 1) return b;
    const w = previous(rows, b.id, Date.parse(until), d.id);
    if (!w || w.title !== d.title) return b;
    const sets = working(w, b.id);
    if (
      !sets ||
      sets.length !== b.rows.length ||
      sets.some((s, i) => (s.loadKg?.toString() ?? '') !== b.rows[i].kg)
    )
      return b;
    return { ...b, rows: blocks(sets)[0].rows };
  });
}
