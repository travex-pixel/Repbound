import type { BodyRegion, Workout } from '../types';
import { getExercise } from '../workouts/catalog';
import { RULES } from './rules';

const E = RULES.effort;

const round2 = (n: number) => Math.round(n * 100) / 100;
export { round2 };

/** Raw minutes after the sets floor (strength/bodyweight) and the pace guard (distance sports). */
export function rawMinutes(w: Workout): number {
  let m = w.durationMin;
  if ((w.category === 'strength' || w.category === 'bodyweight') && w.exercises?.length) {
    const sets = w.exercises.reduce((s, e) => s + e.sets, 0);
    m = Math.max(m, E.setMinutes * sets);
  }
  const pace = E.pace[w.category];
  if (pace && w.distanceKm && w.distanceKm > 0 && w.durationMin < E.paceGuardRatio * w.distanceKm * pace) {
    m = Math.max(m, w.distanceKm * pace);
  }
  return m;
}

/** Intensity multiplier from RPE (default 6 → 1.1). Walk and mobility cap RPE at 7. */
export function intensity(w: Workout): number {
  let rpe = Math.min(E.rpeMax, Math.max(E.rpeMin, w.rpe ?? E.rpeDefault));
  if (w.category === 'walk' || w.category === 'mobility') rpe = Math.min(rpe, E.rpeCapLight);
  return E.intensityBase + E.intensityPerRpe * rpe;
}

/** Diminishing returns inside one session. */
export function sessionCurve(m: number): number {
  if (m <= E.curveKnee) return m;
  return E.curveKnee + E.curveAsymptoteExtra * (1 - Math.exp(-(m - E.curveKnee) / E.curveTimeConstant));
}

export function categoryScale(c: Workout['category']): number {
  return E.categoryScale[c];
}

export interface BaseEffort {
  minutes: number;
  intensity: number;
  curve: number;
  scale: number;
  effort: number;
}

/** Effort before caps and bonuses. */
export function baseEffort(w: Workout): BaseEffort {
  const minutes = rawMinutes(w);
  const i = intensity(w);
  const curve = sessionCurve(minutes);
  const scale = categoryScale(w.category);
  return { minutes, intensity: i, curve, scale, effort: curve * i * scale };
}

/** Region of a session: explicit override, else derived from its exercises (mixed or unknown → full). */
export function workoutRegion(w: Workout): BodyRegion {
  if (w.region) return w.region;
  let upper = 0, lower = 0, other = 0;
  for (const e of w.exercises ?? []) {
    const r = getExercise(e.exerciseId)?.region;
    if (r === 'upper') upper += e.sets;
    else if (r === 'lower') lower += e.sets;
    else other += e.sets;
  }
  if (upper > 0 && lower === 0 && other === 0) return 'upper';
  if (lower > 0 && upper === 0 && other === 0) return 'lower';
  return 'full';
}

/** Share of a strength session counted as upper body: upper 1, lower 0, full/core 0.5. */
export function upperFraction(r: BodyRegion): number {
  return r === 'upper' ? 1 : r === 'lower' ? 0 : 0.5;
}
