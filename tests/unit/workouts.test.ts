import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES, EXERCISES, getAdapter, getExercise, listAdapters, validateWorkout, workoutFromTemplate } from '../../src/core/workouts';

const good = {
  id: 'w1', performedAt: '2026-12-09T07:30:00+10:00', loggedAt: '2026-12-09T08:30:00+10:00',
  category: 'strength', durationMin: 45, rpe: 7, source: { kind: 'manual' },
  exercises: [{ exerciseId: 'bench-press', sets: 3, reps: 8, loadKg: 60 }],
};

describe('catalogue and templates', () => {
  it('has about 40 unique exercises and 12 templates that reference real exercises', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(38);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    expect(BUILT_IN_TEMPLATES).toHaveLength(12);
    for (const t of BUILT_IN_TEMPLATES) for (const e of t.exercises ?? []) expect(getExercise(e.exerciseId), e.exerciseId).toBeDefined();
    for (const id of ['bench-press', 'squat', 'deadlift', 'overhead-press', 'row', 'pull-up', 'push-up', 'dip', 'lunge', 'plank', 'kettlebell-swing', 'muscle-up', 'pistol-squat', 'handstand-push-up']) {
      expect(getExercise(id), id).toBeDefined();
    }
  });
  it('every built-in template makes a valid workout', () => {
    for (const t of BUILT_IN_TEMPLATES) {
      const w = workoutFromTemplate(t, '2026-12-09T07:30:00+10:00', `t-${t.id}`);
      expect(validateWorkout(w), t.id).toMatchObject({ ok: true });
      expect(w.templateId).toBe(t.id);
      expect(w.source.kind).toBe('manual');
    }
  });
});

describe('validateWorkout', () => {
  it('accepts a good workout and drops unknown fields', () => {
    const r = validateWorkout({ ...good, junk: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) expect('junk' in r.workout).toBe(false);
  });
  it('reports readable errors', () => {
    const r = validateWorkout({ ...good, durationMin: 0, rpe: 11, category: 'juggling', performedAt: 'soon', exercises: [{ exerciseId: 'squat', sets: 21, reps: 101, loadKg: 501 }] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const t = r.errors.join(' | ');
      expect(t).toMatch(/Duration must be between 1 and 600 minutes/);
      expect(t).toMatch(/RPE\) must be between 1 and 10/);
      expect(t).toMatch(/Category must be one of/);
      expect(t).toMatch(/valid date and time/);
      expect(t).toMatch(/sets must be a whole number between 1 and 20/);
      expect(t).toMatch(/reps must be a whole number between 1 and 100/);
      expect(t).toMatch(/load must be between 0 and 500 kg/);
    }
  });
  it('checks distance and non-objects', () => {
    expect(validateWorkout({ ...good, distanceKm: 301 }).ok).toBe(false);
    expect(validateWorkout({ ...good, distanceKm: 300 }).ok).toBe(true);
    expect(validateWorkout(null).ok).toBe(false);
    expect(validateWorkout({ ...good, durationMin: 601 }).ok).toBe(false);
  });
});

describe('adapters', () => {
  it('registers only the manual adapter', async () => {
    expect(listAdapters().map((a) => a.id)).toEqual(['manual']);
    const m = getAdapter('manual')!;
    expect(m.verifiesActivity).toBe(false);
    expect(await m.isAvailable()).toBe(true);
    expect(await m.fetchSince('2026-01-01T00:00:00Z')).toEqual([]);
  });
});
