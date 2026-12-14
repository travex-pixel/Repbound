// Per-muscle-group physique. Pure and deterministic.
import type { Morphology, MuscleGroup, MuscleRecord, Physique, Target, Workout } from '../types';
import { DETAIL,type Detail,MUSCLE_GROUPS } from '../types';
import { muscleShares,parents,regionalShares } from '../workouts/muscles';

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export function muscleRecord(fill: (g: (typeof MUSCLE_GROUPS)[number]) => number): MuscleRecord {
  return Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, clamp01(fill(g))])) as MuscleRecord;
}

/**
 * The physique to draw. Uses morphology.muscles when present; otherwise derives one from the
 * aggregate fields (progress computed before the physique model, hand-made looks, the Studio).
 */
export function muscleMorphOf(m: Morphology): Physique {
  if (m.muscles) return { size: muscleRecord((g) => m.muscles!.size[g]), definition: muscleRecord((g) => m.muscles!.definition[g]) };
  const legacy: MuscleRecord = {
    arms: m.armMass,
    forearms: 0.85 * m.armMass,
    shoulders: m.shoulderWidth,
    chest: m.chestMass,
    back: 0.5 * m.chestMass + 0.5 * m.shoulderWidth,
    core: 0.5 * m.posture + 0.3 * m.leanness + 0.2 * m.chestMass,
    glutes: 0.9 * m.legMass,
    thighs: m.legMass,
    calves: 0.7 * m.legMass + 0.3 * m.leanness,
  };
  const size = muscleRecord((g) => legacy[g]);
  return { size, definition: muscleRecord((g) => 0.6 * m.leanness + 0.4 * size[g]) };
}

// ───────────── accumulation ─────────────

/**
 * Tuning. Stimulus = credited effort x muscle share. A 45 minute RPE 6 session is about 50 effort,
 * so one arm-focused session is about 40 stimulus.
 */
export const PHYSIQUE = {
  /** size = 1 - exp(-stimulus / sizeK). */
  sizeK: 1700,
  /** Most stimulus one group can bank in an ISO week; about 3-4 solid sessions reach it. */
  weeklyGroupCap: 140,
  /** A group trained again inside this window gets diminishing credit for the overlap. */
  repeatWindowMs: 20 * 3_600_000,
  repeatRate: 0.5,
  /** Share of effort that counts as size stimulus, by category (endurance work builds less bulk). */
  sizeFactor: { strength: 1, bodyweight: 1, run: 0.5, walk: 0.3, cycle: 0.5, swim: 0.5, racket: 0.5, sport: 0.5, mobility: 0.2 } as Record<Workout['category'], number>,
  /** Categories that raise the lean factor, and the most aerobic effort banked per week. */
  aerobic: ['run', 'cycle', 'swim', 'racket', 'sport', 'walk'] as readonly Workout['category'][],
  aerobicWeeklyCap: 175,
  leanK: 3000,
  /** Consistency: lean = 1 - exp(-activeWeeks / weeksK). */
  weeksK: 40,
  /** definition = wLean x lean + wWeeks x consistency + wSize x size. */
  wLean: 0.55,
  wWeeks: 0.25,
  wSize: 0.2,
};

// Optional session breakdown for the athlete screen. Never persisted or fed back into training.
export type RegionCredit = Partial<Record<Target, number>>;
export interface PhysiqueAccumulator {
  /** Credit one workout. `effort` is what the engine already credited (after its caps); `week` is its ISO week key. */
  add(w: Workout, effort: number, performedMs: number, week: string, breakdown?: RegionCredit): void;
  result(): Physique;
}

/** Feed workouts in chronological order. Size and definition only ever grow. */
export function createPhysiqueAccumulator(precise=false): PhysiqueAccumulator {
  const P = PHYSIQUE;
  const fine=Object.fromEntries(DETAIL.map(k=>[k,0])) as Record<Detail,number>
  const stim = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 0])) as MuscleRecord;
  const weekBank = new Map<string, MuscleRecord>();
  const last = new Map<MuscleGroup, { ms: number; stim: number }>();
  const aeroWeek = new Map<string, number>();
  const weeks = new Set<string>();
  let aero = 0;

  return {
    add(w, effort, ms, week, breakdown) {
      if (!(effort > 0)) return;
      weeks.add(week);
      const shares = muscleShares(w);
      const parts=precise?regionalShares(w):null
      const sf = P.sizeFactor[w.category] ?? 1;
      let bank = weekBank.get(week);
      if (!bank) weekBank.set(week, (bank = muscleRecord(() => 0)));
      for (const g of MUSCLE_GROUPS) {
        let s = effort * shares[g] * sf;
        if (s <= 0) continue;
        const prev = last.get(g);
        if (prev && ms - prev.ms >= 0 && ms - prev.ms < P.repeatWindowMs) s -= (1 - P.repeatRate) * Math.min(s, prev.stim);
        last.set(g, { ms, stim: effort * shares[g] * sf });
        const room = Math.max(0, P.weeklyGroupCap - bank[g]);
        const credit = Math.min(s, room);
        bank[g] += credit;
        stim[g] += credit;
        // Divide the existing capped budget. Never award an extra set of points.
        if (breakdown && credit > 0) {
          const broad = parts ? credit * parts[g] / shares[g] : credit;
          if (broad > 0) breakdown[g] = broad;
        }
        if (parts) for (const k of DETAIL) {
          if (parents[k] !== g) continue;
          const specific = credit * parts[k] / shares[g];
          fine[k] += specific;
          if (breakdown && specific > 0) breakdown[k] = specific;
        }
      }
      if (P.aerobic.includes(w.category)) {
        const used = aeroWeek.get(week) ?? 0;
        const credit = Math.min(effort, Math.max(0, P.aerobicWeeklyCap - used));
        aeroWeek.set(week, used + credit);
        aero += credit;
      }
    },
    result() {
      const size = muscleRecord((g) => 1 - Math.exp(-stim[g] / P.sizeK));
      const lean = 1 - Math.exp(-aero / P.leanK);
      const consistency = 1 - Math.exp(-weeks.size / P.weeksK);
      const detail=Object.fromEntries(DETAIL.map(k=>[k,1-Math.exp(-fine[k]/P.sizeK)])) as Record<Detail,number>
      return { ...(precise?{detail}:{}),size, definition: muscleRecord((g) => P.wLean * lean + P.wWeeks * consistency + P.wSize * size[g]) };
    },
  };
}
