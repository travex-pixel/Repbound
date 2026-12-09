// Per-muscle-group physique. Pure and deterministic.
import type { Morphology, MuscleRecord, Physique } from '../types';
import { MUSCLE_GROUPS } from '../types';

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export function muscleRecord(fill: (g: (typeof MUSCLE_GROUPS)[number]) => number): MuscleRecord {
  return Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, clamp01(fill(g))])) as MuscleRecord;
}

/**
 * The physique to draw. Uses morphology.muscles when present; otherwise derives one from the
 * aggregate fields (progress computed before the physique model, hand-made looks, the Studio).
 */
export function muscleMorphOf(m: Morphology): Physique {
  if (m.muscles) return { size: muscleRecord((g) => m.muscles!.size[g]), definition: muscleRecord((g) => m.muscles!.definition[g]) };
  const legacy: MuscleRecord = {
    arms: m.armMass,
    forearms: 0.85 * m.armMass,
    shoulders: m.shoulderWidth,
    chest: m.chestMass,
    back: 0.5 * m.chestMass + 0.5 * m.shoulderWidth,
    core: 0.5 * m.posture + 0.3 * m.leanness + 0.2 * m.chestMass,
    glutes: 0.9 * m.legMass,
    thighs: m.legMass,
    calves: 0.7 * m.legMass + 0.3 * m.leanness,
  };
  const size = muscleRecord((g) => legacy[g]);
  return { size, definition: muscleRecord((g) => 0.6 * m.leanness + 0.4 * size[g]) };
}
