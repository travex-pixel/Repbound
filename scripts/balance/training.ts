// Training lab: deterministic profiles over 7/30/90/365 days through the real progression engine.
import type { ProgressState, Workout } from '../../src/core/types';
import { ATTRIBUTES } from '../../src/core/types';
import { computeProgress } from '../../src/core/progression';
import { itemUnlocksFor } from '../../src/core/items';
import { generate, TRAINING_PROFILES, type TrainingProfileId, START_MS } from './gen';
import { Tolerances } from './report';

export const HORIZONS = [7, 30, 90, 365] as const;
const dayOfWorkout = (w: Workout) => Math.floor((Date.parse(w.performedAt) - START_MS) / 86_400_000);
const topRating = (p: ProgressState) => Math.max(...ATTRIBUTES.map((a) => p.attributes[a]));
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export interface Snapshot {
  days: number;
  sessions: number;
  level: number;
  stage: number;
  forgeXp: number;
  topRating: number;
  attributes: ProgressState['attributes'];
  archetype: string;
  familyTier: ProgressState['familyTier'];
  morphology: ProgressState['morphology'];
  xpPerSession: number; // mean XP over sessions that earned XP
  itemUnlocks: number;
}
export interface ProfileResult {
  id: TrainingProfileId;
  label: string;
  snaps: Record<number, Snapshot>;
  /** Day (0-based) each stage / family tier was first reached within 365 days. */
  stageDays: Record<number, number>;
  tierDays: string[]; // "iron1@d12"
  monotone: boolean; // nothing ever decreases at weekly checkpoints
}

function snapshot(ledger: Workout[], days: number): Snapshot {
  const p = computeProgress(ledger);
  const paid = p.rewards.filter((r) => r.xp > 0);
  return {
    days, sessions: p.totals.sessions, level: p.level, stage: p.stage, forgeXp: p.forgeXp, topRating: topRating(p), attributes: p.attributes,
    archetype: p.archetype.id, familyTier: p.familyTier, morphology: p.morphology,
    xpPerSession: paid.length ? paid.reduce((s, r) => s + r.xp, 0) / paid.length : 0,
    itemUnlocks: itemUnlocksFor(p).length,
  };
}

export function monotoneWeekly(ledger: Workout[], days: number): boolean {
  let prev: ProgressState | null = null;
  for (let d = 7; d <= days; d += 7) {
    const p = computeProgress(ledger.filter((w) => dayOfWorkout(w) < d));
    if (prev) {
      if (p.forgeXp < prev.forgeXp || p.level < prev.level) return false;
      for (const a of ATTRIBUTES) if (p.attributes[a] < prev.attributes[a] || p.attributeXp[a] < prev.attributeXp[a]) return false;
      for (const f of ['iron', 'gale', 'flow'] as const) if (p.familyPoints[f] < prev.familyPoints[f] || p.familyTier[f] < prev.familyTier[f]) return false;
    }
    prev = p;
  }
  return true;
}

export function runProfile(id: TrainingProfileId, label: string): ProfileResult {
  const full = generate(id, 365);
  const snaps: Record<number, Snapshot> = {};
  for (const h of HORIZONS) snaps[h] = snapshot(full.filter((w) => dayOfWorkout(w) < h), h);
  const byId = new Map(full.map((w) => [w.id, w]));
  const p = computeProgress(full);
  const stageDays: Record<number, number> = {};
  const tierDays: string[] = [];
  const tierCount: Record<string, number> = {};
  for (const u of p.unlocks) {
    const w = byId.get(u.atWorkoutId);
    if (!w) continue;
    const d = dayOfWorkout(w);
    if (u.kind === 'stage') stageDays[+u.id] = d;
    if (u.kind === 'ability' && u.id !== 'forge-strike') {
      const fam = u.id.startsWith('ember') || u.id === 'bulwark' || u.id === 'forgefall' ? 'iron' : u.id === 'riposte' || u.id === 'centred-mind' || u.id === 'lotus-cascade' ? 'flow' : 'gale';
      tierCount[fam] = (tierCount[fam] ?? 0) + 1;
      tierDays.push(`${fam}${tierCount[fam]}@d${d}`);
    }
  }
  return { id, label, snaps, stageDays, tierDays, monotone: monotoneWeekly(full, 365) };
}

export interface TrainingOut {
  results: Record<string, ProfileResult>;
  extras: { rekindle: { returns: number; bonusLines: number; ratio: number }; duplicates: { dupLines: number; logged: number; sameXp: boolean } };
}

