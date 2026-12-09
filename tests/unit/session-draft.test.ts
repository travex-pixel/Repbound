import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES } from '../../src/core/workouts';
import type { Workout } from '../../src/core/types';
import { draftFromTemplate, draftFromWorkout, draftToWorkout } from '../../src/ui/train/SessionForm';

const time = '2026-12-09T09:00:00Z';
describe('the Train form preserves workout inputs', () => {
  it('retains the exact rating from every built-in template', () => {
    for (const template of BUILT_IN_TEMPLATES) {
      expect(draftToWorkout(draftFromTemplate(template), time).rpe).toBe(template.rpe);
    }
  });
  it('removes the final exercise when applying an edit and preserves unrated sessions', () => {
    const original: Workout = { id: 'fixture', loggedAt: time, performedAt: time, category: 'strength',
      source: { kind: 'manual' }, durationMin: 40, exercises: [{ exerciseId: 'bench-press', sets: 3, reps: 8 }] };
    const draft = draftFromWorkout(original);
    draft.exercises = [];
    const updated = { ...original, ...draftToWorkout(draft, time, original.performedAt) };
    expect(updated.exercises).toBeUndefined();
    expect(updated.rpe).toBeUndefined();
  });
});
