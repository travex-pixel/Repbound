import { RULES } from '../../core/progression/rules';
import { parseIso, weekKeyOfDayNumber } from '../../core/time';
import type { Workout, WorkoutReward } from '../../core/types';

/** Mirror the engine's credited local days without issuing rewards or persisting a streak. */
export function trainingWeek(workouts: Workout[], rewards: WorkoutReward[], now: string) {
  const today = parseIso(now)!;
  const credited = new Set(rewards.filter(r => r.effort > 0).map(r => r.workoutId));
  const weeks = new Map<string, Set<string>>();
  for (const workout of workouts) {
    if (!credited.has(workout.id)) continue;
    const day = parseIso(workout.performedAt);
    if (!day || day.ms > today.ms) continue;
    const key = weekKeyOfDayNumber(day.dayNumber);
    let days = weeks.get(key);
    if (!days) weeks.set(key, days = new Set());
    days.add(day.dayKey);
  }

  const target = RULES.mastery.weeklyBonusDays;
  const current = weeks.get(weekKeyOfDayNumber(today.dayNumber));
  const count = current?.size ?? 0;
  // An unfinished current week keeps the previous streak alive.
  let streak = count >= target ? 1 : 0;
  for (let day = today.dayNumber - 7; (weeks.get(weekKeyOfDayNumber(day))?.size ?? 0) >= target; day -= 7) {
    streak++;
  }
  return { count, todayCredited: current?.has(today.dayKey) ?? false, streak };
}