export function runTraining(T: Tolerances): TrainingOut {
  const results: Record<string, ProfileResult> = {};
  for (const p of TRAINING_PROFILES) results[p.id] = runProfile(p.id, p.label);
  const R = results;
  const sd = (id: string, stage: number) => R[id].stageDays[stage] ?? 9999;

  // Pacing
  T.check('Pacing', 'beginner-trained', 'Beginner 3x45: Trained (day)', sd('beginner', 1), 10, 21);
  T.check('Pacing', 'beginner-forged', 'Beginner 3x45: Forged (day)', sd('beginner', 2), 75, 120);
  T.check('Pacing', 'beginner-asc', 'Beginner 3x45: Ascendant (day)', sd('beginner', 3), 270, 365);
  T.check('Pacing', 'athlete-trained', 'Athlete 6x60: Trained (day)', sd('athlete', 1), 3, 10);
  T.check('Pacing', 'athlete-forged', 'Athlete 6x60: Forged (day)', sd('athlete', 2), 35, 60);
  T.check('Pacing', 'athlete-asc', 'Athlete 6x60: Ascendant (day)', sd('athlete', 3), 130, 200);

  // Anti-abuse
  const xp = (id: string, d: number) => R[id].snaps[d].forgeXp;
  T.check('Anti-abuse', 'excessive', 'Excessive 2x150/day XP / athlete XP, 90 d', xp('excessive', 90) / xp('athlete', 90), 0, 1.35);
  T.check('Anti-abuse', 'spam', 'Trivial spammer (10x5 min/day) XP, 365 d', xp('spammer', 365), 0, 0);
  const dupLedger = generate('duplicates', 365);
  const dupP = computeProgress(dupLedger);
  const dupLines = dupP.rewards.filter((r) => r.lines.some((l) => l.kind === 'duplicate')).length;
  T.check('Anti-abuse', 'dup-xp', 'Duplicate entries add XP over the single log (athlete), 365 d', xp('duplicates', 365) - xp('athlete', 365), 0, 0);
  T.check('Anti-abuse', 'dup-lines', 'Duplicate logs earn nothing and say so (share of extra logs)', dupLines / (dupLedger.length * 2 / 3), 1, 1);

  // Recovery weeks
  for (const d of [90, 365]) T.check('Recovery', `rec-${d}`, `Recovery-weeks XP / same-volume steady 3x60 XP, ${d} d`, xp('recovery', d) / xp('steady3', d), 0.85, 1.15);
  T.check('Recovery', 'rec-never-loses', 'Recovery weeks: XP, level, ratings, family points never fall (weekly checks; 1 = true)', R.recovery.monotone ? 1 : 0, 1, 1);
  T.check('Recovery', 'ret-never-loses', 'Returner: nothing is ever lost across the months off (1 = true)', R.returner.monotone ? 1 : 0, 1, 1);

  // Rekindle
  const ret = generate('returner', 365).sort((a, b) => a.performedAt.localeCompare(b.performedAt));
  const rp = computeProgress(ret);
  const rewardOf = new Map(rp.rewards.map((r) => [r.workoutId, r]));
  let returns = 0, bonusLines = 0;
  const ratios: number[] = [];
  for (let i = 1; i < ret.length; i++) {
    const gap = dayOfWorkout(ret[i]) - dayOfWorkout(ret[i - 1]);
    if (gap < 21) continue;
    returns++;
    const eff = (k: number) => rewardOf.get(ret[i + k].id)!.effort;
    for (let k = 0; k < 3; k++) if (rewardOf.get(ret[i + k].id)!.lines.some((l) => l.kind === 'rekindle-bonus')) bonusLines++;
    if (rewardOf.get(ret[i + 3].id)!.lines.some((l) => l.kind === 'rekindle-bonus')) bonusLines += 100; // must not leak
    ratios.push((eff(0) + eff(1) + eff(2)) / (eff(3) + eff(4) + eff(5)));
  }
  const ratio = ratios.reduce((s, x) => s + x, 0) / (ratios.length || 1);
  T.check('Recovery', 'rekindle-lines', 'Rekindle: bonus on exactly the first 3 sessions after each return (share)', bonusLines / (returns * 3 || 1), 1, 1);
  T.check('Recovery', 'rekindle-ratio', 'Rekindle: first 3 sessions back earn this many times the next 3', ratio, 1.3, 1.7, 'x');

  // Ratings at 365 days
  T.check('Ratings', 'beginner-top', 'Beginner top rating at 365 d', R.beginner.snaps[365].topRating, 35, 55);
  T.check('Ratings', 'athlete-top', 'Athlete top rating at 365 d', R.athlete.snaps[365].topRating, 60, 80);
  T.check('Ratings', 'max-top', 'Highest rating any profile reaches at 365 d', Math.max(...Object.values(R).map((r) => r.snaps[365].topRating)), 0, 95);

  // Archetypes
  const arche = (id: string, want: string, label: string) => T.check('Archetype', `arch-${id}`, `${label} ends as ${want} (1 = yes)`, R[id].snaps[365].archetype === want ? 1 : 0, 1, 1);
  arche('athlete', 'iron', 'Lifter');
  arche('runner', 'gale', 'Runner');
  arche('bodyweight', 'flow', 'Bodyweight athlete');
  arche('racket', 'flow+gale', 'Racket player');
  arche('hybrid', 'balanced', 'Balanced hybrid');
  arche('gale-iron', 'gale+iron', 'Gale+iron hybrid');
  arche('flow-iron', 'flow+iron', 'Flow+iron hybrid');
  arche('flow-gale', 'flow+gale', 'Flow+gale hybrid');

  return { results, extras: { rekindle: { returns, bonusLines, ratio }, duplicates: { dupLines, logged: dupLedger.length, sameXp: xp('duplicates', 365) === xp('athlete', 365) } } };
}

export { round };
