// Which muscle groups a workout works, as shares that sum to 1. Pure data plus one pure function.
import type { BodyRegion, MuscleGroup, MuscleRecord, Workout } from '../types';
import { DETAIL,type Detail,type Target, MUSCLE_GROUPS } from '../types';
import { EXERCISES, getExercise } from './catalog';

type Weights = Partial<Record<MuscleGroup, number>>;

const normalise = (w: Weights): MuscleRecord => {
  const total = MUSCLE_GROUPS.reduce((s, g) => s + (w[g] ?? 0), 0);
  return Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, total > 0 ? (w[g] ?? 0) / total : 1 / MUSCLE_GROUPS.length])) as MuscleRecord;
};

// a arms (triceps, biceps), f forearms, s shoulders, c chest, b back, o core, g glutes, t thighs, l calves
const E = (a = 0, f = 0, s = 0, c = 0, b = 0, o = 0, g = 0, t = 0, l = 0): Weights => ({ arms: a, forearms: f, shoulders: s, chest: c, back: b, core: o, glutes: g, thighs: t, calves: l });

const EXERCISE_WEIGHTS: Record<string, Weights> = {
  'bench-press': E(.2, .05, .25, .5),
  'incline-press': E(.2, .05, .35, .4),
  'overhead-press': E(.25, .05, .55, .1, 0, .05),
  'row': E(.2, .1, .1, 0, .55, .05),
  'dumbbell-bench-press': E(.2, .05, .2, .5, 0, .05),
  'dumbbell-row': E(.2, .1, .1, 0, .55, .05),
  'lat-pulldown': E(.25, .1, .05, 0, .6),
  'bicep-curl': E(.85, .15),
  'tricep-extension': E(.9, .05, .05),
  'lateral-raise': E(0, .05, .9, 0, .05),
  'face-pull': E(.1, .05, .4, 0, .45),
  'squat': E(0, 0, 0, 0, 0, .1, .3, .5, .1),
  'goblet-squat': E(0, 0, 0, 0, 0, .15, .25, .5, .1),
  'front-squat': E(0, 0, 0, 0, 0, .2, .2, .55, .05),
  'deadlift': E(0, .1, 0, 0, .3, .15, .25, .2),
  'romanian-deadlift': E(0, .05, 0, 0, .25, .05, .35, .3),
  'leg-press': E(0, 0, 0, 0, 0, 0, .25, .6, .15),
  'leg-curl': E(0, 0, 0, 0, 0, 0, .1, .8, .1),
  'hip-thrust': E(0, 0, 0, 0, 0, .05, .7, .25),
  'calf-raise': E(0, 0, 0, 0, 0, 0, 0, 0, 1),
  'clean-and-press': E(.1, .05, .25, 0, .2, .1, .15, .15),
  'kettlebell-swing': E(0, .05, .05, 0, .2, .15, .35, .2),
  'farmers-carry': E(0, .3, .15, 0, .2, .2, .05, .1),
  'woodchop': E(.1, 0, .1, 0, .1, .7),
  'push-up': E(.2, 0, .25, .45, 0, .1),
  'pull-up': E(.3, .15, 0, 0, .5, .05),
  'chin-up': E(.4, .15, 0, 0, .4, .05),
  'dip': E(.35, .05, .25, .35),
  'inverted-row': E(.25, .1, 0, 0, .55, .1),
  'pike-push-up': E(.25, 0, .55, .15, 0, .05),
  'handstand-push-up': E(.25, 0, .55, .1, 0, .1),
  'muscle-up': E(.3, .1, .1, .1, .35, .05),
  'lunge': E(0, 0, 0, 0, 0, .1, .35, .45, .1),
  'bodyweight-squat': E(0, 0, 0, 0, 0, .1, .3, .5, .1),
  'glute-bridge': E(0, 0, 0, 0, 0, .05, .7, .25),
  'pistol-squat': E(0, 0, 0, 0, 0, .15, .25, .5, .1),
  'box-jump': E(0, 0, 0, 0, 0, .15, .25, .35, .25),
  'plank': E(0, 0, .15, .05, 0, .7, .1),
  'sit-up': E(0, 0, 0, 0, 0, .95, 0, .05),
  'leg-raise': E(0, 0, 0, 0, 0, .85, 0, .15),
  'l-sit': E(.15, 0, .15, 0, 0, .6, 0, .1),
  'burpee': E(.1, 0, .15, .15, 0, .15, .15, .2, .1),
  'mountain-climber': E(0, 0, .2, .1, 0, .35, .1, .2, .05),
};

