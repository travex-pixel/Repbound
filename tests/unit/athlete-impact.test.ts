import { expect, it } from 'vitest';
import type { Workout, Target } from '../../src/core/types';
import { computeProgress } from '../../src/core/progression';
import { replayLedger } from '../../src/core/progression/engine';
import { illustration, routes, examples } from '../../src/ui/athlete/illustration';
import { impact, timeline } from '../../src/ui/athlete/model';

function session(day: number, ...targets: Target[]): Workout {
  const when = new Date(Date.UTC(2026, 11, 14 + day, 10)).toISOString();
  return {
    id: 'w' + day,
    category: 'strength',
    targets,
    durationMin: 75,
    rpe: 9,
    loggedAt: when,
    performedAt: when,
    source: { kind: 'manual' },
  };
}
it('keeps the original ledger unchanged and reveals only the group budget actually banked', () => {
  const days = [session(0, 'chest'), session(1, 'chest'), session(2, 'chest', 'triceps')];
  const result = timeline(days);
  expect(result.now).toEqual(computeProgress(days));
  expect(replayLedger(days).regions).toBeUndefined();
  expect(impact(result.regions.get('w2'))).toEqual([{ region: 'triceps', share: 1 }]);
  expect(impact(timeline(days.slice(2)).regions.get('w2')).map((x) => x.share)).toEqual([0.5, 0.5]);
  expect(timeline([...days].reverse()).regions).toEqual(result.regions);
});
it('does not highlight duplicates or uncredited short workouts and preserves uncertain older regions', () => {
  const w = session(0, 'arms');
  const result = timeline([w, { ...w, id: 'z-copy' }, { ...session(1, 'quads'), durationMin: 1 }]);
  expect([...result.regions.keys()]).toEqual(['w0']);
  expect(impact(result.regions.get('w0'))).toEqual([{ region: 'arms', share: 1 }]);
  expect(impact(result.regions.get('w1'))).toEqual([]);
});
it('keeps late-week muscle contributions separate from the weekly score limit', () => {
  const days = [...Array.from({ length: 5 }, (_, i) => session(i, 'chest')), session(5, 'calves')];
  const { now, regions } = timeline(days);
  expect(now.rewards.at(-1)?.effort).toBe(0);
  expect(regions.get('w5')?.calves).toBeGreaterThan(0);
  expect(regions.has('w4')).toBe(false);
});
it('shows five distinct examples at every checkpoint without training the other half equally', () => {
  for (const n of examples) {
    const samples = routes.map((r) => illustration(r, n).muscles!);
    expect(new Set(samples.map((m) => JSON.stringify(m.size))).size).toBe(5);
    const [arms, back, legs, run, hybrid] = samples;
    expect(arms.size.thighs).toBe(0);
    expect(back.size.back).toBeGreaterThan(arms.size.back);
    expect(legs.size.arms).toBe(0);
    expect(legs.size.thighs).toBeGreaterThan(run.size.thighs);
    expect(hybrid.size.arms).toBeGreaterThan(0);
    expect(hybrid.size.thighs).toBeGreaterThan(0);
  }
});
