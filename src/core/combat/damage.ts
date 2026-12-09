// Damage formula, adapted from ASCEND (/home/user/Stickman/src/game/combat/damage.ts).
import type { Rng } from '../rng';
import { COMBAT_RULES as R } from './rules';

export interface DamageInput {
  attack: number;
  power: number;
  critChance: number;
  critMult: number;
  targetDefence: number;
  bonusMultiplier?: number;
  /** Decide the crit outside (guaranteed crits, tests). Skips the crit roll. */
  forceCrit?: boolean;
}

export interface DamageResult {
  amount: number;
  crit: boolean;
}

/** 30/(30+def), never below 0.15. */
export function defenceMultiplier(defence: number): number {
  return Math.max(R.damage.defFloor, R.damage.defK / (R.damage.defK + Math.max(0, defence)));
}

export function computeDamage(input: DamageInput, rng: Rng): DamageResult {
  const crit = input.forceCrit ?? rng.chance(Math.min(1, Math.max(0, input.critChance)));
  let raw = input.attack * input.power;
  if (crit) raw *= Math.max(1, input.critMult);
  raw *= input.bonusMultiplier ?? 1;
  raw *= R.damage.scale;
  raw *= defenceMultiplier(input.targetDefence);
  raw *= R.damage.varianceLo + rng.next() * (R.damage.varianceHi - R.damage.varianceLo);
  return { amount: Math.max(1, Math.round(raw)), crit };
}
