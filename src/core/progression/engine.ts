import type {
  ActivityCategory, Attributes, AttributeId, FamilyRecord, Morphology, ProgressState, RewardLine, Stage, Unlock, Workout, WorkoutReward,
} from '../types';
import { ATTRIBUTES, FAMILIES } from '../types';
import { parseIso, weekKeyOfDayNumber } from '../time';
import { deriveArchetype, stageTitleFor } from '../character/archetype';
import { createPhysiqueAccumulator, type RegionCredit } from '../character/physique';
import { RULES, RULES_VERSION } from './rules';
import { baseEffort, round2, upperFraction, workoutRegion } from './effort';

export interface ComputeOptions {
  rulesVersion?: number;
  includeRegions?: boolean;
}

const ATTR_BASE = ATTRIBUTES.filter((a): a is Exclude<AttributeId, 'mastery'> => a !== 'mastery');
const CATEGORIES: ActivityCategory[] = ['strength', 'run', 'walk', 'cycle', 'swim', 'bodyweight', 'racket', 'sport', 'mobility'];
const MIN_MS = 60_000;
const DAY_MS = 86_400_000;

const zeroAttrs = (): Attributes => ({ power: 0, fortitude: 0, agility: 0, endurance: 0, dexterity: 0, mastery: 0 });
const zeroFam = (): FamilyRecord => ({ iron: 0, gale: 0, flow: 0 });

// ───────────── levels ─────────────

const xpForLevel = (level: number) => RULES.level.base * Math.pow(level - 1, RULES.level.exponent);

/** Level and 0..1 progress toward the next level for a cumulative forge XP total. */
export function levelForXp(xp: number): { level: number; progress: number } {
  const safe = Math.max(0, Number.isFinite(xp) ? xp : 0);
  let level = Math.floor(Math.pow(safe / RULES.level.base, 1 / RULES.level.exponent)) + 1;
  while (xpForLevel(level) > safe) level--;
  while (xpForLevel(level + 1) <= safe) level++;
  const lo = xpForLevel(level), hi = xpForLevel(level + 1);
  return { level, progress: Math.min(1, Math.max(0, (safe - lo) / (hi - lo))) };
}

export function stageForLevel(level: number): Stage {
  let s = 0;
  RULES.stageLevels.forEach((l, i) => { if (level >= l) s = i; });
  return s as Stage;
}

export function tierForPoints(points: number): number {
  return RULES.familyTiers.filter((t) => points >= t).length;
}

// The floor is a base the curve rises from (not a clamp), so the first sessions show visible gains.
const rating = (x: number, k: number) => Math.min(RULES.rating.max, Math.round((RULES.rating.floor + ((RULES.rating.max - RULES.rating.floor) * x) / (x + k)) * 10) / 10);

// ───────────── caps ─────────────

/** Amount of `add` credited when `before` is already used: 100% up to `full`, half up to `half`, nothing beyond. */
function tiered(before: number, add: number, full: number, half: number): number {
  const seg = (lo: number, hi: number) => Math.max(0, Math.min(before + add, hi) - Math.max(before, lo));
  return seg(0, full) + RULES.limits.halfRate * seg(full, half);
}

// ───────────── replay ─────────────

interface Entry {
  w: Workout;
  ms: number;
  day: string;
  dayNumber: number;
  week: string;
}

export interface ReplayResult {
  regions?: ReadonlyMap<string, RegionCredit>;
  progress: ProgressState;
  rekindleLeft: number;
  lastTrainingDay: string | null;
}

function prepare(workouts: readonly Workout[]): Entry[] {
  const entries: Entry[] = [];
  for (const w of workouts) {
    const p = parseIso(w?.performedAt);
    if (!p || typeof w.id !== 'string') continue;
    entries.push({ w, ms: p.ms, day: p.dayKey, dayNumber: p.dayNumber, week: weekKeyOfDayNumber(p.dayNumber) });
  }
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  entries.sort((a, b) => a.ms - b.ms || cmp(a.w.id, b.w.id) || cmp(a.w.loggedAt ?? '', b.w.loggedAt ?? '') || a.w.durationMin - b.w.durationMin);
  const seen = new Set<string>();
  return entries.filter((e) => (seen.has(e.w.id) ? false : (seen.add(e.w.id), true)));
}

