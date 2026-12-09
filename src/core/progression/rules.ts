import type { ActivityCategory, AttributeId, FamilyId } from '../types';

/** Bump when any number below changes behaviour; saves re-derive from the ledger under the current version. */
export const RULES_VERSION = 1;

type Weights<K extends string> = Record<ActivityCategory, Record<K, number>>;
const attr = (power: number, fortitude: number, agility: number, endurance: number, dexterity: number) =>
  ({ power, fortitude, agility, endurance, dexterity });
const fam = (iron: number, gale: number, flow: number) => ({ iron, gale, flow });

/** Every tunable number from docs/GAME_DESIGN.md (v1 rules). */
export const RULES = {
  effort: {
    minMinutes: 8, // below this: no XP, still counts as activity
    rpeDefault: 6,
    rpeMin: 1,
    rpeMax: 10,
    rpeCapLight: 7, // walk and mobility
    intensityBase: 0.5,
    intensityPerRpe: 0.1,
    curveKnee: 45, // minutes at full value
    curveAsymptoteExtra: 40, // 45 + 40 → 85 asymptote
    curveTimeConstant: 40,
    setMinutes: 2.5, // strength/bodyweight: at least this many minutes per set
    pace: { run: 6, walk: 11, cycle: 2.5, swim: 25 } as Partial<Record<ActivityCategory, number>>, // min per km
    /** Distance only replaces the logged duration when the duration is under this share of distance × pace. */
    paceGuardRatio: 0.5,
    categoryScale: { strength: 1, run: 1, walk: 0.6, cycle: 1, swim: 1, bodyweight: 1, racket: 1, sport: 1, mobility: 0.5 } as Record<ActivityCategory, number>,
  },
  limits: {
    daily: { full: 100, half: 160 }, // effort units: ≤full at 100%, ≤half at 50%, then nothing
    weekly: { full: 260, half: 420 },
    halfRate: 0.5,
    spam: { halfFrom: 4, zeroFrom: 6, halfRate: 0.5 }, // nth session on one local day
  },
  duplicate: { windowMin: 10, durationTolerance: 0.1 },
  bonus: {
    restPerDay: 0.1,
    restMax: 0.2,
    rekindleAfterDays: 21,
    rekindleSessions: 3,
    rekindleBonus: 0.5,
    personalBest: 0.15,
  },
  xpPerEffort: 10,
  attributeWeights: {
    strength: attr(0.5, 0.35, 0, 0.05, 0.1),
    run: attr(0.05, 0.1, 0.35, 0.5, 0),
    walk: attr(0, 0.15, 0.15, 0.7, 0),
    cycle: attr(0.2, 0.1, 0.15, 0.55, 0),
    swim: attr(0.1, 0.15, 0.15, 0.45, 0.15),
    bodyweight: attr(0.25, 0.2, 0.1, 0.1, 0.35),
    racket: attr(0.05, 0, 0.4, 0.2, 0.35),
    sport: attr(0.15, 0.1, 0.35, 0.25, 0.15),
    mobility: attr(0, 0.25, 0.1, 0.05, 0.6),
  } as Weights<Exclude<AttributeId, 'mastery'>>,
  /** Strength sessions: lower body moves this much weight from power to endurance (upper: none, full: half). */
  lowerPowerShift: 0.05,
  mastery: { firstSessionOfDay: 6, weeklyBonus: 12, weeklyBonusDays: 3, perCategory: 4, maxCategories: 3 },
  rating: { k: 4000, masteryK: 2300, floor: 3, max: 100 },
  level: { base: 480, exponent: 1.6 },
  stageLevels: [1, 4, 12, 25] as readonly number[], // level needed for stage 0..3
  sanctuaryLevels: [1, 4, 12, 25] as readonly number[], // Camp, Hut, Training Hall, Champion's Keep
  sanctuaryIds: ['camp', 'hut', 'training-hall', 'champions-keep'] as readonly string[],
  familyWeights: {
    strength: fam(1, 0, 0),
    run: fam(0, 1, 0),
    walk: fam(0, 0.8, 0.2),
    cycle: fam(0.2, 0.8, 0),
    swim: fam(0, 0.6, 0.4),
    bodyweight: fam(0.3, 0, 0.7),
    racket: fam(0, 0.5, 0.5),
    sport: fam(0.25, 0.5, 0.25),
    mobility: fam(0, 0, 1),
  } as Weights<FamilyId>,
  familyTiers: [150, 900, 3000] as readonly number[], // lifetime points for tier 1, 2, 3
  focus: { halfLifeDays: 42, recentWeight: 0.7 },
  archetype: { pure: 0.55, balanced: 0.22 },
  abilities: {
    core: 'forge-strike',
    iron: ['ember-cleave', 'bulwark', 'forgefall'],
    gale: ['gale-step', 'second-wind', 'tempest-rush'],
    flow: ['riposte', 'centred-mind', 'lotus-cascade'],
  } as { core: string } & Record<FamilyId, readonly string[]>,
  morphology: { armK: 1400, chestK: 1400, legK: 1600, leanK: 2500, postureK: 2000, bodyweightUpper: 0.4, cycleLeg: 0.5, runLeg: 0.25, shoulderArm: 0.6, shoulderPower: 0.4 },
  vitality: {
    energisedMaxDays: 1,
    restlessDays: 5,
    dormantDays: 21,
    wearyWindowDays: 7,
    wearyEffort: 450, // raw effort in the last 7 days
    wearyActiveDays: 6, // or training on this many of the last 7 days
  },
} as const;
