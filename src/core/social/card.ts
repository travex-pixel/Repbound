// Ledger -> public card, the one path used by local rivals AND by the server-side edge function.
// Everything on the card is recomputed from the workout ledger with the shared rules; nothing is taken on trust.
import type { Hero, ItemDef, Loadout, ProgressState, PublicHeroCard, Workout } from '../types';
import { EQUIP_SLOTS } from '../types';
import { computeProgress } from '../progression';
import { getItem, itemUnlocksFor, starterItems, validateLoadout } from '../items';
import { buildHeroLook } from '../character';
import { heroCombatStats, heroCombatant } from '../combat';

const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 } as const;
const statWeight = (i: ItemDef) => Object.values(i.stats).reduce<number>((s, v) => s + Math.abs(v ?? 0), 0);

/**
 * The strongest item per slot among starters and progression unlocks (rarity, then summed stats, then id).
 * Boss and milestone items are excluded because they cannot be proven from a ledger alone.
 */
export function bestItems(progress: Pick<ProgressState, 'level' | 'familyTier'>): ItemDef[] {
  const owned: ItemDef[] = [...starterItems()];
  for (const id of itemUnlocksFor(progress)) {
    const d = getItem(id);
    if (d) owned.push(d);
  }
  const out: ItemDef[] = [];
  for (const slot of EQUIP_SLOTS) {
    const inSlot = owned.filter((i) => i.slot === slot);
    inSlot.sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || statWeight(b) - statWeight(a) || a.id.localeCompare(b.id));
    if (inSlot[0]) out.push(inSlot[0]);
  }
  return out;
}

export interface CardFromLedgerArgs {
  playerId: string;
  hero: Hero; // cosmetic only: name and appearance
  workouts: readonly Workout[];
  /** A requested loadout; clamped to what the ledger has unlocked. */
  loadout: Loadout;
  simulated: boolean;
  nowIso: string;
  record?: { wins: number; losses: number };
}

export function cardFromLedger(a: CardFromLedgerArgs): PublicHeroCard {
  const progress = computeProgress(a.workouts);
  const items = bestItems(progress);
  const look = buildHeroLook(a.hero, progress, items);
  const loadout = validateLoadout(a.loadout, progress);
  const combat = heroCombatant({
    id: a.playerId, name: a.hero.name, stats: heroCombatStats(progress, items), loadout, weaponKind: look.weaponKind, look,
  });
  return {
    playerId: a.playerId,
    name: a.hero.name,
    simulated: a.simulated,
    level: progress.level,
    stage: progress.stage,
    archetype: progress.archetype,
    attributes: progress.attributes,
    look,
    combat,
    record: a.record ?? { wins: 0, losses: 0 },
    snapshotAt: a.nowIso,
  };
}
