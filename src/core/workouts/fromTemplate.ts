import type { Workout, WorkoutTemplate } from '../types';

/** Build a manual workout from a template. The caller supplies the id and time (no clocks in core). */
export function workoutFromTemplate(t: WorkoutTemplate, performedAt: string, id: string, loggedAt: string = performedAt): Workout {
  const w: Workout = {
    id,
    performedAt,
    loggedAt,
    category: t.category,
    title: t.name,
    durationMin: t.durationMin,
    source: { kind: 'manual' },
    templateId: t.id,
  };
  if (t.rpe !== undefined) w.rpe = t.rpe;
  if (t.distanceKm !== undefined) w.distanceKm = t.distanceKm;
  if (t.region !== undefined) w.region = t.region;
  if (t.exercises) w.exercises = t.exercises.map((e) => ({ ...e }));
  return w;
}
