import { localDayKey, parseIso } from '../time';
import type { LakeVisits } from '../types';

// Stable collection order. One new companion per local calendar day. Missed days
// never reduce the collection. Only the latest visit date is retained.
export const companions = ['Ember', 'Pip', 'Mochi', 'Skye', 'Bamboo', 'Luna', 'Sol'] as const;
export const giftReady = (log: LakeVisits | undefined, day: string) =>
  !log || (log.count < companions.length && day > log.lastDay);

export function visitLake(log: LakeVisits | undefined, now: string, action: 'invite' | number | null) {
  if (action === 'invite') {
    const lastDay = localDayKey(now);
    if (!giftReady(log, lastDay)) return log;
    const active = log?.count ?? 0;
    return { count: active + 1, active, lastDay };
  }
  if (!log || action === log.active || !owns(action, log.count)) return log;
  return { ...log, active: action };
}
function owns(index: unknown, count: number) {
  return (
    index === null || (typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < count)
  );
}

export function readVisits(raw: unknown, fix: (reason: string) => void): LakeVisits | undefined {
  if (raw === undefined) return;
  const { count, lastDay, active } = (raw ?? {}) as Partial<LakeVisits>;
  if (
    typeof count !== 'number' ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > companions.length ||
    typeof lastDay !== 'string' ||
    lastDay.length !== 10 ||
    !parseIso(lastDay + 'T12:00:00Z')
  ) {
    fix('Invalid lake collection');
    return;
  }
  if (!owns(active, count)) {
    fix('Unknown companion unequipped');
    return { count, lastDay, active: null };
  }
  return { count, lastDay, active: active ?? null };
}