function emptyReward(id: string, lines: RewardLine[]): WorkoutReward {
  return { workoutId: id, effort: 0, xp: 0, attributeXp: zeroAttrs(), familyPoints: zeroFam(), lines, personalBests: [] };
}

export function replayLedger(workouts: readonly Workout[], opts: ComputeOptions = {}): ReplayResult {
  if (opts.rulesVersion !== undefined && opts.rulesVersion !== 1 && opts.rulesVersion !== 2 && opts.rulesVersion !== RULES_VERSION) {
    throw new RangeError(`Unsupported rules version ${opts.rulesVersion}; this build implements ${RULES_VERSION}.`);
  }
  const entries = prepare(opts.rulesVersion === 1 ? workouts.map(w => ({ ...w, targets: undefined })) : workouts);
  const latestMs = entries.length ? entries[entries.length - 1].ms : 0;
  const halfLifeMs = RULES.focus.halfLifeDays * DAY_MS;

  const regions = opts.includeRegions ? new Map<string, RegionCredit>() : undefined;
  const rewards: WorkoutReward[] = [];
  const unlocks: Unlock[] = [];
  const attributeXp = zeroAttrs();
  const familyPoints = zeroFam();
  const recent = zeroFam();
  let recentAt = entries.length ? entries[0].ms : 0;
  const personalBests: Record<string, number> = {};
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<ActivityCategory, number>;
  const activeDays = new Set<string>();
  const dayCredit = new Map<string, number>();
  const daySessions = new Map<string, number>();
  const dayMastery = new Set<string>();
  const weekCredit = new Map<string, number>();
  const weekState = new Map<string, { days: Set<string>; cats: Set<ActivityCategory>; bonus: boolean }>();
  let minutes = 0, sessions = 0, forgeXp = 0;
  let lastTrainDayNumber: number | null = null;
  let lastTrainDay: string | null = null;
  let rekindleLeft = 0;
  const morph = { upper: 0, lower: 0, bw: 0, cycle: 0, run: 0, swim: 0, racket: 0, sport: 0, flow: 0 };
  const physique = createPhysiqueAccumulator((opts.rulesVersion??RULES_VERSION)>=3);
  let stage: Stage = 0;
  const tiers = zeroFam();

  const shareNow = (): FamilyRecord => {
    const lifeTotal = FAMILIES.reduce((s, f) => s + familyPoints[f], 0);
    const recTotal = FAMILIES.reduce((s, f) => s + recent[f], 0);
    const out = zeroFam();
    for (const f of FAMILIES) {
      const life = lifeTotal > 0 ? familyPoints[f] / lifeTotal : 1 / 3;
      const rec = recTotal > 0 ? recent[f] / recTotal : 1 / 3;
      out[f] = RULES.focus.recentWeight * rec + (1 - RULES.focus.recentWeight) * life;
    }
    return out;
  };

  entries.forEach((e, idx) => {
    const { w } = e;
    const lines: RewardLine[] = [];

    if (idx === 0) unlocks.push({ kind: 'ability', id: RULES.abilities.core, atWorkoutId: w.id });

    // duplicate: same category, within 10 minutes and ±10% duration of an earlier entry
    for (let j = idx - 1; j >= 0; j--) {
      const o = entries[j];
      if (e.ms - o.ms > RULES.duplicate.windowMin * MIN_MS) break;
      if (o.w.category === w.category && Math.abs(w.durationMin - o.w.durationMin) <= RULES.duplicate.durationTolerance * o.w.durationMin) {
        lines.push({ kind: 'duplicate', label: 'This looks like a copy of a session you already logged, so it earns nothing extra. Nothing is lost.' });
        rewards.push(emptyReward(w.id, lines));
        return;
      }
    }

    sessions++;
    minutes += w.durationMin;
    activeDays.add(e.day);
    byCategory[w.category]++;

    const base = baseEffort(w);
    if (base.minutes < RULES.effort.minMinutes) {
      lines.push({ kind: 'too-short', label: `Sessions under ${RULES.effort.minMinutes} minutes do not earn XP, but they still count as activity. Every bit keeps the forge warm.` });
      rewards.push(emptyReward(w.id, lines));
      return;
    }

    lines.push({ kind: 'base', label: `${Math.round(base.minutes)} minutes of ${w.category}${base.minutes < w.durationMin + 1e-9 ? '' : ' (counted from your distance)'}: ${round2(base.curve * base.scale)} effort${base.curve < base.minutes - 1e-9 ? ' (long sessions give diminishing returns)' : ''}` });
    lines.push({ kind: 'intensity', label: `Effort level ${Math.min(10, Math.max(1, w.rpe ?? RULES.effort.rpeDefault))} of 10`, multiplier: round2(base.intensity) });

    // spam rule
    const nth = (daySessions.get(e.day) ?? 0) + 1;
    daySessions.set(e.day, nth);
    let spam = 1;
    if (nth >= RULES.limits.spam.zeroFrom) spam = 0;
    else if (nth >= RULES.limits.spam.halfFrom) spam = RULES.limits.spam.halfRate;
    if (spam < 1) lines.push({ kind: 'daily-limit', label: spam === 0 ? 'That is a lot of sessions for one day. Extra ones earn nothing more; rest is training too.' : `Session number ${nth} today counts for half. Your hero is glad of the effort.`, multiplier: spam });

    // bonuses
    let restBonus = 0;
    if (lastTrainDayNumber !== null) {
      const gap = e.dayNumber - lastTrainDayNumber;
      const restDays = Math.max(0, gap - 1);
      restBonus = Math.min(RULES.bonus.restMax, restDays * RULES.bonus.restPerDay);
      if (gap >= RULES.bonus.rekindleAfterDays) rekindleLeft = RULES.bonus.rekindleSessions;
    }
    let rekindle = 0;
    if (rekindleLeft > 0) {
      rekindle = RULES.bonus.rekindleBonus;
      rekindleLeft--;
    }
    if (restBonus > 0) lines.push({ kind: 'rest-bonus', label: `Well rested: +${Math.round(restBonus * 100)}% for taking time to recover`, multiplier: round2(1 + restBonus) });
    if (rekindle > 0) lines.push({ kind: 'rekindle-bonus', label: 'Welcome back! Your forge rekindles: +50% for your first few sessions', multiplier: 1 + rekindle });

    // personal bests (a first-ever load for an exercise is only a baseline)
    const pbs: WorkoutReward['personalBests'] = [];
    if (w.category === 'strength' || w.category === 'bodyweight') {
      const best = new Map<string, number>();
      for (const x of w.exercises ?? []) if ((x.loadKg ?? 0) > 0) best.set(x.exerciseId, Math.max(best.get(x.exerciseId) ?? 0, x.loadKg!));
      for (const [id, kg] of [...best].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        const prev = personalBests[id] ?? 0;
        if (kg > prev) {
          if (prev > 0) pbs.push({ exerciseId: id, previousBestKg: prev, newBestKg: kg });
          personalBests[id] = kg;
        }
      }
    }
    const pb = pbs.length > 0 ? RULES.bonus.personalBest : 0;
    if (pb > 0) lines.push({ kind: 'personal-best', label: `Personal best! ${pbs.length === 1 ? 'A new record' : `${pbs.length} new records`} against your own history: +15%`, multiplier: 1 + pb });

    const wanted = round2(base.effort * spam * (1 + restBonus + rekindle + pb));

    // caps (daily, then weekly)
    const dBefore = dayCredit.get(e.day) ?? 0;
    const afterDaily = tiered(dBefore, wanted, RULES.limits.daily.full, RULES.limits.daily.half);
    if (spam > 0 && afterDaily < wanted - 1e-9) {
      lines.push({ kind: 'daily-limit', label: 'Your hero is spent for today; more won\'t add more. Rest is training too.', multiplier: round2(afterDaily / wanted) });
    }
    const wBefore = weekCredit.get(e.week) ?? 0;
    const afterWeekly = tiered(wBefore, afterDaily, RULES.limits.weekly.full, RULES.limits.weekly.half);
    if (afterWeekly < afterDaily - 1e-9) {
      lines.push({ kind: 'weekly-limit', label: 'A big week! Your hero has done plenty for now; extra effort earns less until next week.', multiplier: round2(afterWeekly / afterDaily) });
    }
    const effort = round2(afterWeekly);
    // limits are measured on the effort offered to each cap, so they are tiered once, not compounded
    dayCredit.set(e.day, dBefore + wanted);
    weekCredit.set(e.week, wBefore + afterDaily);
    lastTrainDayNumber = e.dayNumber;
    lastTrainDay = e.day;

    // attribute XP
    const aw = { ...RULES.attributeWeights[w.category] };
    const region = workoutRegion(w);
    if (w.category === 'strength') {
      const shift = RULES.lowerPowerShift * (1 - upperFraction(region));
      aw.power -= shift;
      aw.endurance += shift;
    }
    const attrGain = zeroAttrs();
    for (const a of ATTR_BASE) attrGain[a] = round2(effort * aw[a]);

    // mastery from consistency
    if (effort > 0) {
      let mastery = 0;
      if (!dayMastery.has(e.day)) {
        dayMastery.add(e.day);
        mastery += RULES.mastery.firstSessionOfDay;
      }
      let ws = weekState.get(e.week);
      if (!ws) weekState.set(e.week, (ws = { days: new Set(), cats: new Set(), bonus: false }));
      ws.days.add(e.day);
      if (!ws.bonus && ws.days.size >= RULES.mastery.weeklyBonusDays) {
        ws.bonus = true;
        mastery += RULES.mastery.weeklyBonus;
        lines.push({ kind: 'consistency', label: `Consistency: trained on ${RULES.mastery.weeklyBonusDays} days this week (+${RULES.mastery.weeklyBonus} Mastery)` });
      }
      if (!ws.cats.has(w.category)) {
        ws.cats.add(w.category);
        if (ws.cats.size <= RULES.mastery.maxCategories) {
          mastery += RULES.mastery.perCategory;
          if (ws.cats.size > 1) lines.push({ kind: 'consistency', label: `Variety: a new kind of training this week (+${RULES.mastery.perCategory} Mastery)` });
        }
      }
      attrGain.mastery = mastery;
    }

    // family points, recency
    const fw = RULES.familyWeights[w.category];
    const famGain = zeroFam();
    for (const f of FAMILIES) famGain[f] = round2(effort * fw[f]);
    const decay = Math.pow(0.5, (e.ms - recentAt) / halfLifeMs);
    recentAt = e.ms;
    for (const f of FAMILIES) {
      recent[f] = recent[f] * decay + famGain[f];
      familyPoints[f] += famGain[f];
    }

    // morphology inputs
    if (w.category === 'strength') {
      const u = upperFraction(region);
      morph.upper += effort * u;
      morph.lower += effort * (1 - u);
    } else if (w.category === 'bodyweight') morph.bw += effort;
    else if (w.category === 'cycle') morph.cycle += effort;
    else if (w.category === 'run') morph.run += effort;
    else if (w.category === 'swim') morph.swim += effort;
    else if (w.category === 'racket') morph.racket += effort;
    else if (w.category === 'sport') morph.sport += effort;
    morph.flow += famGain.flow;
    // The physique takes the day-capped effort: the weekly cap paces levelling, while the physique has its own
    // per-muscle-group weekly recovery cap, so a late-week session still shows in the muscles it trained.
    const breakdown = regions ? {} : undefined;
    physique.add(w, round2(afterDaily), e.ms, e.week, breakdown);
    if (regions && breakdown && Object.keys(breakdown).length) regions.set(w.id, breakdown);
    for (const a of ATTRIBUTES) attributeXp[a] += attrGain[a];

    const xp = Math.floor(effort * RULES.xpPerEffort + 1e-9);
    forgeXp += xp;

    // unlocks
    const lv = levelForXp(forgeXp).level;
    const newStage = stageForLevel(lv);
    const share = shareNow();
    for (let s = stage + 1; s <= newStage; s++) {
      unlocks.push({ kind: 'stage', id: String(s), atWorkoutId: w.id });
      unlocks.push({ kind: 'sanctuary', id: RULES.sanctuaryIds[s], atWorkoutId: w.id });
      unlocks.push({ kind: 'title', id: stageTitleFor(deriveArchetype(share, s as Stage).id, s as Stage).toLowerCase().replace(/\s+/g, '-'), atWorkoutId: w.id });
    }
    for (const f of FAMILIES) {
      const t = tierForPoints(familyPoints[f]);
      for (let k = tiers[f] + 1; k <= t; k++) unlocks.push({ kind: 'ability', id: RULES.abilities[f][k - 1], atWorkoutId: w.id });
      tiers[f] = t;
    }
    stage = newStage;

    rewards.push({ workoutId: w.id, effort, xp, attributeXp: attrGain, familyPoints: famGain, lines, personalBests: pbs });
  });

  // finish recency at the latest workout
  const finalDecay = Math.pow(0.5, (latestMs - recentAt) / halfLifeMs);
  if (entries.length) for (const f of FAMILIES) recent[f] *= finalDecay;

  const lvl = levelForXp(forgeXp);
  const share = shareNow();
  const finalStage = stageForLevel(lvl.level);
  const ratings = zeroAttrs();
  for (const a of ATTRIBUTES) ratings[a] = rating(attributeXp[a], a === 'mastery' ? RULES.rating.masteryK : RULES.rating.k);
  for (const a of ATTRIBUTES) attributeXp[a] = round2(attributeXp[a]);
  const familyOut = zeroFam();
  for (const f of FAMILIES) familyOut[f] = round2(familyPoints[f]);

  const one = (p: number, k: number) => Math.min(1, Math.max(0, 1 - Math.exp(-p / k)));
  const M = RULES.morphology;
  const armMass = one(morph.upper + M.bodyweightUpper * morph.bw, M.armK);
  const baseXp = ATTR_BASE.reduce((s, a) => s + attributeXp[a], 0);
  const morphology: Morphology = {
    armMass,
    chestMass: one(morph.upper + M.bodyweightUpper * morph.bw, M.chestK),
    legMass: one(morph.lower + M.cycleLeg * morph.cycle + M.runLeg * morph.run, M.legK),
    shoulderWidth: Math.min(1, M.shoulderArm * armMass + M.shoulderPower * (baseXp > 0 ? attributeXp.power / baseXp : 0)),
    leanness: one(morph.run + morph.swim + morph.cycle + morph.racket + morph.sport, M.leanK),
    posture: one(morph.flow + attributeXp.mastery, M.postureK),
    muscles: physique.result(),
  };

  const progress: ProgressState = {
    rulesVersion: opts.rulesVersion ?? RULES_VERSION,
    forgeXp,
    level: lvl.level,
    levelProgress: lvl.progress,
    stage: finalStage,
    attributes: ratings,
    attributeXp,
    familyPoints: familyOut,
    familyTier: { ...tiers },
    familyShare: share,
    archetype: deriveArchetype(share, finalStage),
    morphology,
    rewards,
    unlocks,
    sanctuaryTier: RULES.sanctuaryLevels.filter((l) => lvl.level >= l).length - 1,
    personalBests: { ...personalBests },
    totals: { sessions, minutes, activeDays: activeDays.size, byCategory },
  };
  return { progress, rekindleLeft, lastTrainingDay: lastTrainDay, ...(regions ? { regions } : {}) };
}

/** Pure function of the workout ledger. Idempotent by workout id; order of the input does not matter. */
export function computeProgress(workouts: readonly Workout[], opts?: ComputeOptions): ProgressState {
  return replayLedger(workouts, opts).progress;
}
