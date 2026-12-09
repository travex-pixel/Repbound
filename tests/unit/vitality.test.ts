import { describe, expect, it } from 'vitest';
import { computeVitality } from '../../src/core/progression';
import type { Workout } from '../../src/core/types';

const w = (id: string, day: string, over: Partial<Workout> = {}): Workout => ({
  id, performedAt: `${day}T07:00:00+10:00`, loggedAt: `${day}T08:00:00+10:00`, category: 'run', durationMin: 30, rpe: 6, source: { kind: 'manual' }, ...over,
});
const now = (d: string) => `${d}T12:00:00+10:00`;

describe('computeVitality', () => {
  it('no activity at all is dormant, kindly', () => {
    const v = computeVitality([], now('2026-12-09'));
    expect(v.state).toBe('dormant');
    expect(v.daysSinceActivity).toBeNull();
    expect(v.message).toMatch(/Nothing is lost/);
  });
  it('energised right after training', () => {
    expect(computeVitality([w('a', '2026-12-09')], now('2026-12-09')).state).toBe('energised');
    expect(computeVitality([w('a', '2026-12-08')], now('2026-12-09')).state).toBe('energised');
  });
  it('rested after 2-4 days, with rest bonus', () => {
    const v = computeVitality([w('a', '2026-12-06')], now('2026-12-09'));
    expect(v.state).toBe('rested');
    expect(v.restBonus).toBeCloseTo(0.2);
    expect(computeVitality([w('a', '2026-12-07')], now('2026-12-09')).restBonus).toBeCloseTo(0.1);
  });
  it('restless at 5+ days, dormant at 21+ with rekindle pending', () => {
    expect(computeVitality([w('a', '2026-12-03')], now('2026-12-09')).state).toBe('restless');
    const v = computeVitality([w('a', '2026-11-01')], now('2026-12-09'));
    expect(v.state).toBe('dormant');
    expect(v.rekindleSessionsLeft).toBe(3);
    expect(v.restBonus).toBeCloseTo(0.2);
  });
  it('weary after heavy volume, and ignores future workouts', () => {
    const heavy = ['03', '04', '05', '06', '07', '08', '09'].map((d) => w('h' + d, `2026-12-${d}`, { category: 'strength', durationMin: 90, rpe: 9 }));
    expect(computeVitality(heavy, now('2026-12-09')).state).toBe('weary');
    expect(computeVitality([w('f', '2026-12-20')], now('2026-12-09')).state).toBe('dormant');
  });
  it('reports remaining rekindle sessions mid-comeback', () => {
    const ws = [w('a', '2026-10-01'), w('b', '2026-12-07')];
    expect(computeVitality(ws, now('2026-12-08')).rekindleSessionsLeft).toBe(2);
  });
  it('messages are never shaming', () => {
    for (const d of ['09', '07', '03']) expect(computeVitality([w('a', `2026-12-${d}`)], now('2026-12-09')).message).not.toMatch(/lazy|failed|missed|guilt|shame/i);
  });
});
