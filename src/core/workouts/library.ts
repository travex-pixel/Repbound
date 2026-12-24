import { DETAIL, MUSCLE_GROUPS, type Target } from '../types';
export const equipment = [
  'Barbell',
  'Dumbbell',
  'Bodyweight',
  'Machine',
  'Cable',
  'Kettlebell',
  'Band',
  'Other',
] as const;
export const tracking = ['Weight', 'Reps', 'Assisted', 'Seconds', 'Metres'] as const;
export type Track = (typeof tracking)[number];
type Spec = [string, (typeof equipment)[number], Track, Target, Target?];
// Self-contained identity keeps historical splits independent of device preferences.
// Never write free text notes into the identity.
export const identity = (...spec: Spec) => 'move1:' + JSON.stringify(spec);
export function movement(id: string): Spec | undefined {
  if (typeof id !== 'string' || id.length > 512 || !id.startsWith('move1:')) return;
  try {
    const a = JSON.parse(id.slice(6));
    const targets: readonly Target[] = [...DETAIL, ...MUSCLE_GROUPS];
    if (
      Array.isArray(a) &&
      (a.length === 4 || a.length === 5) &&
      typeof a[0] === 'string' &&
      a[0].trim() &&
      a[0].length <= 56 &&
      equipment.includes(a[1]) &&
      tracking.includes(a[2]) &&
      targets.includes(a[3]) &&
      (a.length === 4 || (targets.includes(a[4]) && a[3] !== a[4]))
    )
      return a as Spec;
  } catch {}
}
const extra: Spec[] = [
  ['Hammer curl', 'Dumbbell', 'Weight', 'biceps', 'forearms'],
  ['Preacher curl', 'Machine', 'Weight', 'biceps'],
  ['Spider curl', 'Dumbbell', 'Weight', 'biceps'],
  ['Bayesian curl', 'Cable', 'Weight', 'biceps'],
  ['Rope pushdown', 'Cable', 'Weight', 'triceps'],
  ['Skull crusher', 'Barbell', 'Weight', 'triceps'],
  ['Overhead rope extension', 'Cable', 'Weight', 'triceps'],
  ['Reverse curl', 'Barbell', 'Weight', 'forearms', 'biceps'],
  ['Cable fly', 'Cable', 'Weight', 'chest', 'shoulders'],
  ['Pec deck', 'Machine', 'Weight', 'chest'],
  ['Chest press', 'Machine', 'Weight', 'chest', 'triceps'],
  ['Incline dumbbell press', 'Dumbbell', 'Weight', 'chest', 'shoulders'],
  ['Dumbbell shoulder press', 'Dumbbell', 'Weight', 'shoulders', 'triceps'],
  ['Arnold press', 'Dumbbell', 'Weight', 'shoulders', 'triceps'],
  ['Rear delt fly', 'Dumbbell', 'Weight', 'shoulders', 'upperBack'],
  ['Cable lateral raise', 'Cable', 'Weight', 'shoulders'],
  ['Shrug', 'Dumbbell', 'Weight', 'traps'],
  ['Seated cable row', 'Cable', 'Weight', 'upperBack', 'lats'],
  ['Straight arm pulldown', 'Cable', 'Weight', 'lats'],
  ['Assisted pull-up', 'Machine', 'Assisted', 'lats', 'biceps'],
  ['Assisted dip', 'Machine', 'Assisted', 'triceps', 'chest'],
  ['Band pull-apart', 'Band', 'Reps', 'upperBack', 'shoulders'],
  ['Band curl', 'Band', 'Reps', 'biceps'],
  ['Band walk', 'Band', 'Reps', 'glutes'],
  ['Hack squat', 'Machine', 'Weight', 'quads', 'glutes'],
  ['Leg extension', 'Machine', 'Weight', 'quads'],
  ['Bulgarian split squat', 'Dumbbell', 'Weight', 'quads', 'glutes'],
  ['Glute kickback', 'Cable', 'Weight', 'glutes'],
  ['Hip abduction', 'Machine', 'Weight', 'glutes'],
  ['Good morning', 'Barbell', 'Weight', 'hamstrings', 'glutes'],
  ['Sumo deadlift', 'Barbell', 'Weight', 'glutes', 'hamstrings'],
  ['Step-up', 'Dumbbell', 'Weight', 'quads', 'glutes'],
  ['Nordic curl', 'Bodyweight', 'Reps', 'hamstrings'],
  ['Turkish get-up', 'Kettlebell', 'Weight', 'core', 'shoulders'],
  ['Kettlebell clean', 'Kettlebell', 'Weight', 'glutes', 'shoulders'],
  ['Cable crunch', 'Cable', 'Weight', 'core'],
  ['Pallof press', 'Band', 'Reps', 'core'],
  ['Dead bug', 'Bodyweight', 'Reps', 'core'],
  ['Plank hold', 'Bodyweight', 'Seconds', 'core'],
  ['Wall sit', 'Bodyweight', 'Seconds', 'quads'],
  ['Dead hang', 'Bodyweight', 'Seconds', 'forearms', 'lats'],
  ['Sled push', 'Other', 'Metres', 'quads', 'glutes'],
  ['Suitcase carry', 'Kettlebell', 'Metres', 'core', 'forearms'],
];
export const additions = extra.map((a) => identity(...a));
export const aliases: Record<string, string> = {
  'bench-press': 'flat bench chest bp',
  'romanian-deadlift': 'rdl',
  'overhead-press': 'ohp military shoulder press',
  'bicep-curl': 'biceps curls',
  'tricep-extension': 'triceps',
  squat: 'squats barbell',
  'lat-pulldown': 'pull down',
  'pull-up': 'pullup',
  'push-up': 'pushup',
  'dumbbell-bench-press': 'db bench',
  'hip-thrust': 'hip thrusts',
};
