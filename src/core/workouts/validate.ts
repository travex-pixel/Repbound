import { validTargets } from './muscles';
import type { ActivityCategory, BodyRegion, ExerciseSet, Workout, WorkoutSource } from '../types';
import { isValidIso } from '../time';
import { ACTIVITY_CATEGORIES, BODY_REGIONS } from './catalog';

export type ValidationResult = { ok: true; workout: Workout } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function range(errors: string[], label: string, v: unknown, lo: number, hi: number, unit = '', integer = false): v is number {
  if (!isNum(v)) {
    errors.push(`${label} must be a number.`);
    return false;
  }
  if (v < lo || v > hi || (integer && !Number.isInteger(v))) {
    errors.push(`${label} must be ${integer ? 'a whole number ' : ''}between ${lo} and ${hi}${unit}.`);
    return false;
  }
  return true;
}

/** Validate untrusted input and return a clean Workout (unknown fields dropped) or readable errors. */
export function validateWorkout(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(input)) return { ok: false, errors: ['A workout must be an object.'] };
  const w = input;

  if (typeof w.id !== 'string' || w.id.trim() === '') errors.push('Workout needs an id.');
  if (!isValidIso(w.performedAt)) errors.push('When you trained must be a valid date and time, e.g. 2026-12-09T07:30:00+10:00.');
  if (!isValidIso(w.loggedAt)) errors.push('The logged-at time must be a valid date and time.');
  if (typeof w.category !== 'string' || !(ACTIVITY_CATEGORIES as readonly string[]).includes(w.category)) {
    errors.push(`Category must be one of: ${ACTIVITY_CATEGORIES.join(', ')}.`);
  }
  range(errors, 'Duration', w.durationMin, 1, 600, ' minutes');
  if (w.rpe !== undefined) range(errors, 'Effort rating (RPE)', w.rpe, 1, 10);
  if (w.distanceKm !== undefined) range(errors, 'Distance', w.distanceKm, 0, 300, ' km');
  if (w.title !== undefined && (typeof w.title !== 'string' || w.title.length > 80)) errors.push('Title must be text of at most 80 characters.');
  if (w.notes !== undefined && (typeof w.notes !== 'string' || w.notes.length > 2000)) errors.push('Notes must be text of at most 2000 characters.');
  if (w.targets !== undefined && (w.category !== 'strength' || !validTargets(w.targets) || (Array.isArray(w.exercises) && w.exercises.length))) errors.push('Invalid strength targets');
  if (w.region !== undefined && !(BODY_REGIONS as readonly string[]).includes(w.region as string)) {
    errors.push(`Region must be one of: ${BODY_REGIONS.join(', ')}.`);
  }
  if (w.templateId !== undefined && typeof w.templateId !== 'string') errors.push('Template id must be text.');

  let source: WorkoutSource = { kind: 'manual' };
  if (w.source !== undefined) {
    const s = w.source;
    if (isObj(s) && (s.kind === 'manual' || s.kind === 'demo')) source = { kind: s.kind };
    else if (isObj(s) && s.kind === 'external' && typeof s.provider === 'string' && typeof s.externalId === 'string') {
      source = { kind: 'external', provider: s.provider, externalId: s.externalId, verified: s.verified === true };
    } else errors.push('Source must be manual, demo or external (with provider and externalId).');
  }

  let exercises: ExerciseSet[] | undefined;
  if (w.exercises !== undefined) {
    if (!Array.isArray(w.exercises)) errors.push('Exercises must be a list.');
    else {
      exercises = [];
      w.exercises.forEach((raw, i) => {
        const n = i + 1;
        if (!isObj(raw) || typeof raw.exerciseId !== 'string' || raw.exerciseId === '') {
          errors.push(`Exercise ${n} needs an exercise id.`);
          return;
        }
        const okSets = range(errors, `Exercise ${n} sets`, raw.sets, 1, 20, '', true);
        const okReps = range(errors, `Exercise ${n} reps`, raw.reps, 1, 100, '', true);
        let loadKg: number | undefined;
        if (raw.loadKg !== undefined && range(errors, `Exercise ${n} load`, raw.loadKg, 0, 500, ' kg')) loadKg = raw.loadKg as number;
        if (okSets && okReps) {
          const detail:Partial<ExerciseSet>={};
          if(raw.note!==undefined){
           if(typeof raw.note==='string'&&raw.note.length<=400)detail.note=raw.note;
           else errors.push('Use up to 400 characters per exercise note.');
          }
          for(const key of ['seconds','metres','assistanceKg'] as const)
            if(raw[key]!==undefined&&range(errors,key,raw[key],key==='assistanceKg'?0:1,key==='assistanceKg'?500:100000,'',key!=='assistanceKg'))detail[key]=raw[key] as number;
          if(raw.assistanceKg!==undefined&&raw.loadKg!==undefined)errors.push('Assistance cannot be lifted weight.');
          exercises!.push({ ...detail, exerciseId: raw.exerciseId, sets: raw.sets as number, reps: raw.reps as number, ...(loadKg !== undefined ? { loadKg } : {}) });
        }
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  const workout: Workout = {
    id: (w.id as string).trim(),
    performedAt: w.performedAt as string,
    loggedAt: w.loggedAt as string,
    category: w.category as ActivityCategory,
    durationMin: w.durationMin as number,
    source,
  };
  if (w.title !== undefined) workout.title = w.title as string;
  if (w.rpe !== undefined) workout.rpe = w.rpe as number;
  if (w.distanceKm !== undefined) workout.distanceKm = w.distanceKm as number;
  if (exercises) workout.exercises = exercises;
  if (validTargets(w.targets)) workout.targets = [...w.targets];
  if (w.region !== undefined) workout.region = w.region as BodyRegion;
  if (w.notes !== undefined) workout.notes = w.notes as string;
  if (w.templateId !== undefined) workout.templateId = w.templateId as string;
  return { ok: true, workout };
}

/**
 * Whether a workout may enter an account's authoritative ledger. Demonstration workouts never do,
 * whatever slot they sit in (an exported demo save imported as the player keeps its demo sources).
 */
export function isUploadableWorkout(w: { source?: { kind?: unknown } } | null | undefined): boolean {
  const kind = w?.source?.kind;
  return kind === undefined || kind === 'manual';
}
