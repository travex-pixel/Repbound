// Build combat heroes from training profiles: real progression -> real combat stats -> real items.
import type { CombatantSpec, ItemDef, ItemRarity, Loadout, ProgressState, Tactic, EquipSlot, FamilyId } from '../../src/core/types';
import { EQUIP_SLOTS } from '../../src/core/types';
import { computeProgress, levelForXp } from '../../src/core/progression';
import { allItems, itemUnlocksFor, validateLoadout } from '../../src/core/items';
import { heroCombatStats, heroCombatant } from '../../src/core/combat/stats';
import { generate, START_MS, type TrainingProfileId } from './gen';

const RANK: Record<ItemRarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
const statScore = (it: ItemDef) => Object.values(it.stats).reduce((s, v) => s + (v ?? 0), 0);

function bestPerSlot(items: ItemDef[]): ItemDef[] {
  const best = new Map<EquipSlot, ItemDef>();
  for (const it of items) {
    const cur = best.get(it.slot);
    if (!cur || RANK[it.rarity] > RANK[cur.rarity] || (RANK[it.rarity] === RANK[cur.rarity] && statScore(it) > statScore(cur))) best.set(it.slot, it);
  }
  return EQUIP_SLOTS.map((s) => best.get(s)).filter((x): x is ItemDef => !!x);
}

/** Best owned item per slot from starters + level and family-tier unlocks (boss drops excluded). */
export function earnedItems(progress: Pick<ProgressState, 'level' | 'familyTier'>): ItemDef[] {
  const ids = new Set(itemUnlocksFor(progress));
  return bestPerSlot(allItems().filter((i) => i.unlock.kind === 'starter' || ids.has(i.id)));
}

export const starterSet = (): ItemDef[] => allItems().filter((i) => i.unlock.kind === 'starter');
/** Best-in-slot across the whole catalogue (boss drops included). */
export const bestInSlot = (): ItemDef[] => bestPerSlot(allItems());

const ACTIVES: Record<FamilyId, string[]> = { iron: ['ember-cleave', 'bulwark'], gale: ['gale-step', 'second-wind'], flow: ['riposte', 'centred-mind'] };
const SIG: Record<FamilyId, string> = { iron: 'forgefall', gale: 'tempest-rush', flow: 'lotus-cascade' };

/** A sensible loadout for a family order (primary first). Pure: both abilities from the primary family. Hybrid: the active of each of its two families. */
export function loadoutFor(order: FamilyId[], pure: boolean, tactic: Tactic): Loadout {
  const [p, s] = order;
  // Iron+flow takes Riposte and Bulwark: Ember Cleave plus Riposte is two actives with no defence and loses to everything.
  if (!pure && [p, s].every((f) => f === 'iron' || f === 'flow')) return { abilities: ['riposte', 'bulwark'], signature: SIG.flow, tactic };
  const abilities = pure ? [...ACTIVES[p]] : [ACTIVES[p][0], ACTIVES[s][0]];
  return { abilities, signature: SIG[p], tactic };
}

export function familyOrder(share: ProgressState['familyShare']): FamilyId[] {
  return (['iron', 'gale', 'flow'] as FamilyId[]).sort((a, b) => share[b] - share[a]);
}

export interface Hero {
  label: string;
  profile: string;
  level: number;
  progress: ProgressState;
  items: ItemDef[];
}

export function specFor(h: Pick<Hero, 'progress' | 'items' | 'label'>, tactic: Tactic, id = 'hero', items: readonly ItemDef[] = h.items): CombatantSpec {
  const pr = h.progress;
  const loadout = validateLoadout(loadoutFor(familyOrder(pr.familyShare), pr.archetype.kind === 'pure', tactic), pr);
  const weapon = items.find((i) => i.slot === 'weapon');
  return heroCombatant({ id, name: h.label, stats: heroCombatStats(pr, items), loadout, weaponKind: weapon?.weaponKind ?? 'sword' });
}

// ── Level ladder: the progress of a profile on the first day it reaches each level ──

interface Ladder { sorted: ReturnType<typeof generate>; cum: number[] }
const ladders = new Map<string, Ladder>();
const cache = new Map<string, ProgressState | null>();

function ladderOf(profile: TrainingProfileId): Ladder {
  let l = ladders.get(profile);
  if (!l) {
    const ledger = generate(profile, 365);
    const xpOf = new Map(computeProgress(ledger).rewards.map((r) => [r.workoutId, r.xp]));
    const sorted = [...ledger].sort((a, b) => a.performedAt.localeCompare(b.performedAt));
    let c = 0;
    l = { sorted, cum: sorted.map((w) => (c += xpOf.get(w.id) ?? 0)) };
    ladders.set(profile, l);
  }
  return l;
}

/** Progress of `profile` on the first day it reaches `level` (null if its first year never gets there). */
export function progressAtLevel(profile: TrainingProfileId, level: number): ProgressState | null {
  const key = `${profile}:${level}`;
  if (cache.has(key)) return cache.get(key)!;
  const l = ladderOf(profile);
  const idx = l.cum.findIndex((x) => levelForXp(x).level >= level);
  const out = idx < 0 ? null : computeProgress(l.sorted.slice(0, idx + 1));
  cache.set(key, out);
  return out;
}

export function heroAtLevel(profile: TrainingProfileId, level: number): Hero | null {
  const progress = progressAtLevel(profile, level);
  return progress ? { label: `${profile}-L${progress.level}`, profile, level: progress.level, progress, items: earnedItems(progress) } : null;
}

export const dayOf = (iso: string) => Math.round((Date.parse(iso) - START_MS) / 86_400_000);
