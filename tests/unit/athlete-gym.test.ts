import { it, expect } from 'vitest';
import { blocks, completed, valid, summary, readDraft, begin, family } from '../../src/ui/athlete/gym';
import { training, reason } from '../../src/ui/athlete/training';
import { timeline } from '../../src/ui/athlete/model';
import { muscleShares } from '../../src/core/workouts/muscles';
import type { Workout } from '../../src/core/types';
const strength: Workout = {
  category: 'strength',
  id: 'w',
  source: { kind: 'manual' },
  durationMin: 30,
  performedAt: '2026-01-01T18:00:00Z',
  loggedAt: '2026-01-01T18:00:00Z',
  exercises: [{ exerciseId: 'bench-press', sets: 3, reps: 8, loadKg: 100 }],
};
it('expands a legacy set group for editing without changing credit or training focus', () => {
  const exercises = completed(blocks(strength.exercises!, true));
  expect(summary(exercises)).toBe('3 sets · 2,400 kg lifted');
  const edited = { ...strength, exercises };
  expect(timeline([edited]).now).toEqual(timeline([strength]).now);
  expect(muscleShares(edited).chest).toBeCloseTo(muscleShares(strength).chest);
});
it('drafts are scoped, previous sets unconfirmed and each checked set counts only once', () => {
  const d = begin('a', strength.performedAt, strength);
  expect(completed(d.blocks)).toEqual([]);
  d.blocks[0].rows[1] = { kg: '87.5', reps: '5', done: true };
  expect(readDraft(JSON.stringify(d), 'a')).toEqual(d);
  expect(readDraft(JSON.stringify(d), 'b')).toBeUndefined();
  expect(readDraft('bad', 'a')).toBeUndefined();
  expect(summary(completed(d.blocks))).toEqual('1 set · 437.5 kg lifted');
  expect(valid({ kg: '-10', reps: '', done: true })).toBe(false);
  expect(family('unknown')).toBe('proud');
});
it('explains both capped effort and short strength sessions without inflating history', () => {
  const h = timeline([
    { ...strength, id: 'run', category: 'run', durationMin: 200, performedAt: '2026-01-01T07:00:00Z' },
    { ...strength, id: 'ball', category: 'sport', durationMin: 200, performedAt: '2026-01-01T12:00:00Z' },
    strength,
  ]);
  expect(training(h.rows, h.now)[0]).toMatchObject({ score: 0, count: 1 });
  expect(reason(h.now.rewards.at(-1))).toMatch(/Daily/);
  expect(reason(timeline([{ ...strength, durationMin: 5 }]).now.rewards[0])).toMatch(/Under 8/);
});

it('reproduces the reported totals on a synthetic capped day with separate rounding', () => {
  const sessions = [
    ['Run', 'run', 25],
    ['Basketball', 'sport', 45],
    ['Pickleball', 'racket', 120],
    ['Strength', 'strength', 45],
  ] as const;
  const h = timeline(
    sessions.map(([title, category, durationMin], i) => ({
      ...strength,
      id: String(i),
      exercises: undefined,
      title,
      category,
      durationMin,
      performedAt: new Date(Date.UTC(2026, 1, 1, 4 + i)).toISOString(),
    }))
  );
  expect(training(h.rows, h.now).map((s) => s.score)).toEqual([0, 0, 28, 103]);
  expect(reason(h.now.rewards.at(-1))).toBe('Daily practice limit');
});
