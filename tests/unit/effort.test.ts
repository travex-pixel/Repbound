import { it, expect } from 'vitest';
import type { Workout } from '../../src/core/types';
import { extraRep, suggest, memoryLine } from '../../src/ui/athlete/effort';
import { begin, completed, readDraft } from '../../src/ui/athlete/gym';
function session(day: number, reps = [8, 8, 7], id = 'bench-press'): Workout {
  const date = '2026-04-0' + day + 'T08:00:00Z';
  return {
    id: String(day),
    performedAt: date,
    loggedAt: date,
    title: 'Push Day',
    category: 'strength',
    source: { kind: 'manual' },
    durationMin: 30,
    exercises: reps.map((n) => ({ exerciseId: id, reps: n, sets: 1, loadKg: 70 })),
  };
}
it('matches a single extra rep on the canonical ledger, including corrections and removal', () => {
  const a = session(1),
    b = session(2, [8, 8, 8]);
  expect(extraRep([a, b], b)).toEqual({ name: 'Bench press', set: 3, kg: 70, before: 7, after: 8 });
  expect(extraRep([a, session(2)], b)).toBeUndefined();
  expect(extraRep([b], b)).toBeUndefined();
  expect(extraRep([a], b)).toBeUndefined();
  const curl = session(1, [11, 9], 'bicep-curl'),
    now = session(2, [12, 9], 'bicep-curl');
  expect(extraRep([curl, now], now)?.set).toBe(1);
  const run = { ...a, exercises: undefined, category: 'run' as const };
  expect(memoryLine([run], run)).toContain('first run');
});
it('does not infer a gain across different equipment, set counts, orders, units, imports, or ambiguous ties', () => {
  const b = session(2, [8, 8, 8]);
  for (const old of [
    session(1, [8, 7]),
    session(1, [7, 9, 7]),
    session(1, undefined, 'dumbbell-bench-press'),
    session(2),
    {
      ...session(1),
      source: { kind: 'external' as const, provider: 'example', verified: false, externalId: '1' },
    },
  ])
    expect(extraRep([old, b], b)).toBeUndefined();
  for (const patch of [
    { seconds: 10 },
    { assistanceKg: 1 },
    { loadKg: 71 },
    { loadKg: undefined },
    { setType: 'drop' },
    { unit: 'lb' },
    { note: 'another block' },
  ]) {
    const a = session(1);
    Object.assign(a.exercises![1], patch);
    expect(extraRep([a, b], b)).toBeUndefined();
  }
});
it('suggests the last reps for the matching plan and keeps the old draft schema usable', () => {
  const a = session(1),
    b = session(2, [8, 8, 8]);
  const d = begin('alex', b.performedAt, a);
  expect(readDraft(JSON.stringify(d), 'alex')).toEqual(d);
  suggest(d, [a, b], session(3).performedAt);
  expect(d.blocks[0].rows[2].reps).toBe('8');
  expect(completed(d.blocks)).toEqual([]);
  expect(readDraft(JSON.stringify({ ...d, guided: true, skipped: ['0-1'] }), 'alex')?.guided).toBe(true);
});
