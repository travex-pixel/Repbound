import { expect, it } from 'vitest';
import { computeProgress } from '../../src/core/progression';
import { validateWorkout } from '../../src/core/workouts/validate';
import { muscleShares } from '../../src/core/workouts/muscles';
import type { Workout } from '../../src/core/types';
const date = '2026-12-01T10:00:00Z';
const w: Workout = {
  id: 'test',
  performedAt: date,
  loggedAt: date,
  category: 'strength',
  source: { kind: 'manual' },
  durationMin: 45,
  targets: ['chest', 'arms'],
};
it('shares one session without multiplying credit or growing untouched legs', () => {
  const check = validateWorkout(w);
  expect(check.ok && check.workout.targets).toEqual(w.targets);
  expect(muscleShares(w)).toMatchObject({ chest: 0.5, arms: 0.5, thighs: 0 });
  const base = { ...w, targets: undefined };
  expect(computeProgress([w]).rewards).toEqual(computeProgress([base]).rewards);
  expect(computeProgress([w], { rulesVersion: 1 })).toEqual(computeProgress([base], { rulesVersion: 1 }));
  expect(computeProgress([w]).morphology.muscles?.size.thighs).toBe(0);
});
it('rejects ambiguous or invalid targets', () => {
  for (const targets of [[], ['arms', 'arms'], ['abs'], null])
    expect(validateWorkout({ ...w, targets }).ok).toBe(false);
  expect(validateWorkout({ ...w, exercises: [{ exerciseId: 'row', sets: 2, reps: 8 }] }).ok).toBe(false);
});
