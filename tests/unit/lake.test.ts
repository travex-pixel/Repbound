import { it, expect } from 'vitest';
import { companions, readVisits, visitLake } from '../../src/core/character/visits';
import type { LakeVisits } from '../../src/core/types';

it('invites once on each local date, including after gaps and across the new year', () => {
  const first = visitLake(undefined, '2026-12-31T23:58:00+11:00', 'invite')!;
  expect(first).toEqual({ count: 1, active: 0, lastDay: '2026-12-31' });
  expect(visitLake(first, '2026-12-31T23:59:00+11:00', 'invite')).toBe(first);
  expect(visitLake(first, '2026-12-30T23:59:00-08:00', 'invite')).toBe(first);
  expect(visitLake(first, '2027-01-01T00:01:00+11:00', 'invite')?.count).toBe(2);
  expect(visitLake(first, '2027-02-17T22:00:00+11:00', 'invite')?.count).toBe(2);
});

it('only collected friends can appear and the full set remains selectable', () => {
  let log: LakeVisits | undefined;
  for (const [index] of companions.entries()) {
    const now = '2027-01-0' + (index + 1) + 'T12:00:00Z';
    expect(visitLake(log, now, index)).toBe(log);
    log = visitLake(log, now, 'invite');
    expect(log?.active).toBe(index);
  }
  const later = '2027-09-01T23:59:00Z';
  expect(visitLake(log, later, 'invite')).toBe(log);
  const solo = visitLake(log, later, null);
  expect(solo?.active).toBeNull();
  expect(visitLake(solo, later, 0)).toEqual({ ...log, active: 0 });
});

it('legacy saves need no repair, malformed selections keep the earned collection', () => {
  const repairs: string[] = [];
  const read = (v: unknown) => readVisits(v, (reason) => repairs.push(reason));
  expect(read(undefined)).toBeUndefined();
  expect(repairs).toHaveLength(0);
  const log = { count: 2, lastDay: '2027-01-20', active: 1 };
  expect(read(log)).toEqual(log);
  expect(read({ ...log, active: 2 })).toEqual({ ...log, active: null });
  expect(read({ ...log, count: 999 })).toBeUndefined();
  expect(read({ ...log, lastDay: '2027-02-31' })).toBeUndefined();
  expect(repairs).toHaveLength(3);
});
