import { getExercise } from './catalog';
import { movement } from './library';

export type WeeklyGoal = { unit: 'days' | 'min'; target: number };
export type Measure = {
  id: string;
  unit: 'kg' | 'km' | 'reps' | 's' | 'm';
  atKg?: number;
  assistanceKg?: number;
};
export type Milestone = Measure & { target: number };
export type TrainingGoals = { weekly?: WeeklyGoal; personal?: Milestone };
export const distances = ['Run', 'Walk', 'Cycling', 'Swim', 'Sprints'];
export const limits = { days: 7, min: 10080, km: 300, kg: 500, reps: 100000, s: 1000000, m: 1000000 };

function positive(n: unknown, max: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= max;
}
function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

function readPersonal(raw: unknown): Milestone | undefined {
  if (!object(raw)) return;
  const { unit, id, target, atKg, assistanceKg } = raw;
  if (typeof id !== 'string' || id.length > 512) return;
  if (unit === 'km')
    return distances.includes(id) && positive(target, limits.km) ? { id, unit, target } : undefined;
  if (unit !== 'kg' && unit !== 's' && unit !== 'm' && unit !== 'reps') return;
  if (
    !(getExercise(id) || movement(id)) ||
    !positive(target, limits[unit]) ||
    (unit !== 'kg' && !Number.isInteger(target))
  )
    return;
  if (atKg !== undefined) {
    if (unit !== 'reps' || !positive(atKg, 500) || assistanceKg !== undefined) return;
    return { id, unit, target, atKg };
  }
  if (assistanceKg !== undefined) {
    if (unit !== 'reps' || !positive(assistanceKg, 500)) return;
    return { id, unit, target, assistanceKg };
  }
  return { id, unit, target };
}

// Only intentions persist. Never trust a backup's claims of progress or achievement.
export function readGoals(raw: unknown, fix: (message: string) => void): TrainingGoals {
  const clean: TrainingGoals = {};
  if (!object(raw)) {
    fix('Invalid training goals');
    return clean;
  }
  const { weekly, personal } = raw;
  if (weekly !== undefined) {
    if (
      object(weekly) &&
      (weekly.unit === 'days' || weekly.unit === 'min') &&
      positive(weekly.target, limits[weekly.unit]) &&
      Number.isInteger(weekly.target)
    ) {
      clean.weekly = { unit: weekly.unit, target: weekly.target };
    } else fix('Invalid weekly goal');
  }
  if (personal !== undefined) {
    const data = readPersonal(personal);
    if (data) clean.personal = data;
    else fix('Invalid personal goal');
  }
  return clean;
}
