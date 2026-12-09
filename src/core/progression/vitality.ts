import type { VitalityInfo, VitalityState, Workout } from '../types';
import { parseIso } from '../time';
import { RULES } from './rules';
import { baseEffort } from './effort';
import { replayLedger } from './engine';

const MESSAGES: Record<VitalityState, string> = {
  energised: 'Your hero is glowing from training. Savour it.',
  rested: 'Rested and ready. A good session now earns a rest bonus.',
  restless: 'Your hero is restless and itching to move. Whenever you are ready; nothing is lost.',
  dormant: 'Your hero sleeps by the hearth. One workout rekindles the forge, with a bonus. Nothing is lost.',
  weary: 'A big few days! Your hero would love a rest. Recovery is part of the forge.',
};

/** Care state at `nowIso`. Workouts after `nowIso` are ignored. Never shaming; rest is good. */
export function computeVitality(workouts: readonly Workout[], nowIso: string): VitalityInfo {
  const now = parseIso(nowIso);
  if (!now) throw new RangeError(`Not a valid ISO date-time: ${nowIso}`);
  const V = RULES.vitality;
  const past = workouts.filter((w) => {
    const p = parseIso(w.performedAt);
    return p !== null && p.ms <= now.ms;
  });
  const replay = replayLedger(past);

  let lastDayNumber: number | null = null;
  const recentDays = new Set<number>();
  let recentEffort = 0;
  const seen = new Set<string>();
  for (const w of past) {
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    const p = parseIso(w.performedAt)!;
    if (lastDayNumber === null || p.dayNumber > lastDayNumber) lastDayNumber = p.dayNumber;
    if (now.dayNumber - p.dayNumber < V.wearyWindowDays) {
      recentDays.add(p.dayNumber);
      recentEffort += baseEffort(w).effort;
    }
  }

  const days = lastDayNumber === null ? null : now.dayNumber - lastDayNumber;
  let state: VitalityState;
  if (days === null || days >= V.dormantDays) state = 'dormant';
  else if (days >= V.restlessDays) state = 'restless';
  else if (recentEffort >= V.wearyEffort || recentDays.size >= V.wearyActiveDays) state = 'weary';
  else if (days <= V.energisedMaxDays) state = 'energised';
  else state = 'rested';

  const restBonus = days === null ? 0 : Math.min(RULES.bonus.restMax, Math.max(0, days - 1) * RULES.bonus.restPerDay);
  const rekindleSessionsLeft = days !== null && days >= RULES.bonus.rekindleAfterDays ? RULES.bonus.rekindleSessions : replay.rekindleLeft;
  return { state, daysSinceActivity: days, restBonus, rekindleSessionsLeft, message: MESSAGES[state] };
}
