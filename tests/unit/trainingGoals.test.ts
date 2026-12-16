import { it, expect } from 'vitest';
import { GameStore } from '../../src/state/store';
import { createMemoryStorage } from '../../src/core/save/store';
import { defaultAppearance } from '../../src/core/save/schema';
import { readGoals, type TrainingGoals } from '../../src/core/workouts/goals';
import { getPlan, goalProgress, goalReaction } from '../../src/ui/athlete/goalProgress';
import { identity } from '../../src/core/workouts/library';
import type { Workout } from '../../src/core/types';
const now = '2026-12-09T00:30:00+11:00';
const weekly = { unit: 'days', target: 2 } as const;
const personal = { id: 'bench-press', unit: 'reps', target: 24, atKg: 70 } as const;
function run(id: string, date: string, distanceKm = 3): Workout {
  return {
    id,
    category: 'run',
    source: { kind: 'manual' },
    performedAt: date + 'T00:30:00+11:00',
    loggedAt: now,
    distanceKm,
    durationMin: 30,
  };
}
it('counts distinct local dates in the last seven days and omits future, stale and example workouts', () => {
  const rows = [
    run('stale', '2026-12-02'),
    run('a', '2026-12-03'),
    run('b', '2026-12-03'),
    { ...run('c', '2026-12-05'), source: { kind: 'demo' } as const },
    run('d', '2026-12-09'),
    run('future', '2026-12-10'),
  ];
  const result = goalProgress({ weekly }, rows, now);
  expect(result.weeklyValue).toBe(2);
  expect(result.days.map((d) => d.active)).toEqual([true, false, false, false, false, false, true]);
  expect(goalProgress({ weekly: { unit: 'min', target: 90 } }, rows, now).weeklyValue).toBe(90);
  expect(goalReaction({ weekly }, rows, now, 'b')).toBeUndefined();
  expect(goalReaction({ weekly }, rows, now, 'd')?.done).toBe(true);
  expect(goalProgress({ weekly }, rows, '2027-01-01').weeklyValue).toBe(0);
});
it('never adds separate runs or walks together for a single run milestone', () => {
  const goal: TrainingGoals = { personal: { unit: 'km', target: 5, id: 'Run' } };
  const rows = [
    run('a', '2026-12-03'),
    run('b', '2026-12-04'),
    { ...run('walk', '2026-12-05', 6), category: 'walk' as const },
  ];
  expect(goalProgress(goal, rows, now).first).toBeUndefined();
  const hit = run('c', '2026-12-06', 5);
  expect(goalProgress(goal, [...rows, hit], '2027-01-01').first?.day).toBe('2026-12-06');
  expect(goalProgress(goal, [...rows, { ...hit, distanceKm: 4 }], now).first).toBeUndefined();
  expect(goalReaction(goal, [...rows, hit, run('later', '2026-12-07', 7)], now, 'later')).toBeUndefined();
});
it('compares reps at exactly the chosen weight and recalculates from corrected sets', () => {
  const set = { exerciseId: 'bench-press', sets: 3, loadKg: 70, reps: 8 };
  const lift: Workout = {
    ...run('lift', '2026-12-08'),
    distanceKm: undefined,
    category: 'strength',
    exercises: [set, { ...set, loadKg: 80 }, { ...set, loadKg: 30 }],
  };
  expect(goalReaction({ personal }, [lift], now, lift.id)).toMatchObject({ done: true, amount: 24 });
  expect(goalProgress({ personal }, [{ ...lift, exercises: [{ ...set, reps: 6 }] }], now).value).toBe(18);
  expect(goalProgress({ personal: { id: 'bench-press', unit: 'kg', target: 75 } }, [lift], now).value).toBe(
    80
  );
  expect(goalProgress({ personal }, [], now).value).toBe(0);
});
it('separates assisted reps and custom duration exercises', () => {
  const id = identity('Hold', 'Other', 'Seconds', 'core');
  const w = {
    ...run('a', '2026-12-05'),
    exercises: [
      { exerciseId: id, seconds: 50, reps: 1, sets: 2 },
      { exerciseId: 'pull-up', sets: 2, reps: 5, assistanceKg: 20 },
      { exerciseId: 'pull-up', sets: 2, reps: 7, assistanceKg: 10 },
    ],
  };
  expect(goalProgress({ personal: { id, unit: 's', target: 120 } }, [w], now).value).toBe(100);
  expect(
    goalProgress({ personal: { id: 'pull-up', unit: 'reps', target: 12, assistanceKg: 20 } }, [w], now).value
  ).toBe(10);
});
it('restores goals independently, strips invented progress and reports damaged fields', () => {
  const repairs: string[] = [];
  expect(
    readGoals({ weekly, personal: { ...personal, achieved: true, notes: 'private' } }, (s) => repairs.push(s))
  ).toEqual({ weekly, personal });
  expect(
    readGoals({ weekly: { unit: 'days', target: 8 }, personal: { ...personal, atKg: NaN } }, (s) =>
      repairs.push(s)
    )
  ).toEqual({});
  expect(repairs).toHaveLength(2);
  expect(getPlan(undefined, 2)).toEqual({ weekly });
  expect(getPlan({}, 2)).toEqual({});
  expect(getPlan(undefined, 42)).toEqual({});
});
it('round trips goals through the existing private backup without changing training or rewards', () => {
  const fresh = () => {
    const s = new GameStore(createMemoryStorage(), () => now);
    s.boot();
    return s;
  };
  const s = fresh();
  s.createHero({ name: 'Tester', appearance: defaultAppearance() });
  const old = s.exportSave()!;
  const progress = s.getState().derived!.progress;
  s.setTrainingGoals({ weekly, personal });
  expect(s.getState().derived!.progress).toEqual(progress);
  expect(s.getState().rewards).toEqual([]);
  const other = fresh();
  expect(other.importSave(s.exportSave()!).ok).toBe(true);
  expect(other.getState().save?.trainingGoals).toEqual({ weekly, personal });
  expect(other.importSave(old).ok).toBe(true);
  expect(other.getState().save?.trainingGoals).toBeUndefined();
});
