import type { ActivityCategory, BodyRegion } from '../types';

export interface ExerciseDef {
  id: string;
  name: string;
  category: 'strength' | 'bodyweight';
  region: BodyRegion;
  bodyweight?: boolean;
}

type Row = [id: string, name: string, category: ExerciseDef['category'], region: BodyRegion];

const ROWS: Row[] = [
  ['bench-press', 'Bench press', 'strength', 'upper'],
  ['incline-press', 'Incline press', 'strength', 'upper'],
  ['overhead-press', 'Overhead press', 'strength', 'upper'],
  ['row', 'Barbell row', 'strength', 'upper'],
  ['dumbbell-bench-press', 'Dumbbell bench press', 'strength', 'upper'],
  ['dumbbell-row', 'Dumbbell row', 'strength', 'upper'],
  ['lat-pulldown', 'Lat pulldown', 'strength', 'upper'],
  ['bicep-curl', 'Bicep curl', 'strength', 'upper'],
  ['tricep-extension', 'Tricep extension', 'strength', 'upper'],
  ['lateral-raise', 'Lateral raise', 'strength', 'upper'],
  ['face-pull', 'Face pull', 'strength', 'upper'],
  ['squat', 'Back squat', 'strength', 'lower'],
  ['goblet-squat', 'Goblet squat', 'strength', 'lower'],
  ['front-squat', 'Front squat', 'strength', 'lower'],
  ['deadlift', 'Deadlift', 'strength', 'full'],
  ['romanian-deadlift', 'Romanian deadlift', 'strength', 'lower'],
  ['leg-press', 'Leg press', 'strength', 'lower'],
  ['leg-curl', 'Leg curl', 'strength', 'lower'],
  ['hip-thrust', 'Hip thrust', 'strength', 'lower'],
  ['calf-raise', 'Calf raise', 'strength', 'lower'],
  ['clean-and-press', 'Clean and press', 'strength', 'full'],
  ['kettlebell-swing', 'Kettlebell swing', 'strength', 'full'],
  ['farmers-carry', "Farmer's carry", 'strength', 'full'],
  ['woodchop', 'Cable woodchop', 'strength', 'core'],
  ['push-up', 'Push-up', 'bodyweight', 'upper'],
  ['pull-up', 'Pull-up', 'bodyweight', 'upper'],
  ['chin-up', 'Chin-up', 'bodyweight', 'upper'],
  ['dip', 'Dip', 'bodyweight', 'upper'],
  ['inverted-row', 'Inverted row', 'bodyweight', 'upper'],
  ['pike-push-up', 'Pike push-up', 'bodyweight', 'upper'],
  ['handstand-push-up', 'Handstand push-up', 'bodyweight', 'upper'],
  ['muscle-up', 'Muscle-up', 'bodyweight', 'upper'],
  ['lunge', 'Lunge', 'bodyweight', 'lower'],
  ['bodyweight-squat', 'Bodyweight squat', 'bodyweight', 'lower'],
  ['glute-bridge', 'Glute bridge', 'bodyweight', 'lower'],
  ['pistol-squat', 'Pistol squat', 'bodyweight', 'lower'],
  ['box-jump', 'Box jump', 'bodyweight', 'lower'],
  ['plank', 'Plank', 'bodyweight', 'core'],
  ['sit-up', 'Sit-up', 'bodyweight', 'core'],
  ['leg-raise', 'Leg raise', 'bodyweight', 'core'],
  ['l-sit', 'L-sit', 'bodyweight', 'core'],
  ['burpee', 'Burpee', 'bodyweight', 'full'],
  ['mountain-climber', 'Mountain climber', 'bodyweight', 'full'],
];

export const EXERCISES: ExerciseDef[] = ROWS.map(([id, name, category, region]) => ({
  id,
  name,
  category,
  region,
  ...(category === 'bodyweight' ? { bodyweight: true } : {}),
}));

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): ExerciseDef | undefined {
  return BY_ID.get(id);
}

export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  'strength', 'run', 'walk', 'cycle', 'swim', 'bodyweight', 'racket', 'sport', 'mobility',
];

export const BODY_REGIONS: readonly BodyRegion[] = ['upper', 'lower', 'full', 'core'];
