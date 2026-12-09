// Combat constants (docs/GAME_DESIGN.md: Combat stats, The duel, Boss). Pure data, versioned by SIM_VERSION.
// Change a number here only with a SIM_VERSION bump decision and a note in docs/BALANCE_REPORT.md.
import { SIM_VERSION, SIM_TICK_HZ } from '../types';
import type { Tactic } from '../types';

export const COMBAT_RULES = {
  simVersion: SIM_VERSION,
  tickHz: SIM_TICK_HZ,
  maxTicks: 60 * SIM_TICK_HZ,

  // Arena (1-D line, arena units)
  arena: { min: 20, max: 175, startA: 50, startB: 145 },
  meleeRange: 26,
  bossRange: 34,
  /** Closest two fighters may be committed to stand (units). */
  minGap: 8,
  /** Approach stops this far inside melee range. */
  approachSlack: 6,
  moveSpeed: 60, // units per second x spd
  approachStep: 26, // max units per approach move
  hitReachSlack: 6,
  wanderWaitTicks: [4, 10] as [number, number],

  // Stat formulas (see heroCombatStats)
  stats: {
    hp: { base: 140, fortitude: 5, endurance: 2, level: 6 },
    atk: { base: 12, power: 0.55, dexterity: 0.15, level: 0.6 },
    def: { base: 3, fortitude: 0.4 },
    spd: { base: 1, agility: 0.006 },
    crit: { base: 0.05, dexterity: 0.0025, mastery: 0.001, cap: 0.45 },
    critMult: { base: 1.5, dexterity: 0.004 },
    dodge: { base: 0.04, agility: 0.0035, cap: 0.45 },
    block: { base: 0.03, fortitude: 0.003, cap: 0.4 },
    counter: { base: 0.02, dexterity: 0.002, mastery: 0.001, cap: 0.35 },
    stamina: { base: 100, endurance: 1.2 },
    staminaRegen: { base: 9, endurance: 0.12 },
    signatureRate: { base: 1, mastery: 0.01 },
    /** Hard caps once items are added (match CombatStats docs). */
    hardCap: { crit: 0.5, dodge: 0.5, block: 0.5, counter: 0.4 },
  },

  // Balanced duels
  balanced: {
    attributeTotal: 240,
    level: 15,
    /** Standard kit given to both sides in place of real items (rarity-normalised). */
    kit: { hp: 20, atk: 4, def: 3 } as Record<string, number>,
  },

  // Damage. scale is a tuning knob added by T4 (not in the design formula) so duels last ~20 s+; balance lab owns it.
  damage: { scale: 0.55, defK: 30, defFloor: 0.15, varianceLo: 0.92, varianceHi: 1.08 },
  blockMultiplier: 0.35,

  // Actions (seconds unless noted)
  light: { power: 1.0, windup: 0.35, recover: 0.35, stamina: 8 },
  heavy: { power: 1.9, windup: 0.8, recover: 0.5, stamina: 20, knock: 10 },
  recover: 0.35,
  counter: { power: 0.8, windupTicks: 3, recover: 0.3, chance: 1 },
  staggerTicks: 10,
  dodge: { staminaCost: 12, minStamina: 12, hop: 14, hopTicks: 4 },
  block: { staminaCost: 10 },
  winded: { enter: 20, exit: 30, slow: 0.8 },
  signature: { charge: 100, perSecond: 2, perHitDealt: 6, perHitTaken: 4, cost: 0 },
  timeoutSeconds: 60,

  // Abilities by fixed id
  abilities: {
    'forge-strike': { power: 2.4, windup: 1.0, recover: 0.5, stamina: 24, sigPower: 3.0, sigWindup: 0.9, sigRecover: 0.6 },
    'ember-cleave': { power: 2.0, windup: 0.75, recover: 0.45, stamina: 22, ignoreDef: 0.4 },
    bulwark: { staminaOnBlock: 8, blockBonus: 0.1 },
    forgefall: { power: 3.2, windup: 0.7, recover: 0.7, reach: 60, knock: 14 },
    'gale-step': { power: 0.7, windupTicks: 2 },
    'second-wind': { below: 0.3, restore: 0.6 },
    'tempest-rush': { hits: 5, power: 0.55, windup: 0.25, hitWindupTicks: 3, recover: 0.5, reach: 70 },
    riposte: { counterBonus: 0.12 },
    'centred-mind': {},
    'lotus-cascade': { hits: 4, power: 0.7, windup: 0.4, hitWindupTicks: 4, recover: 0.5, reach: 55 },
  },

  /** Action weights and defensive willingness per tactic. */
  tactics: {
    aggressive: { light: 4, heavy: 3, ability: 3, wait: 0.5, signature: 1, dodge: 0.8, block: 0.7 },
    measured: { light: 4, heavy: 2, ability: 2.5, wait: 1.5, signature: 0.8, dodge: 1, block: 1 },
    defensive: { light: 3, heavy: 1.5, ability: 1.5, wait: 3.5, signature: 0.6, dodge: 1.4, block: 1.5 },
  } as Record<Tactic, { light: number; heavy: number; ability: number; wait: number; signature: number; dodge: number; block: number }>,

  // Boss: Anvilheart
  boss: {
    phase2At: 0.6,
    phase3At: 0.25,
    phase2DamageTaken: 1.15,
    phase2Speed: 1.15,
    phase3DefMult: 0.7,
    phasePauseTicks: 12,
    hammerfall: { power: 2.2, windup: 1.1, recover: 0.7 },
    sweep: { power: 1.3, windup: 0.7, recover: 0.5 },
    runebolt: { power: 0.9, windup: 0.6, recover: 0.5, cooldownTicks: 50, chance: 0.55 },
    forgequake: { power: 1.8, windup: 1.3, recover: 0.8, reach: 70 },
    barrage: { hits: 3, power: 0.8, windup: 0.9, hitWindupTicks: 8, recover: 0.8 },
    weights: { hammerfall: 3, sweep: 4, forgequake: 2, barrage: 3, wait: 1 },
    tiers: {
      1: { name: 'Anvilheart, the Hollow Guardian (Dormant)', hp: 250, atk: 15, def: 6 },
      2: { name: 'Anvilheart, the Hollow Guardian (Awakened)', hp: 620, atk: 24, def: 14 },
      3: { name: 'Anvilheart, the Hollow Guardian (Unbound)', hp: 1200, atk: 38, def: 26 },
    } as Record<number, { name: string; hp: number; atk: number; def: number }>,
  },
} as const;

export type CombatRules = typeof COMBAT_RULES;
