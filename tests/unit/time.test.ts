import { describe, expect, it } from 'vitest';
import { daysBetween, isoWeekKey, isValidIso, localDayKey } from '../../src/core/time';

describe('time helpers', () => {
  it('localDayKey uses the timestamp own offset', () => {
    expect(localDayKey('2026-12-09T23:30:00-05:00')).toBe('2026-12-09');
    expect(localDayKey('2026-12-09T00:10:00+10:00')).toBe('2026-12-09');
    expect(localDayKey('2026-12-09T23:59:00Z')).toBe('2026-12-09');
  });
  it('isoWeekKey follows ISO 8601 at year boundaries', () => {
    expect(isoWeekKey('2026-12-09T07:30:00+10:00')).toBe('2026-W50');
    expect(isoWeekKey('2021-01-03T10:00:00Z')).toBe('2020-W53'); // Sunday
    expect(isoWeekKey('2021-01-04T10:00:00Z')).toBe('2021-W01'); // Monday
    expect(isoWeekKey('2024-12-30T10:00:00Z')).toBe('2025-W01');
  });
  it('daysBetween counts local calendar days', () => {
    expect(daysBetween('2026-12-01T23:59:00+10:00', '2026-12-02T00:01:00+10:00')).toBe(1);
    expect(daysBetween('2026-12-09T08:00:00+10:00', '2026-12-09T20:00:00+10:00')).toBe(0);
    expect(daysBetween('2026-12-10T08:00:00Z', '2026-12-01T08:00:00Z')).toBe(-9);
    expect(daysBetween('2024-02-28T08:00:00Z', '2024-03-01T08:00:00Z')).toBe(2); // leap year
  });
  it('rejects malformed dates', () => {
    expect(isValidIso('2026-02-30T10:00:00Z')).toBe(false);
    expect(isValidIso('yesterday')).toBe(false);
    expect(() => localDayKey('nope')).toThrow();
  });
});
