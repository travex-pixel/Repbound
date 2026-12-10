import { describe, expect, it } from 'vitest';
import {
  EFFORTS, MUSCLE_LABEL, dayLabel, hudName, effortForRpe, formatDelta, formatDuration, groupHistoryByDay, nextStageLevel, rewardLineWords,
  physiqueGains, rpeForEffort, statText, trialWords, vitalityView, whenToIso, workoutMoment,
} from '../../src/ui/format';
import type { Workout, WorkoutReward } from '../../src/core/types';

const NOW = '2026-12-09T14:30:00+10:00';
const w = (id: string, performedAt: string, over: Partial<Workout> = {}): Workout => ({
  id, performedAt, loggedAt: performedAt, category: 'run', durationMin: 30, source: { kind: 'manual' }, ...over,
});
const reward = (workoutId: string, xp: number, lines: WorkoutReward['lines'] = []): WorkoutReward => ({
  workoutId, effort: 1, xp, attributeXp: {} as never, familyPoints: {} as never, lines, personalBests: [],
});

it('identifies a date-only workout without inventing a time', () => {
  expect(workoutMoment('2024-02-29')).toBe('29 Feb 2024');
});

describe('effort mapping', () => {
  it('maps chips to the specified RPE', () => {
    expect(EFFORTS.map((e) => rpeForEffort(e.id))).toEqual([4, 6, 8, 9]);
  });
  it('maps any RPE back to the nearest chip; unset reads as moderate', () => {
    expect(effortForRpe(undefined)).toBe('moderate');
    expect(effortForRpe(3)).toBe('easy');
    expect(effortForRpe(7)).toBe('moderate');
    expect(effortForRpe(10)).toBe('max');
  });
});

describe('formatting', () => {
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(65)).toBe('1 h 05');
  });
  it('formats deltas and trial words', () => {
    expect(formatDelta(3.24)).toBe('+3.2');
    expect(formatDelta(-1)).toBe('−1');
    expect(formatDelta(0.01)).toBe('–');
    expect(trialWords(0.875)).toBe('Trial fights: won 7 of 8');
  });
  it('formats item stats', () => {
    expect(statText('hp', 12)).toBe('+12 HP');
    expect(statText('crit', 0.02)).toBe('+2% Crit');
  });
  it('knows the next stage level', () => {
    expect(nextStageLevel(0)).toBe(4);
    expect(nextStageLevel(3)).toBeNull();
  });
});

describe('when chips', () => {
  it('keeps now, goes back 3h today, and one day for yesterday', () => {
    expect(whenToIso(NOW, 'now')).toBe(NOW);
    expect(whenToIso(NOW, 'earlier')).toBe('2026-12-09T11:30:00+10:00');
    expect(whenToIso(NOW, 'yesterday')).toBe('2026-12-08T14:30:00+10:00');
  });
  it('never lets "earlier today" cross midnight', () => {
    expect(whenToIso('2026-12-09T01:10:00+10:00', 'earlier').slice(0, 10)).toBe('2026-12-09');
    expect(whenToIso('2026-12-01T09:00:00Z', 'yesterday')).toBe('2026-11-30T09:00:00Z');
  });
});

