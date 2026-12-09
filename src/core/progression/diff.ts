import type { Attributes, FamilyRecord, Morphology, MuscleRecord, ProgressState, Stage, Unlock, WorkoutReward } from '../types';
import { ATTRIBUTES, FAMILIES, MUSCLE_GROUPS } from '../types';
import { muscleMorphOf } from '../character/physique';

const MORPH_KEYS = ['armMass', 'chestMass', 'legMass', 'shoulderWidth', 'leanness', 'posture'] as const;

export interface ProgressDiff {
  xpGained: number;
  levelsGained: number;
  newLevel: number;
  stageChanged: boolean;
  newStage: Stage;
  /** Change in displayed 0..100 ratings. */
  ratingDeltas: Attributes;
  attributeXpDeltas: Attributes;
  /** Change in lifetime family points. */
  familyDeltas: FamilyRecord;
  /** Change in the aggregate shape fields (per-group changes: muscleDelta). */
  morphologyDelta: Omit<Morphology, 'muscles'>;
  /** Change in per-group size, computed through muscleMorphOf so older progress compares too. */
  muscleDelta: MuscleRecord;
  archetypeChanged: boolean;
  newUnlocks: Unlock[];
  /** The newest reward that is new or changed relative to `before`; null when nothing changed. */
  reward: WorkoutReward | null;
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;

export function diffProgress(before: ProgressState, after: ProgressState): ProgressDiff {
  const ratingDeltas = {} as Attributes;
  const attributeXpDeltas = {} as Attributes;
  for (const a of ATTRIBUTES) {
    ratingDeltas[a] = r4(after.attributes[a] - before.attributes[a]);
    attributeXpDeltas[a] = r4(after.attributeXp[a] - before.attributeXp[a]);
  }
  const familyDeltas = {} as FamilyRecord;
  for (const f of FAMILIES) familyDeltas[f] = r4(after.familyPoints[f] - before.familyPoints[f]);
  const morphologyDelta = {} as Omit<Morphology, 'muscles'>;
  for (const k of MORPH_KEYS) morphologyDelta[k] = r4(after.morphology[k] - before.morphology[k]);
  const sizeBefore = muscleMorphOf(before.morphology).size;
  const sizeAfter = muscleMorphOf(after.morphology).size;
  const muscleDelta = {} as MuscleRecord;
  for (const g of MUSCLE_GROUPS) muscleDelta[g] = r4(sizeAfter[g] - sizeBefore[g]);

  const had = new Set(before.unlocks.map((u) => `${u.kind}:${u.id}`));
  const beforeRewards = new Map(before.rewards.map((r) => [r.workoutId, JSON.stringify(r)]));
  const changed = after.rewards.filter((r) => beforeRewards.get(r.workoutId) !== JSON.stringify(r));

  return {
    xpGained: after.forgeXp - before.forgeXp,
    levelsGained: after.level - before.level,
    newLevel: after.level,
    stageChanged: after.stage !== before.stage,
    newStage: after.stage,
    ratingDeltas,
    attributeXpDeltas,
    familyDeltas,
    morphologyDelta,
    muscleDelta,
    archetypeChanged: after.archetype.id !== before.archetype.id,
    newUnlocks: after.unlocks.filter((u) => !had.has(`${u.kind}:${u.id}`)),
    reward: changed.length ? changed[changed.length - 1] : null,
  };
}