const UPPER = E(.25, .05, .2, .2, .2, .1);
const LOWER = E(0, 0, 0, 0, 0, .15, .3, .4, .15);
const CORE = E(0, 0, .05, 0, .1, .8, .05);
const FULL = E(.12, .03, .1, .1, .1, .12, .15, .2, .08);

/** Defaults by category, with the workout's region override honoured where it is meaningful. */
const CATEGORY: Record<Workout['category'], Weights> = {
  strength: FULL,
  bodyweight: FULL,
  run: E(0, 0, 0, 0, 0, .15, .25, .35, .25),
  walk: E(0, 0, 0, 0, 0, .15, .3, .35, .2),
  cycle: E(0, 0, 0, 0, 0, .1, .25, .5, .15),
  swim: E(.1, 0, .25, .1, .3, .15, 0, .1),
  racket: E(.2, .1, .2, 0, .1, .15, 0, .15, .1),
  sport: E(.05, .05, .1, .05, .1, .15, .15, .2, .15),
  mobility: E(.05, .05, .15, .05, .15, .2, .15, .15, .05),
};
const REGION_AWARE = new Set<Workout['category']>(['strength', 'bodyweight', 'sport', 'mobility']);

const mix = (a: Weights, b: Weights, t: number): Weights => Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, (1 - t) * (a[g] ?? 0) + t * (b[g] ?? 0)]));

/** Default shares for a category (and optional region) when no exercise detail is available. */
export function categoryShares(category: Workout['category'], region?: BodyRegion): MuscleRecord {
  const base = CATEGORY[category] ?? FULL;
  if (!region || region === 'full' || !REGION_AWARE.has(category)) {
    return normalise(category === 'strength' || category === 'bodyweight' ? FULL : base);
  }
  const target = region === 'upper' ? UPPER : region === 'lower' ? LOWER : CORE;
  // strength and bodyweight take the region wholesale; sport and mobility only lean towards it
  return normalise(category === 'strength' || category === 'bodyweight' ? target : mix(base, target, 0.5));
}

/** Shares for one exercise id; unknown ids fall back to their category and region default. */
export function exerciseShares(exerciseId: string, fallbackCategory: Workout['category'] = 'strength', fallbackRegion?: BodyRegion): MuscleRecord {
  const a=movement(exerciseId)
  if(a){
   const w:Weights={[parent(a[3])]:a[4]?0.7:1}
   if(a[4])w[parent(a[4])]=(w[parent(a[4])]??0)+0.3
   return normalise(w)
  }
  const w = EXERCISE_WEIGHTS[exerciseId];
  if (w) return normalise(w);
  const def = getExercise(exerciseId);
  return categoryShares(def?.category ?? fallbackCategory, def?.region ?? fallbackRegion);
}

/** Every catalogue exercise id has a weight row (checked by the unit tests). */
export const CATALOGUE_IDS: readonly string[] = EXERCISES.map((e) => e.id);

/** Working volume of a set group: sets x reps with a modest, bounded load factor (1..1.5). Never raw kg. */
function volume(sets: number, reps: number, loadKg?: number): number {
  const s = Number.isFinite(sets) ? Math.max(0, sets) : 0;
  const r = Number.isFinite(reps) ? Math.max(1, reps) : 1;
  const load = loadKg && Number.isFinite(loadKg) && loadKg > 0 ? Math.min(1, loadKg / 100) : 0;
  return s * r * (1 + 0.5 * load);
}

