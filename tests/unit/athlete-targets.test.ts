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

import { regionalShares } from '../../src/core/workouts/muscles';
import { DETAIL } from '../../src/core/types';
import { EXERCISES } from '../../src/core/workouts/catalog';
it('partitions gym effort and never infers a specific muscle from a generic arm day', () => {
  for (const x of EXERCISES) {
    const shares = regionalShares({
      ...w,
      targets: undefined,
      exercises: [{ exerciseId: x.id, sets: 3, reps: 8, loadKg: 45 }],
    });
    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  }
  expect(regionalShares(w).biceps).toBe(0);
  for (const key of DETAIL) {
    const m = computeProgress([{ ...w, targets: [key] }]).morphology.muscles!.detail!;
    expect(m[key]).toBeGreaterThan(0);
    expect(Object.values(m).filter(Boolean)).toHaveLength(1);
  }
  expect(computeProgress([w], { rulesVersion: 2 }).morphology.muscles?.detail).toBeUndefined();
});

import { readPlans, bookKey } from '../../src/ui/athlete/Splits';
import { createMemoryStorage } from '../../src/core/save/store';

it('keeps a prior pinned split until explicit replacement and protects unreadable plans', () => {
  const storage = createMemoryStorage();
  storage.setItem('repbound:athlete:split', 'chest|arms');
  expect(readPlans(storage)).toEqual([
    { name: 'Pinned split', keys: ['chest', 'arms'], minutes: 45, star: true },
  ]);
  expect(storage.getItem(bookKey)).toBeNull();
  storage.setItem(bookKey, '[]');
  expect(readPlans(storage)).toEqual([]);
  storage.setItem(bookKey, 'broken');
  expect(readPlans(storage)).toBeNull();
  expect(storage.getItem(bookKey)).toBe('broken');
});
