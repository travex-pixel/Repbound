import { sportOf } from './model';
import type { Workout, ProgressState } from '../../core/types';
import { regionalShares } from '../../core/workouts/muscles';

const goals = [
  'Open training',
  'Arms & shoulders',
  'Chest',
  'Stronger back',
  'Lower body',
  'Lift best',
  'Run 5 km',
  'Court time',
  'Hybrid',
  'Consistency',
];
export function aspiration(id: number, rows: Workout[], now: ProgressState) {
  const label = goals[id] ?? goals[0];
  if (!id) return '';
  const bests = new Set(now.rewards.filter((r) => r.personalBests.length).map((r) => r.workoutId));
  const count = rows.filter((w) => {
    const s = regionalShares(w);
    switch (id) {
      case 1:
        return s.arms + s.biceps + s.triceps + s.shoulders >= 0.25;
      case 2:
        return s.chest >= 0.15;
      case 3:
        return s.back + s.lats + s.upperBack + s.traps >= 0.2;
      case 4:
        return w.category === 'strength' && s.quads + s.hamstrings + s.thighs + s.glutes >= 0.3;
      case 5:
        return bests.has(w.id);
      case 6:
        return w.category === 'run' && (w.distanceKm ?? 0) >= 5;
      case 7:
        return w.category === 'racket' || sportOf(w) === 'Basketball';
      default:
        return false;
    }
  }).length;
  if (id === 8) {
    const n = new Set(rows.map(sportOf)).size;
    return label + ' · ' + n + (n === 1 ? ' activity' : ' activities');
  }
  if (id === 9)
    return label + ' · ' + now.totals.activeDays + (now.totals.activeDays === 1 ? ' day' : ' days');
  return label + ' · ' + count + (count === 1 ? ' session' : ' sessions');
}
export function Goals({ id, choose }: { id: number; choose: (i: number) => void }) {
  return (
    <details className="sig-goals">
      <summary>My focus · {goals[id]}</summary>
      <p>Counts your matching sessions so far. Change focus or take a break whenever you like.</p>
      <div className="rb-parts">
        {goals.map((g, i) => (
          <button key={g} aria-pressed={id === i} onClick={() => choose(i)}>
            {g}
          </button>
        ))}
      </div>
    </details>
  );
}