export function validTargets(value: unknown): value is Target[] {
  return Array.isArray(value) && value.length > 0 && value.length <= MUSCLE_GROUPS.length+DETAIL.length &&
    new Set(value).size === value.length && value.every(key => MUSCLE_GROUPS.includes(key)||DETAIL.includes(key));
}

/** Split a workout across muscle groups. Result sums to 1. */
export function muscleShares(w: Workout): MuscleRecord {
  const lifting = w.category === 'strength' || w.category === 'bodyweight';
  const fallback = categoryShares(w.category, w.region);
  if (w.category === 'strength' && !w.exercises?.length && validTargets(w.targets)) {
    const weights:Weights={}
    for(const key of w.targets){
      const g=parent(key)
      weights[g]=(weights[g]??0)+1
    }
    return normalise(weights);
  }
  if (!lifting || !w.exercises?.length) return fallback;
  const acc: Record<string, number> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0]));
  let total = 0;
  for (const x of w.exercises) {
    const v = volume(x.sets, x.reps, x.loadKg);
    if (v <= 0) continue;
    const s = exerciseShares(x.exerciseId, w.category, w.region);
    for (const g of MUSCLE_GROUPS) acc[g] += v * s[g];
    total += v;
  }
  if (total <= 0) return fallback;
  return normalise(Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, acc[g] / total])));
}

import {movement} from './library';
export const parents: Record<Detail,MuscleGroup>={biceps:'arms',triceps:'arms',lats:'back',upperBack:'back',traps:'back',quads:'thighs',hamstrings:'thighs'}
export const parent=(g:Target):MuscleGroup=>DETAIL.includes(g as Detail)?parents[g as Detail]:g as MuscleGroup

// Partition only documented exercise work. Broad log entries remain broad.
export function regionalShares(w:Workout){
 const result=Object.fromEntries([...MUSCLE_GROUPS,...DETAIL].map(g=>[g,0])) as Record<Target,number>
 if(w.category==='strength'&&!w.exercises?.length&&validTargets(w.targets)){
   for(const g of w.targets)result[g]=1/w.targets.length
   return result
 }
 if(!w.exercises?.length||!['strength','bodyweight'].includes(w.category))return Object.assign(result,muscleShares(w))
 let total=0
 for(const x of w.exercises){
  const v=volume(x.sets,x.reps,x.loadKg)
  if(!(v>0))continue
  total+=v
  const info=movement(x.exerciseId)
  if(info){
    result[info[3]]+=v*(info[4]?0.7:1)
    if(info[4])result[info[4]]+=v*.3
    continue
  }
  const id=x.exerciseId, shares=exerciseShares(id,w.category,w.region)
  const part=(g:Detail,fraction=1)=>{
    const p=parents[g], amount=shares[p]*fraction
    result[g]+=amount*v
    result[p]-=amount*v
  }
  for(const g of MUSCLE_GROUPS)result[g]+=shares[g]*v
  if(!Object.hasOwn(EXERCISE_WEIGHTS,id))continue
  if(/row|chin-up|pull-up|pulldown|bicep|muscle-up/.test(id))part('biceps')
  else if(/press|push-up|dip|tricep/.test(id))part('triceps')
  if(/row|face-pull/.test(id)){part('upperBack',.6);part('lats',.25);part('traps',.15)}
  else if(/chin-up|pull-up|pulldown|muscle-up/.test(id)){part('lats',.8);part('upperBack',.2)}
  else if(/carry|deadlift|clean-and-press/.test(id)){part('traps',.6);part('upperBack',.4)}
  if(/squat|lunge|leg-press|box-jump/.test(id)){part('quads',.8);part('hamstrings',.2)}
  else if(/leg-curl|deadlift|hip-thrust|swing|glute-bridge/.test(id)){
    const q=id==='deadlift'?.25:0
    part('hamstrings',1-q);part('quads',q)
  }
 }
 if(!total)return Object.assign(result,muscleShares(w))
 for(const k of Object.keys(result) as Target[])result[k]=result[k]<1e-9?0:result[k]/total
 return result
}
