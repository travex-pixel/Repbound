import { expect, it } from 'vitest';
import { formHistory, dateOfForm } from '../../src/core/character/form';
import { computeProgress } from '../../src/core/progression';
import type { Workout, Target } from '../../src/core/types';
import { timeline } from '../../src/ui/athlete/model';

const iso = (n: number) => new Date(Date.UTC(2024, 11, 14 + n, 9)).toISOString();
function session(day: number, ...targets: Target[]): Workout {
  return {
    id: 'form-' + day,
    category: 'strength',
    targets,
    performedAt: iso(day),
    loggedAt: iso(day),
    source: { kind: 'manual' },
    durationMin: 45,
  };
}

it('counts calendar days, preserves rest, fades to a floor and never damages lifetime credit', () => {
  const rows = [session(0, 'chest')];
  const before = computeProgress(rows);
  for (const [d, rate] of [
    [0, 100],
    [7, 100],
    [8, 97.5],
    [14, 82.5],
    [21, 65],
    [34, 32.5],
    [35, 30],
    [42, 30],
    [730, 30],
  ]) {
    const h = timeline(rows, iso(d));
    expect(h.form.current.rate.chest).toBeCloseTo(rate);
    expect(h.form.peak.rate.chest).toBeCloseTo(100);
    expect(h.peak.muscles!.size.chest).toBeCloseTo(before.morphology.muscles!.size.chest);
    expect(h.now).toEqual(before);
  }
  const local = '2026-01-01T00:15:00+11:00';
  expect(
    timeline([{ ...rows[0], performedAt: local, loggedAt: local }], '2026-01-08').form.current.rate.chest
  ).toBeCloseTo(100);
});
it('recovers per credited day and does not transfer between adjacent muscles', () => {
  const h = timeline(
    [session(0, 'triceps', 'biceps'), session(41, 'biceps'), session(50, 'triceps')],
    iso(50)
  );
  expect(h.form.current.rate.biceps).toBeCloseTo(40);
  expect(h.form.current.rate.triceps).toBeCloseTo(45);
  expect(h.form.current.rate.arms).toBeCloseTo(42.5);
  const rows = [session(0), session(48), { ...session(48), id: 'same-day' }];
  const f = formHistory(
    rows,
    new Map([
      ['form-0', { chest: 25, arms: 4 }],
      ['form-48', { chest: 40, arms: 2 }],
      ['same-day', { chest: 30 }],
    ]),
    iso(48)
  );
  expect(f.current.rate.chest).toBeCloseTo(45);
  expect(f.current.rate.arms).toBeCloseTo(35);
  expect(f.current.rate.triceps).toBe(0);
});
it('replays a single attainable peak, corrections and uncredited breaks without trusting input order', () => {
  const rows = Array.from({ length: 20 }, (_, i) => session(i * 3, 'chest', 'biceps'));
  const after = [...rows, session(120, 'quads'), { ...session(125, 'biceps'), durationMin: 1 }];
  const h = timeline(after, iso(128));
  expect(h.form.current.rate.biceps).toBeCloseTo(30);
  expect(h.form.current.rate.quads).toBeCloseTo(97.5);
  expect(dateOfForm(h.form.peak)).toBe(iso(57).slice(0, 10));
  expect(h.peak.muscles!.detail!.quads).toBe(0);
  expect(h.peak).toEqual(timeline(rows, iso(57)).current);
  expect(h.current).toEqual(timeline([...after].reverse(), iso(128)).current);
  expect(timeline(after.slice(20), iso(128)).form.peak.size.chest).toBe(0);
  expect(timeline([], iso(128)).form.series).toHaveLength(0);
});
