// Combat stats from progression + items (docs/GAME_DESIGN.md "Combat stats"), boss specs, balanced normalisation.
import { ATTRIBUTES } from '../types';
import type { Attributes, CombatStats, CombatantSpec, HeroLook, ItemDef, Loadout, ProgressState, StatBonus } from '../types';
import { COMBAT_RULES as R } from './rules';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Stats from attributes + level + a flat bonus (sum of item stats). */
function statsFrom(attributes: Attributes, level: number, bonus: StatBonus): CombatStats {
  const A = attributes;
  const S = R.stats;
  const H = S.hardCap;
  const b = (k: keyof StatBonus) => bonus[k] ?? 0;
  const crit = Math.min(S.crit.cap, S.crit.base + S.crit.dexterity * A.dexterity + S.crit.mastery * A.mastery);
  const dodge = Math.min(S.dodge.cap, S.dodge.base + S.dodge.agility * A.agility);
  const block = Math.min(S.block.cap, S.block.base + S.block.fortitude * A.fortitude);
  const counter = Math.min(S.counter.cap, S.counter.base + S.counter.dexterity * A.dexterity + S.counter.mastery * A.mastery);
  return {
    hp: Math.round(S.hp.base + S.hp.fortitude * A.fortitude + S.hp.endurance * A.endurance + S.hp.level * level + b('hp')),
    atk: r2(S.atk.base + S.atk.power * A.power + S.atk.dexterity * A.dexterity + S.atk.level * level + b('atk')),
    def: r2(S.def.base + S.def.fortitude * A.fortitude + b('def')),
    spd: r2(S.spd.base + S.spd.agility * A.agility + b('spd')),
    crit: Math.min(H.crit, r2(crit + b('crit'))),
    critMult: r2(R.stats.critMult.base + R.stats.critMult.dexterity * A.dexterity),
    dodge: Math.min(H.dodge, r2(dodge + b('dodge'))),
    counter: Math.min(H.counter, r2(counter)),
    block: Math.min(H.block, r2(block)),
    stamina: Math.round(S.stamina.base + S.stamina.endurance * A.endurance + b('stamina')),
    staminaRegen: r2(S.staminaRegen.base + S.staminaRegen.endurance * A.endurance),
    signatureRate: r2(S.signatureRate.base + S.signatureRate.mastery * A.mastery),
  };
}

function sumItems(items: readonly ItemDef[]): StatBonus {
  const out: Record<string, number> = {};
  for (const it of items) for (const [k, v] of Object.entries(it.stats)) out[k] = (out[k] ?? 0) + (v ?? 0);
  return out as StatBonus;
}

export function heroCombatStats(progress: Pick<ProgressState, 'attributes' | 'level'>, items: readonly ItemDef[]): CombatStats {
  return statsFrom(progress.attributes, progress.level, sumItems(items));
}

export interface HeroCombatantArgs {
  id?: string;
  name: string;
  stats: CombatStats;
  loadout: Loadout;
  weaponKind: NonNullable<ItemDef['weaponKind']>;
  look?: HeroLook;
}

export function heroCombatant(a: HeroCombatantArgs): CombatantSpec {
  return { id: a.id ?? 'hero', name: a.name, kind: 'hero', stats: a.stats, loadout: a.loadout, weaponKind: a.weaponKind, look: a.look };
}

export function bossCombatant(bossId: string, tier: 1 | 2 | 3): CombatantSpec {
  if (bossId !== 'anvilheart') throw new Error(`unknown boss: ${bossId}`);
  const t = R.boss.tiers[tier];
  if (!t) throw new Error(`unknown boss tier: ${tier}`);
  return {
    id: bossId,
    name: t.name,
    kind: 'boss',
    bossId,
    weaponKind: 'hammer',
    loadout: { abilities: [], tactic: 'measured' },
    stats: { hp: t.hp, atk: t.atk, def: t.def, spd: 1, crit: 0.05, critMult: 1.5, dodge: 0, counter: 0, block: 0, stamina: 999, staminaRegen: 99, signatureRate: 0 },
  };
}

/** Rescale attributes to the same total, keeping proportions. */
export function normaliseAttributes(attributes: Attributes, total: number = R.balanced.attributeTotal): Attributes {
  const sum = ATTRIBUTES.reduce((s, k) => s + attributes[k], 0);
  const out = {} as Attributes;
  for (const k of ATTRIBUTES) out[k] = r2(sum > 0 ? (attributes[k] * total) / sum : total / ATTRIBUTES.length);
  return out;
}

/** Balanced duel: equal attribute total, fixed level, a standard kit instead of real items. Loadout and look are kept. */
export function normaliseForBalanced(spec: CombatantSpec, attributes: Attributes, _level: number): CombatantSpec {
  const attrs = normaliseAttributes(attributes);
  return { ...spec, stats: statsFrom(attrs, R.balanced.level, R.balanced.kit as StatBonus) };
}
