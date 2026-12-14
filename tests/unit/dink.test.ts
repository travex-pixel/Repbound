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
