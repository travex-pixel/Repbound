import { it, expect } from 'vitest';
import { additions, identity, movement } from '../../src/core/workouts/library';
import { blocks, completed } from '../../src/ui/athlete/gym';
import { regionalShares } from '../../src/core/workouts/muscles';
import { validateWorkout } from '../../src/core/workouts/validate';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import { sanitizeSave } from '../../src/core/save/sanitize';
it('keeps private notes and assisted or measured sets without adding lifted kg or phantom reps to future sessions', () => {
  const createdAt = '2026-12-01T12:00:00Z';
  const base = newSave('player', { name: 'A', createdAt, appearance: defaultAppearance() }, createdAt);
  const sets = completed(
    [
      identity('Ring dip', 'Band', 'Assisted', 'triceps', 'chest'),
      identity('Hang', 'Bodyweight', 'Seconds', 'forearms'),
    ].map((id, i) => ({ id, note: 'cue', rows: [{ done: true, reps: i ? '150' : '8', kg: i ? '' : '20' }] }))
  );
  expect(sets[0]).toMatchObject({ assistanceKg: 20, note: 'cue' });
  expect(sets[1].seconds).toBe(150);
  expect(sets.some((x) => x.loadKg)).toBe(false);
  const v = validateWorkout({
    id: 'a',
    loggedAt: createdAt,
    performedAt: createdAt,
    category: 'strength',
    durationMin: 42,
    notes: 'x'.repeat(2000),
    source: { kind: 'manual' },
    exercises: sets,
  });
  if (!v.ok) throw Error(v.errors.join());
  const data = { ...base, workouts: [v.workout] };
  const next = sanitizeSave(JSON.parse(JSON.stringify(data)), createdAt);
  expect(next.save?.workouts).toEqual(data.workouts);
  expect(completed(blocks(sets))).toEqual([]);
  const share = regionalShares(v.workout);
  expect(share.triceps).toBeGreaterThan(share.chest);
  expect(Object.values(share).reduce((a, b) => a + b)).toBeCloseTo(1);
  expect(additions.every(movement)).toBeTruthy();
  expect(movement('move1:["X","Band","Reps","bad"]')).toBeUndefined();
});
