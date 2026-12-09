import type { Hero, HeroDress, HeroLook, ItemDef, ProgressState } from '../types';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Everything the renderer needs. The renderer adds the base outfit: the stage outfit for 'gear',
 * appearance.wear for 'training', the reference outfit for 'minimal'.
 */
export function buildHeroLook(hero: Hero, progress: ProgressState, equipped: ItemDef[], opts: { dress?: HeroDress } = {}): HeroLook {
  const dress = opts.dress ?? 'gear';
  const weapon = dress === 'gear' ? equipped.find((i) => i.slot === 'weapon') : undefined;
  return {
    appearance: hero.appearance,
    morphology: progress.morphology,
    stage: progress.stage,
    archetypeId: progress.archetype.id,
    primaryFamily: progress.archetype.primary,
    palette: progress.archetype.id,
    layers: dress === 'gear' ? equipped.flatMap((i) => i.layers) : [],
    weaponKind: weapon?.weaponKind ?? 'fists',
    aura: dress === 'minimal' ? 0 : clamp01((progress.stage / 3) * 0.7 + (progress.attributes.mastery / 100) * 0.3),
    dress,
  };
}
