import { expect, it } from 'vitest';
import { computeProgress } from '../../src/core/progression';
import type { Workout } from '../../src/core/types';
import { trainingWeek } from '../../src/ui/train/trainingWeek';

it('credits distinct local days, retains the streak during rest days and ends it after a missed week', () => {
  const sessions: Workout[] = ['2025-12-29', '2025-12-31', '2026-01-02', '2026-01-05', '2026-01-05', '2026-01-07']
    .map((day, i) => ({
      id: String(i), performedAt: day + 'T23:00:00-07:00', loggedAt: day + 'T23:00:00-07:00',
      category: 'walk', durationMin: i === 5 ? 2 : 30, source: { kind: 'manual' },
    }));
  const { rewards } = computeProgress(sessions);
  expect(trainingWeek(sessions, rewards, '2026-01-05T23:30:00-07:00')).toEqual({ count: 1, todayCredited: true, streak: 1 });
  expect(trainingWeek(sessions, rewards, '2026-01-08T12:00:00-07:00')).toEqual({ count: 1, todayCredited: false, streak: 1 });
  expect(trainingWeek(sessions, rewards, '2026-01-12T12:00:00-07:00')).toEqual({ count: 0, todayCredited: false, streak: 0 });
});
