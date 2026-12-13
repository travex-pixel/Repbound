import { sportOf, type timeline } from './model';
import { nameOf } from './gym';

export type History = ReturnType<typeof timeline>;

// A reel is a view of the sorted, non-demo ledger. Rebuilding after a correction
// changes "first", too. Never cache awards, player data, dates or historical looks.
export function highlights({ rows, now }: History) {
  const credits = new Map(now.rewards.map((r) => [r.workoutId, r]));
  const seen = new Set<string>();
  let five = false;
  return rows
    .flatMap((workout, index) => {
      const credit = credits.get(workout.id);
      // A limit may reduce credit without cancelling a real session.
      if (!credit?.effort) return [];
      const sport = sportOf(workout);
      const titles: string[] = [];
      if (!seen.has(sport)) titles.push('First ' + sport.toLowerCase() + ' session');
      seen.add(sport);
      if (!five && sport === 'Run' && (workout.distanceKm ?? 0) >= 5) {
        titles.unshift('First run of 5 km or more');
        five = true;
      }
      for (const pb of credit.personalBests)
        titles.unshift(nameOf(pb.exerciseId) + ' · ' + pb.newBestKg + ' kg PB');
      return titles.length ? [{ workout, index, titles }] : [];
    })
    .reverse();
}

// Keep the calendar day the athlete selected, independent of the viewer's offset.
const formatDay = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
export function dayLabel(stamp: string) {
  return formatDay.format(new Date(stamp.slice(0, 10) + 'T12:00:00Z'));
}
