import { expect, it } from 'vitest';
import { records, results, plot, detail, lastMonth } from '../../src/ui/athlete/recordSeries';
import type { Workout } from '../../src/core/types';
const set = { exerciseId: 'bench-press', loadKg: 70, sets: 3, reps: 8 };
const w: Workout = {
  id: 'a',
  category: 'strength',
  performedAt: '2026-11-17T00:01:00+11:00',
  loggedAt: '2026-11-17T00:01:00+11:00',
  source: { kind: 'manual' },
  durationMin: 45,
  exercises: [set],
  notes: 'private text',
};

it('shows reps at an exact load without counting warmups, heavier sets or demo lifts', () => {
  const mixed = {
    ...w,
    exercises: [
      { ...set, loadKg: 30 },
      { ...set, sets: 2 },
      { ...set, sets: 1, reps: 7, note: 'private text' },
      { ...set, loadKg: 72.5 },
    ],
  };
  const list = records([
    mixed,
    { ...w, source: { kind: 'demo' } },
    { ...w, exercises: [{ ...set, loadKg: 40 }] },
    w,
  ]);
  expect(list).toHaveLength(1);
  expect(list[0].samples.map((p) => p.value)).toEqual([72.5, 40, 70]);
  const at70 = results(list[0], 70);
  expect(at70.map((p) => p.value)).toEqual([23, 24]);
  expect(detail(at70[0], 'reps')).toBe('3 sets · 8 + 8 + 7 reps');
  expect(JSON.stringify(list)).not.toContain('private text');
  expect(plot(at70).best).toBe(at70[1]);
  expect(results(records([mixed])[0], 70)[0].value).toBe(23);
});

it('compares local calendar dates inclusively and keeps the first tied mark even in a long flat history', () => {
  const rows = records([
    ...Array<Workout>(120).fill({ ...w, performedAt: '2026-11-16T23:59:00-07:00' }),
    w,
  ])[0].samples;
  const month = lastMonth(rows, '2026-12-16T23:59:00+11:00');
  expect(month).toEqual([rows[120]]);
  expect(plot(month).points).toEqual([{ x: 0.5, y: 0.5 }]);
  expect(plot(rows).best).toBe(rows[0]);
  expect(plot(rows).points.at(-1)).toEqual({ x: 1, y: 0.5 });
  expect(lastMonth(rows, '2026-12-17')).toHaveLength(0);
});

it('keeps assistance and unweighted work separate and sums seconds and metres without placeholder reps', () => {
  const line = { exerciseId: 'test', reps: 5, sets: 2 };
  const series = records(
    [
      {
        ...w,
        exercises: [
          line,
          { ...line, assistanceKg: 5 },
          { ...line, assistanceKg: 10 },
          { ...line, seconds: 30 },
          { ...line, metres: 200 },
          set,
        ],
      },
    ],
    'test'
  );
  expect(series.map((s) => [s.unit, s.samples[0].value])).toEqual([
    ['reps', 10],
    ['reps', 10],
    ['reps', 10],
    ['s', 60],
    ['m', 400],
  ]);
  expect(series[1].label).toContain('5 kg help');
});

it('charts each distance sport separately even with other training in between', () => {
  const run: Workout = { ...w, exercises: undefined, category: 'run', distanceKm: 5 };
  const series = records([run, w, { ...run, category: 'walk' }, { ...run, distanceKm: 6.2 }]);
  expect(series.filter((s) => s.unit === 'km').map((s) => s.samples.map((p) => p.value))).toEqual([
    [5, 6.2],
    [5],
  ]);
});
