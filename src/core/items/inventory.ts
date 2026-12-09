// Inventory rules: what progression grants, ownership, equipping, abilities. All pure: every function
// returns a new SaveData and never mutates its input. Time arrives as ISO strings.
import type {
  AbilityDef, EquipSlot, FamilyId, ItemDef, Loadout, OwnedItem, ProgressState, SaveData, Tactic,
} from '../types';
import { EQUIP_SLOTS } from '../types';
import { ABILITIES, ITEMS } from './catalog';

type Earned = Pick<ProgressState, 'level' | 'familyTier'>;

// ── Registry: data-driven items (asset manifests) can be added at runtime without code changes ──
const registered = new Map<string, ItemDef>();

function validDef(d: ItemDef): boolean {
  return !!d && typeof d.id === 'string' && d.id.length > 0 && (EQUIP_SLOTS as readonly string[]).includes(d.slot)
    && Array.isArray(d.layers) && !!d.unlock && typeof d.unlock.kind === 'string';
}

/** Add or replace items from asset manifests. Malformed defs are skipped; returns the ids registered. */
export function registerItems(defs: ItemDef[]): string[] {
  const ids: string[] = [];
  for (const d of defs) {
    if (!validDef(d)) continue;
    registered.set(d.id, d);
    ids.push(d.id);
  }
  return ids;
}

/** Remove every runtime-registered item (tests, hot reload). */
export function clearRegisteredItems(): void {
  registered.clear();
}

/** Built-in items first, then registered ones (a registered id overrides a built-in of the same id). */
export function allItems(): ItemDef[] {
  if (registered.size === 0) return ITEMS;
  return [...ITEMS.filter((i) => !registered.has(i.id)), ...registered.values()];
}

export function getItem(id: string): ItemDef | undefined {
  return registered.get(id) ?? ITEMS.find((i) => i.id === id);
}

export function getAbility(id: string): AbilityDef | undefined {
  return ABILITIES.find((a) => a.id === id);
}

export function starterItems(): ItemDef[] {
  return allItems().filter((i) => i.unlock.kind === 'starter');
}

// ── Progression unlocks ──

/** Item ids earned by hero level and family tier (starters, boss and milestone items excluded). */
export function itemUnlocksFor(progress: Earned): string[] {
  const out: string[] = [];
  for (const it of allItems()) {
    const u = it.unlock;
    if (u.kind === 'level' && progress.level >= u.level) out.push(it.id);
    else if (u.kind === 'familyTier' && (progress.familyTier[u.family] ?? 0) >= u.tier) out.push(it.id);
  }
  return out;
}

function nextUid(inventory: OwnedItem[], itemId: string): string {
  let n = 0;
  for (const o of inventory) {
    if (o.itemId !== itemId) continue;
    const m = /#(\d+)$/.exec(o.uid);
    n = Math.max(n, m ? Number(m[1]) : 0);
  }
  return `${itemId}#${n + 1}`;
}

export function ownsItem(save: SaveData, itemId: string): boolean {
  return save.inventory.some((o) => o.itemId === itemId);
}

/** Grant an item once. Unknown ids and items already owned leave the save unchanged. */
export function grantItem(save: SaveData, itemId: string, source: OwnedItem['source'], nowIso: string): SaveData {
  if (!getItem(itemId) || ownsItem(save, itemId)) return save;
  const owned: OwnedItem = { uid: nextUid(save.inventory, itemId), itemId, acquiredAt: nowIso, source };
  return { ...save, inventory: [...save.inventory, owned] };
}

function starterUidFor(save: SaveData, slot: EquipSlot): string | undefined {
  return save.inventory.find((o) => {
    const d = getItem(o.itemId);
    return d && d.slot === slot && d.unlock.kind === 'starter';
  })?.uid;
}

/**
 * Make progression items match progress: add newly earned ones, remove progression items no longer earned
 * (after an edit or delete). A removed item that was equipped is replaced by the slot's starter if owned.
 * Starter, boss, milestone and pipeline items are never removed. Idempotent.
 */
export function syncProgressionItems(save: SaveData, progress: Earned, nowIso: string): SaveData {
  const earned = new Set(itemUnlocksFor(progress));
  let next = save;
  for (const id of earned) next = grantItem(next, id, 'progression', nowIso);

  // A missing artist manifest leaves its unlock unknown. Keep the owned item until its rule is available.
  const stale = next.inventory.filter((o) => o.source === 'progression' && getItem(o.itemId) && !earned.has(o.itemId));
  if (stale.length === 0) return next;
  const staleUids = new Set(stale.map((o) => o.uid));
  const inventory = next.inventory.filter((o) => !staleUids.has(o.uid));
  const equipped = { ...next.equipped };
  for (const slot of EQUIP_SLOTS) {
    const uid = equipped[slot];
    if (uid && staleUids.has(uid)) {
      const fallback = starterUidFor({ ...next, inventory }, slot);
      if (fallback) equipped[slot] = fallback;
      else delete equipped[slot];
    }
  }
  return { ...next, inventory, equipped };
}

// ── Equipping ──

/** Equip an owned item into its slot. Unknown uid or unknown item definition leaves the save unchanged. */
export function equipItem(save: SaveData, uid: string): SaveData {
  const owned = save.inventory.find((o) => o.uid === uid);
  const def = owned && getItem(owned.itemId);
  if (!owned || !def) return save;
  if (save.equipped[def.slot] === uid) return save;
  return { ...save, equipped: { ...save.equipped, [def.slot]: uid } };
}

export function unequipItem(save: SaveData, slot: EquipSlot): SaveData {
  if (!(EQUIP_SLOTS as readonly string[]).includes(slot) || save.equipped[slot] === undefined) return save;
  const equipped = { ...save.equipped };
  delete equipped[slot];
  return { ...save, equipped };
}

/** Definitions of equipped items, in slot order; stale uids and unknown ids are skipped. */
export function equippedItemDefs(save: SaveData): ItemDef[] {
  const out: ItemDef[] = [];
  for (const slot of EQUIP_SLOTS) {
    const uid = save.equipped[slot];
    if (!uid) continue;
    const owned = save.inventory.find((o) => o.uid === uid);
    const def = owned && getItem(owned.itemId);
    if (def && def.slot === slot) out.push(def);
  }
  return out;
}

// ── Abilities and loadout ──

export function availableAbilities(progress: Pick<ProgressState, 'familyTier'>): AbilityDef[] {
  return ABILITIES.filter((a) => a.family === 'core' || (progress.familyTier[a.family as FamilyId] ?? 0) >= a.tier);
}

const TACTICS: readonly Tactic[] = ['aggressive', 'measured', 'defensive'];
const DEFAULT_SIGNATURE = 'forge-strike';

/** Clamp a loadout to what is unlocked: max 2 non-signature abilities, valid signature, valid tactic. */
export function validateLoadout(loadout: Loadout, progress: Pick<ProgressState, 'familyTier'>): Loadout {
  const avail = new Map(availableAbilities(progress).map((a) => [a.id, a]));
  const abilities: string[] = [];
  for (const id of loadout?.abilities ?? []) {
    const a = avail.get(id);
    if (a && a.kind !== 'signature' && !abilities.includes(id) && abilities.length < 2) abilities.push(id);
  }
  const sig = loadout?.signature ? avail.get(loadout.signature) : undefined;
  return {
    abilities,
    signature: sig && sig.kind === 'signature' ? sig.id : DEFAULT_SIGNATURE,
    tactic: TACTICS.includes(loadout?.tactic) ? loadout.tactic : 'measured',
  };
}

