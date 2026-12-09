import type { Archetype, FamilyId, FamilyRecord, Stage } from '../types';
import { FAMILIES } from '../types';

export interface ArchetypeInfo {
  className: string;
  /** Stage titles, Novice → Ascendant. */
  titles: readonly [string, string, string, string];
}

export const ARCHETYPE_TABLE: Record<string, ArchetypeInfo> = {
  iron: { className: 'Ironclad', titles: ['Novice', 'Trained', 'Forged', 'Titan'] },
  gale: { className: 'Windrunner', titles: ['Novice', 'Runner', 'Windrunner', 'Stormblade'] },
  flow: { className: 'Lotus Adept', titles: ['Novice', 'Disciple', 'Kinetic Adept', 'Flow Master'] },
  'gale+iron': { className: 'Stormbreaker', titles: ['Novice', 'Brawler', 'Stormbreaker', 'Thunderborn'] },
  'flow+iron': { className: 'Iron Monk', titles: ['Novice', 'Initiate', 'Iron Monk', 'Mountain Sage'] },
  'flow+gale': { className: 'Bladedancer', titles: ['Novice', 'Skirmisher', 'Bladedancer', 'Tempest Dancer'] },
  balanced: { className: 'Wayfarer', titles: ['Novice', 'Wayfarer', 'Pathwarden', 'Paragon'] },
};

export function stageTitleFor(archetypeId: string, stage: Stage): string {
  return (ARCHETYPE_TABLE[archetypeId] ?? ARCHETYPE_TABLE.balanced).titles[stage];
}

export const PURE_THRESHOLD = 0.55;
export const BALANCED_THRESHOLD = 0.22;

/** Share → archetype. Ties break in family order iron, gale, flow. Hybrid id: the two family ids sorted alphabetically. */
export function deriveArchetype(share: FamilyRecord, stage: Stage = 0): Archetype {
  const order: FamilyId[] = [...FAMILIES].sort((a, b) => share[b] - share[a] || FAMILIES.indexOf(a) - FAMILIES.indexOf(b));
  const [primary, second, third] = order;
  let id: string;
  let kind: Archetype['kind'];
  let secondary: FamilyId | undefined;
  if (share[primary] >= PURE_THRESHOLD) {
    kind = 'pure';
    id = primary;
  } else if (share[third] >= BALANCED_THRESHOLD) {
    kind = 'balanced';
    id = 'balanced';
  } else {
    kind = 'hybrid';
    secondary = second;
    id = [primary, second].sort().join('+');
  }
  const a: Archetype = { kind, primary, id, className: ARCHETYPE_TABLE[id].className, stageTitle: stageTitleFor(id, stage) };
  if (secondary) a.secondary = secondary;
  return a;
}
