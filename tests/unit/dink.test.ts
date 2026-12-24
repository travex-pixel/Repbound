import { expect, it } from 'vitest';
import { advance, bounce, period, ready, tap, wall } from '../../src/ui/athlete/dink';
import { flight } from '../../src/render/athlete/dink';

it('scores one return at contact, even if a player taps twice after the bounce', () => {
  const serve = tap(ready, false);
  expect(tap(serve, false)).toBe(serve);
  const back = advance(serve, wall, false);
  const rise = advance(back, bounce, false);
  const hit = tap(rise, false);
  expect(tap(hit, false)).toBe(hit);
  expect(advance(hit, 0.99, false)).toMatchObject({ score: 0, phase: 'queued' });
  expect(advance(hit, 1, false)).toEqual({ score: 1, phase: 'out' });
  expect(advance(rise, 1.05, false)).toBe(rise);
});

it('early and late returns end a timed rally, practice can wait indefinitely', () => {
  const back = advance({ phase: 'out', score: 8 }, wall, false);
  expect(tap(back, false).phase).toBe('early');
  expect(tap(back, true)).toBe(back);
  const rising = advance(back, bounce, false);
  const miss = advance(rising, 1.08, false);
  expect(miss).toEqual({ phase: 'late', score: 8 });
  expect(tap(miss, false)).toEqual({ phase: 'out', score: 0 });
  expect(advance(rising, 50, true)).toBe(rising);
});

it('keeps the return playable as the rally speeds up and meets each contact point', () => {
  for (let score = 0; score < 100; score++) {
    expect(period(score)).toBeGreaterThan(900);
    expect(flight(0, score)).toEqual(flight(1, score));
    expect(flight(bounce, score)).toEqual({ x: 151, y: 142 });
    for (const t of [wall, bounce]) {
      const before = flight(t - 0.00001, score);
      const after = flight(t, score);
      expect(after.x).toBeCloseTo(before.x, 1);
      expect(after.y).toBeCloseTo(before.y, 1);
    }
  }
});

import { DinkClock } from '../../src/ui/athlete/dink';

it.each([30, 60, 90, 120, 0, -1])('uses the attempt instant, including stalls and jitter (%i Hz)', (hz) => {
  for (const [at, phase, gold] of [
    [1091.99, 'early', false],
    [1092, 'queued', false],
    [1092.01, 'queued', false],
    [1494.99, 'queued', false],
    [1495, 'queued', true],
    [1495.01, 'queued', true],
    [1559.99, 'queued', true],
    [1560, 'out', true],
    [1560.01, 'out', true],
    [1624.99, 'out', true],
    [1625, 'out', true],
    [1625.01, 'out', false],
    [1669.19, 'out', false],
    [1669.2, 'out', false],
    [1669.21, 'late', false],
    [5000, 'late', false],
  ] as const) {
    const c = new DinkClock();
    c.update(0, 'serve');
    for (let t = 0; t < at; t += hz === -1 ? [73, 12, 141][t % 3] : 1000 / hz) c.update(t);
    c.update(at, 'hit');
    expect(c.rally.phase).toBe(phase);
    c.update(Math.max(1560, at), 'hit');
    expect(c.perfect).toBe(gold);
    expect(c.rally.score).toBe(phase === 'early' || phase === 'late' ? 0 : 1);
  }
});
it('does not extend a window on spam, a pause or a dropped frame', () => {
  const c = new DinkClock();
  c.update(0, 'serve');
  for (let i = 1; i < 1700; i += 10) c.update(i, 'hit');
  expect(c.rally.phase).toBe('early');
  c.update(2000, 'serve');
  c.update(3800, 'pause');
  c.update(8000, 'resume');
  c.update(8100, 'hit');
  expect(c.rally.phase).toBe('late');
  c.update(8200, 'serve');
  c.update(9300, 'hit');
  c.update(9700, 'pause');
  c.update(15000, 'resume');
  c.update(15060);
  expect(c.rally.score).toBe(1);
  expect(c.perfect).toBe(false);
  expect(c.update(20000).map((e) => e.phase)).toEqual(['back', 'bounce', 'late']);
  expect(flight(1.07, 0).x).toBeLessThan(flight(1, 0).x);
});
it('carries active time through 1000 returns without drift or duplicate points', () => {
  const c = new DinkClock();
  c.update(0, 'serve');
  let time = 0;
  for (let i = 0; i < 1000; i++) {
    time += period(i);
    c.update(time - 65, 'hit');
    c.update(time - 1, 'hit');
    c.update(time + 113);
    expect(c.rally.score).toBe(i + 1);
    expect(c.perfect).toBe(true);
    expect(c.elapsed).toBeCloseTo(113);
  }
});