describe('history grouping', () => {
  it('groups by local day, newest first, with credited XP and plain-word notes', () => {
    const ws = [
      w('a', '2026-12-09T07:00:00+10:00'),
      w('b', '2026-12-08T18:00:00+10:00'),
      w('c', '2026-12-09T12:00:00+10:00'),
      w('d', '2026-12-01T09:00:00+10:00'),
    ];
    const rs = [
      reward('a', 100), reward('b', 50), reward('d', 0, [{ kind: 'duplicate', label: 'dup' }]),
      reward('c', 20, [{ kind: 'daily-limit', label: 'x', multiplier: 0.8 }, { kind: 'base', label: 'base' }]),
    ];
    const days = groupHistoryByDay(ws, rs, NOW);
    expect(days.map((d) => d.label)).toEqual(['Today', 'Yesterday', 'Tue 1 Dec']);
    expect(days[0].entries.map((e) => e.workout.id)).toEqual(['c', 'a']);
    expect(days[0].xp).toBe(120);
    expect(days[0].entries[0].notes).toEqual(["Rest is training too: 20% of this session's effort was held back by today's limit."]);
    expect(days[2].entries[0].notes[0]).toMatch(/duplicate/i);
  });
  it('shows zero credit for a workout with no reward row', () => {
    expect(groupHistoryByDay([w('x', NOW)], [], NOW)[0].entries[0].xp).toBe(0);
  });
  it('labels days', () => {
    expect(dayLabel('2026-12-09', NOW)).toBe('Today');
    expect(dayLabel('2026-12-08', NOW)).toBe('Yesterday');
    expect(dayLabel('2026-12-01', NOW)).toBe('Tue 1 Dec');
    expect(dayLabel('2020-12-01', NOW)).toBe('Tue 1 Dec 2020');
    expect(dayLabel('2025-12-31', '2026-01-01T00:15:00+10:00')).toBe('Yesterday');
  });
  it('speaks of a limit only when credit was cut, and says how much', () => {
    expect(rewardLineWords({ kind: 'daily-limit', label: 'x', multiplier: 1 })).toBeNull();
    expect(rewardLineWords({ kind: 'daily-limit', label: 'x' })).toBeNull();
    expect(rewardLineWords({ kind: 'daily-limit', label: 'x', multiplier: 0.35 })).toMatch(/65%.*today/);
    expect(rewardLineWords({ kind: 'daily-limit', label: 'x', multiplier: 0 })).toMatch(/Rest is training too.*no XP/);
    expect(rewardLineWords({ kind: 'weekly-limit', label: 'x', multiplier: 0.5 })).toMatch(/50%.*week/);
  });
  it('welcomes a hero with no sessions instead of calling them dormant', () => {
    expect(vitalityView('dormant', 'sleeps', 0)).toMatchObject({ word: 'Ready', cls: 'rested' });
    expect(vitalityView('dormant', 'sleeps', 3)).toEqual({ word: 'Dormant', message: 'sleeps', cls: 'dormant' });
  });
  it('hides routine lines', () => {
    expect(rewardLineWords({ kind: 'base', label: 'b' })).toBeNull();
    expect(rewardLineWords({ kind: 'too-short', label: 'b' })).toMatch(/short/);
  });
});

describe('loss lines', () => {
  it('speak for the opponent that actually won', async () => {
    const { lossLine } = await import('../../src/ui/arena/Arena');
    expect(lossLine('boss', 'Anvilheart, the Hollow Guardian', false)).toBe('Anvilheart is testing you. Train, and return.');
    expect(lossLine('friendly', 'Ash', false)).toMatch(/^Ash took this one/);
    expect(lossLine('friendly', 'Ash', false)).not.toMatch(/Anvilheart|testing you/);
    expect(lossLine('balanced', 'Ash', false)).toMatch(/equal footing/);
    expect(lossLine('friendly', 'Ash', true)).toMatch(/even match/i);
  });
});

describe('physiqueGains', () => {
  const zero = { arms: 0, forearms: 0, shoulders: 0, chest: 0, back: 0, core: 0, glutes: 0, thighs: 0, calves: 0 };
  it('names the groups a session built, largest first, at most three', () => {
    expect(physiqueGains({ ...zero, chest: 0.03, shoulders: 0.02, arms: 0.01, forearms: 0.005 })).toEqual(['chest', 'shoulders', 'arms']);
    expect(physiqueGains({ ...zero, thighs: 0.01 }).map((g) => MUSCLE_LABEL[g])).toEqual(['Thighs']);
  });
  it('says nothing when no group visibly changed', () => {
    expect(physiqueGains(zero)).toEqual([]);
    expect(physiqueGains({ ...zero, calves: 0.0005 })).toEqual([]);
  });
});

describe('hudName', () => {
  it('drops an epithet and keeps the tier', () => {
    expect(hudName('Anvilheart, the Hollow Guardian (Dormant)')).toBe('Anvilheart (Dormant)');
    expect(hudName('Anvilheart, the Hollow Guardian')).toBe('Anvilheart');
  });
  it('leaves plain names alone', () => {
    expect(hudName('Brann')).toBe('Brann');
    expect(hudName('Mara (rival)')).toBe('Mara (rival)');
  });
});
