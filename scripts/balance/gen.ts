// Deterministic training-profile generators for the balance lab. Pure: (profile, days) -> workouts.
// Day 0 is a Monday (2026-01-05). No Math.random, no Date.now.
import type { ActivityCategory, ExerciseSet, Workout } from '../../src/core/types';

export const START_MS = Date.UTC(2026, 0, 5);
const DAY = 86_400_000;

export function isoAt(day: number, hour: number, minute = 0): string {
  const d = new Date(START_MS + day * DAY + (hour * 60 + minute) * 60_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:00Z`;
}

type Body = Omit<Workout, 'id' | 'performedAt' | 'loggedAt' | 'source'>;

class Ledger {
  readonly out: Workout[] = [];
  constructor(private readonly tag: string) {}
  add(day: number, hour: number, minute: number, b: Body): void {
    const at = isoAt(day, hour, minute);
    this.out.push({ ...b, id: `${this.tag}-${this.out.length + 1}`, performedAt: at, loggedAt: at, source: { kind: 'manual' } });
  }
}

const ex = (exerciseId: string, sets: number, reps: number, loadKg?: number): ExerciseSet =>
  loadKg === undefined ? { exerciseId, sets, reps } : { exerciseId, sets, reps, loadKg };
const r25 = (kg: number) => Math.round(kg / 2.5) * 2.5;

/** A small deterministic hash-noise in [0,1) so profiles are not perfectly regular. */
export function noise(a: number, b = 0): number {
  let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export type TrainingProfileId =
  | 'beginner' | 'athlete' | 'bodybuilder' | 'runner' | 'racket' | 'bodyweight' | 'hybrid'
  | 'gale-iron' | 'flow-iron' | 'flow-gale' | 'returner' | 'recovery' | 'steady4' | 'steady3' | 'excessive' | 'spammer' | 'duplicates';

export const TRAINING_PROFILES: { id: TrainingProfileId; label: string }[] = [
  { id: 'beginner', label: 'Beginner 3x45/wk' },
  { id: 'athlete', label: 'Strength athlete 6x60/wk' },
  { id: 'bodybuilder', label: 'Bodybuilder PPL 6x75/wk' },
  { id: 'runner', label: 'Distance runner 5x/wk' },
  { id: 'racket', label: 'Racket player 3x/wk' },
  { id: 'bodyweight', label: 'Bodyweight athlete 4x/wk' },
  { id: 'hybrid', label: 'Balanced hybrid 6x/wk' },
  { id: 'gale-iron', label: 'Gale+iron hybrid: 3 lifts, 3 runs' },
  { id: 'flow-iron', label: 'Flow+iron hybrid: 3 lifts, 3 calisthenics/yoga' },
  { id: 'flow-gale', label: 'Flow+gale hybrid: 3 runs, 3 yoga/calisthenics' },
  { id: 'returner', label: 'Inconsistent returner' },
  { id: 'recovery', label: 'Recovery weeks 4x60, every 4th rests' },
  { id: 'steady4', label: 'Steady 4x60 every week (control)' },
  { id: 'steady3', label: 'Steady 3x60 every week (same total volume as recovery weeks)' },
  { id: 'excessive', label: 'Excessive 2x150/day' },
  { id: 'spammer', label: 'Trivial spammer 10x5min/day' },
  { id: 'duplicates', label: 'Athlete, every session logged 3x' },
];

function lift(l: Ledger, day: number, hour: number, kind: 'push' | 'pull' | 'legs' | 'full', minutes: number, rpe: number, prog: number): void {
  const k = 1 + 0.5 * prog;
  const sets: Record<string, ExerciseSet[]> = {
    push: [ex('bench-press', 4, 6, r25(60 * k)), ex('overhead-press', 3, 8, r25(35 * k)), ex('dip', 3, 10)],
    pull: [ex('row', 4, 8, r25(55 * k)), ex('lat-pulldown', 3, 10, r25(45 * k)), ex('chin-up', 3, 8)],
    legs: [ex('squat', 4, 6, r25(80 * k)), ex('romanian-deadlift', 3, 8, r25(70 * k)), ex('leg-press', 3, 10, r25(120 * k))],
    full: [ex('squat', 3, 8, r25(50 * k)), ex('dumbbell-bench-press', 3, 10, r25(16 * k)), ex('dumbbell-row', 3, 10, r25(16 * k))],
  };
  const region = kind === 'push' || kind === 'pull' ? 'upper' : kind === 'legs' ? 'lower' : 'full';
  l.add(day, hour, 0, { category: 'strength', title: kind, durationMin: minutes, rpe, region, exercises: sets[kind] });
}

/** Generate `days` days (day 0 .. days-1) for a profile. */
export function generate(id: TrainingProfileId, days: number): Workout[] {
  const l = new Ledger(id);
  for (let d = 0; d < days; d++) {
    const wd = d % 7; // 0 = Monday
    const week = Math.floor(d / 7);
    const prog = Math.min(1, d / 365);
    const miss = noise(d, 7) < 0.06; // life happens, ~6% of planned sessions
    switch (id) {
      case 'beginner':
        if ((wd === 0 || wd === 2 || wd === 4) && !miss) lift(l, d, 18, 'full', 45, 6, prog);
        break;
      case 'athlete':
        if (wd < 6 && !miss) lift(l, d, 7, (['push', 'pull', 'legs', 'push', 'pull', 'legs'] as const)[wd], 60, 7.5, prog);
        break;
      case 'bodybuilder':
        if (wd !== 6 && !(wd === 5 && noise(d, 3) < 0.5) && !miss) {
          const kind = (['push', 'pull', 'legs', 'push', 'pull', 'legs'] as const)[wd];
          lift(l, d, 17, kind, 75, 8, prog);
        }
        break;
      case 'runner': {
        if (wd === 1 || wd === 3 || wd === 5) {
          if (!miss) { const km = 6 + 4 * prog + noise(d) * 2; l.add(d, 6, 30, { category: 'run', title: 'Easy run', distanceKm: Math.round(km * 10) / 10, durationMin: Math.round(km * 5.8), rpe: 6 }); }
        } else if (wd === 2 && !miss) {
          const km = 8; l.add(d, 6, 30, { category: 'run', title: 'Tempo', distanceKm: km, durationMin: Math.round(km * 5.2), rpe: 8 });
        } else if (wd === 6 && !miss) {
          const km = 14 + 8 * prog; l.add(d, 7, 0, { category: 'run', title: 'Long run', distanceKm: Math.round(km * 10) / 10, durationMin: Math.round(km * 6), rpe: 6.5 });
        }
        break;
      }
      case 'racket':
        if ((wd === 1 || wd === 3 || wd === 5) && !miss) l.add(d, 19, 0, { category: 'racket', title: 'Tennis', durationMin: 60, rpe: 6.5 });
        break;
      case 'bodyweight':
        if ((wd === 0 || wd === 1 || wd === 3 || wd === 4) && !miss) {
          const reps = Math.round(6 + 10 * prog);
          l.add(d, 18, 0, { category: 'bodyweight', title: 'Calisthenics', durationMin: 45, rpe: 7, region: 'full',
            exercises: [ex('dip', 4, reps), ex('chin-up', 4, Math.max(3, Math.round(reps / 2))), ex('bodyweight-squat', 3, 15), ex('plank', 3, 1)] });
        }
        break;
      case 'hybrid':
        if (!miss) {
          if (wd === 0 || wd === 5) lift(l, d, 7, wd === 0 ? 'legs' : 'push', 50, 7, prog);
          else if (wd === 1 || wd === 3) l.add(d, 7, 0, { category: 'run', title: 'Run', distanceKm: 7, durationMin: 42, rpe: 6.5 });
          else if (wd === 2) l.add(d, 18, 0, { category: 'mobility', title: 'Yoga', durationMin: 60, rpe: 6 });
          else if (wd === 4) l.add(d, 9, 0, { category: 'bodyweight', title: 'Calisthenics', durationMin: 60, rpe: 7, region: 'full', exercises: [ex('dip', 4, 10), ex('chin-up', 4, 6), ex('lunge', 3, 12)] });
        }
        break;
      case 'gale-iron':
        if (!miss) {
          if (wd === 0 || wd === 3) lift(l, d, 7, wd === 0 ? 'legs' : 'push', 52, 6.5, prog);
          else if (wd === 1 || wd === 4 || wd === 5) l.add(d, 7, 0, { category: 'run', title: 'Run', distanceKm: 8, durationMin: 46, rpe: 7 });
        }
        break;
      case 'flow-iron':
        if (!miss) {
          if (wd === 0 || wd === 3) lift(l, d, 7, wd === 0 ? 'legs' : 'push', 45, 6.5, prog);
          else if (wd === 1 || wd === 4) l.add(d, 18, 0, { category: 'bodyweight', title: 'Calisthenics', durationMin: 60, rpe: 7, region: 'full', exercises: [ex('dip', 4, 10), ex('chin-up', 4, 6), ex('lunge', 3, 12)] });
          else if (wd === 2 || wd === 5) l.add(d, 18, 0, { category: 'mobility', title: 'Yoga', durationMin: 75, rpe: 7 });
        }
        break;
      case 'flow-gale':
        if (!miss) {
          if (wd === 0 || wd === 3) l.add(d, 7, 0, { category: 'run', title: 'Run', distanceKm: 8, durationMin: 46, rpe: 7 });
          else if (wd === 1 || wd === 4) l.add(d, 18, 0, { category: 'bodyweight', title: 'Calisthenics', durationMin: 60, rpe: 7, region: 'full', exercises: [ex('dip', 4, 10), ex('chin-up', 4, 6), ex('lunge', 3, 12)] });
          else if (wd === 2 || wd === 5) l.add(d, 18, 0, { category: 'mobility', title: 'Yoga', durationMin: 75, rpe: 7 });
        }
        break;
      case 'returner': {
        // 8 weeks on (3x45), 12 weeks off, repeating.
        const cycle = week % 20;
        if (cycle < 8 && (wd === 0 || wd === 2 || wd === 4)) lift(l, d, 18, 'full', 45, 6, prog);
        break;
      }
      case 'recovery':
        if (week % 4 !== 3 && (wd === 0 || wd === 1 || wd === 3 || wd === 4) && !miss) lift(l, d, 7, (['push', 'pull', 'legs', 'full'] as const)[[0, 1, 3, 4].indexOf(wd)], 60, 7, prog);
        break;
      case 'steady4':
        if ((wd === 0 || wd === 1 || wd === 3 || wd === 4) && !miss) lift(l, d, 7, (['push', 'pull', 'legs', 'full'] as const)[[0, 1, 3, 4].indexOf(wd)], 60, 7, prog);
        break;
      case 'steady3':
        if ((wd === 0 || wd === 2 || wd === 4) && !miss) lift(l, d, 7, (['push', 'pull', 'legs'] as const)[wd / 2], 60, 7, prog);
        break;
      case 'excessive':
        lift(l, d, 6, 'full', 150, 9, prog);
        lift(l, d, 17, 'legs', 150, 9, prog);
        break;
      case 'spammer':
        for (let i = 0; i < 10; i++) l.add(d, 8 + i, 0, { category: 'bodyweight', title: 'Quick set', durationMin: 5, rpe: 8, region: 'full', exercises: [ex('burpee', 1, 10)] });
        break;
      case 'duplicates':
        if (wd < 6 && !miss) {
          const kind = (['push', 'pull', 'legs', 'push', 'pull', 'legs'] as const)[wd];
          lift(l, d, 7, kind, 60, 7.5, prog);
          lift(l, d, 7, kind, 60, 7.5, prog); // same timestamp, same duration
          l.add(d, 7, 4, { category: 'strength', title: kind, durationMin: 62, rpe: 7.5, region: 'upper', exercises: [] });
        }
        break;
    }
  }
  return l.out;
}

export const STAGE_LEVEL = [1, 4, 12, 25];
export type { ActivityCategory };
