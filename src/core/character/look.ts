import type { Hero, HeroLook, ItemDef, ProgressState } from '../types';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Everything the renderer needs. The renderer adds the stage base outfit from stage + palette. */
export function buildHeroLook(hero: Hero, progress: ProgressState, equipped: ItemDef[]): HeroLook {
  const weapon = equipped.find((i) => i.slot === 'weapon');
  return {
    appearance: hero.appearance,
    morphology: progress.morphology,
    stage: progress.stage,
    archetypeId: progress.archetype.id,
    primaryFamily: progress.archetype.primary,
    palette: progress.archetype.id,
    layers: equipped.flatMap((i) => i.layers),
    weaponKind: weapon?.weaponKind ?? 'fists',
    aura: clamp01((progress.stage / 3) * 0.7 + (progress.attributes.mastery / 100) * 0.3),
  };
}
