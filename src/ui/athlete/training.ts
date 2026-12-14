import type { ProgressState, Workout } from '../../core/types';
import { sportOf, type Sport } from './model';

// Display-only training points. Allocate each session's credited effort once.
// Never infer speed, health, or recovery from minutes logged.
export const axes = ['Strength', 'Speed', 'Endurance', 'Skill'] as const;
export type Axis = (typeof axes)[number];
export const contribution: Record<Sport, Axis> = {
  Strength: 'Strength',
  Bodyweight: 'Strength',
  Sprints: 'Speed',
  Run: 'Endurance',
  Walk: 'Endurance',
  Swim: 'Endurance',
  Cycling: 'Endurance',
  Basketball: 'Skill',
  Golf: 'Skill',
  Badminton: 'Skill',
  Pickleball: 'Skill',
  'Other sport': 'Skill',
  'Racket sport': 'Skill',
  Mobility: 'Skill',
  Yoga: 'Skill',
};
export function training(rows: Workout[], progress: ProgressState) {
  const ledger = new Map(progress.rewards.map((r) => [r.workoutId, r.effort]));
  return axes.map((name) => {
    const sessions = rows.filter((w) => contribution[sportOf(w)] === name);
    const score = Math.round(sessions.reduce((sum, w) => sum + (ledger.get(w.id) ?? 0), 0));
    const sports = [...new Set(sessions.map(sportOf))];
    return { name, score, sports, count: sessions.length };
  });
}
export const milestones = [
  [1, 'First light', 'Amber flag'],
  [5, 'Trail finder', 'Teal flag'],
  [20, 'Lakeside regular', 'Gold flag'],
  [50, 'Long horizon', 'Silver crest'],
  [100, 'Century club', 'Sun crest'],
] as const;

export function reason(credit?: ProgressState['rewards'][number]) {
  if (!credit) return 'No credit recorded';
  const has = (kind: string) => credit.lines.some((line) => line.kind === kind);
  if (has('duplicate')) return 'Similar session already counted';
  if (has('too-short')) return 'Under 8 credited minutes';
  if (has('weekly-limit')) return 'Weekly practice limit';
  if (has('daily-limit')) return 'Daily practice limit';
  return '';
}
export function earned(w: Workout, credit?: ProgressState['rewards'][number]) {
  const note = reason(credit);
  return contribution[sportOf(w)] + ' +' + Math.round(credit?.effort ?? 0) + ' pts' + (note ? ' · ' + note : '');
}
