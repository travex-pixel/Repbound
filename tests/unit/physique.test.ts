import { describe, expect, it } from 'vitest';
import { computeProgress } from '../../src/core/progression';
import { MUSCLE_GROUPS } from '../../src/core/types';
import type { ExerciseSet, MuscleRecord, Workout } from '../../src/core/types';
import { EXERCISES } from '../../src/core/workouts/catalog';
import { categoryShares, exerciseShares, muscleShares } from '../../src/core/workouts/muscles';
import { createPhysiqueAccumulator, muscleMorphOf } from '../../src/core/character/physique';

const mk = (id: string, performedAt: string, over: Partial<Workout> = {}): Workout => ({
  id, performedAt, loggedAt: performedAt, category: 'strength', durationMin: 45, rpe: 6, source: { kind: 'manual' }, ...over,
});
const START = '2026-01-05'; // a Monday
const dayN = (k: number) => new Date(Date.parse(START + 'T00:00:00Z') + k * 86_400_000).toISOString().slice(0, 10);
const at = (k: number, time = '07:00') => `${dayN(k)}T${time}:00+10:00`;
const sets = (...ids: string[]): ExerciseSet[] => ids.map((exerciseId) => ({ exerciseId, sets: 4, reps: 8, loadKg: 40 }));

type Session = (i: number) => Partial<Workout>;
/** `perWeek` sessions a week on Mon/Tue/Wed... for `weeks` weeks; session i of the history is built by `make`. */
function history(weeks: number, perWeek: number, make: Session, prefix = 'w'): Workout[] {
  const out: Workout[] = [];
  const days = [0, 2, 4, 1, 3, 5, 6];
  let i = 0;
  for (let wk = 0; wk < weeks; wk++) {
    for (let s = 0; s < perWeek; s++, i++) out.push(mk(`${prefix}${i}`, at(wk * 7 + days[s]), make(i)));
  }
  return out;
}
const rotate = (...ss: Partial<Workout>[]): Session => (i) => ss[i % ss.length];

const ARMS: Partial<Workout> = { exercises: sets('bicep-curl', 'tricep-extension') };
const CHEST: Partial<Workout> = { exercises: sets('bench-press', 'incline-press', 'dumbbell-bench-press') };
const LEGS: Partial<Workout> = { exercises: sets('squat', 'leg-press', 'leg-curl') };
const RUN: Partial<Workout> = { category: 'run', durationMin: 45, distanceKm: 8 };
const CYCLE: Partial<Workout> = { category: 'cycle', durationMin: 45, distanceKm: 18 };
const FULLBODY = [
  { exercises: sets('bench-press', 'row', 'squat') },
  { exercises: sets('deadlift', 'overhead-press', 'pull-up') },
  { exercises: sets('leg-press', 'dumbbell-row', 'push-up', 'calf-raise') },
  { exercises: sets('bicep-curl', 'plank', 'hip-thrust') },
] as Partial<Workout>[];

const profiles: Record<string, (weeks: number) => Workout[]> = {
  arms: (w) => history(w, 3, rotate(ARMS)),
  chest: (w) => history(w, 3, rotate(CHEST)),
  legs: (w) => history(w, 3, rotate(LEGS)),
  endurance: (w) => history(w, 3, rotate(RUN, CYCLE, RUN)),
  balanced: (w) => history(w, 3, rotate(...FULLBODY, RUN)),
  novice: (w) => history(Math.min(w, 1), 1, rotate(FULLBODY[0])),
};
const phys = (ws: Workout[]) => computeProgress(ws).morphology.muscles!;
const mean = (r: MuscleRecord) => MUSCLE_GROUPS.reduce((s, g) => s + r[g], 0) / MUSCLE_GROUPS.length;
const top = (r: MuscleRecord) => MUSCLE_GROUPS.reduce((a, g) => (r[g] > r[a] ? g : a), MUSCLE_GROUPS[0]);

describe('muscle weights', () => {
  it('every catalogue exercise has weights summing to 1', () => {
    for (const e of EXERCISES) {
      const s = exerciseShares(e.id);
      expect(Object.values(s).reduce((a, b) => a + b, 0), e.id).toBeCloseTo(1, 9);
      expect(Object.values(s).every((v) => v >= 0)).toBe(true);
    }
  });
  it('catalogue rows are explicit, not fallbacks', () => {
    expect(exerciseShares('bench-press').chest).toBeCloseTo(0.5);
    expect(exerciseShares('squat').thighs).toBeCloseTo(0.5);
    expect(exerciseShares('deadlift').back).toBeCloseTo(0.3);
    expect(exerciseShares('pull-up').back).toBeCloseTo(0.5);
    expect(exerciseShares('bicep-curl').arms).toBeCloseTo(0.85);
    expect(exerciseShares('calf-raise').calves).toBe(1);
  });
  it('unknown ids fall back to category and region defaults that sum to 1', () => {
    const s = muscleShares(mk('a', at(0), { exercises: [{ exerciseId: 'mystery', sets: 3, reps: 10 }], region: 'lower' }));
    expect(Object.values(s).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(s.thighs).toBeGreaterThan(s.chest);
  });
  it('every category and region default sums to 1', () => {
    for (const c of ['strength', 'run', 'walk', 'cycle', 'swim', 'racket', 'sport', 'mobility', 'bodyweight'] as const) {
      for (const r of [undefined, 'upper', 'lower', 'full', 'core'] as const) {
        expect(Object.values(categoryShares(c, r)).reduce((a, b) => a + b, 0), `${c}/${r}`).toBeCloseTo(1, 9);
      }
    }
    expect(categoryShares('strength', 'core').core).toBeGreaterThan(0.5);
    expect(categoryShares('run').thighs).toBeGreaterThan(categoryShares('run').arms);
  });
  it('shares split by volume with a bounded load factor, never raw kg', () => {
    const a = muscleShares(mk('a', at(0), { exercises: [{ exerciseId: 'bicep-curl', sets: 3, reps: 10, loadKg: 20 }, { exerciseId: 'calf-raise', sets: 3, reps: 10, loadKg: 20 }] }));
    expect(a.arms).toBeCloseTo(0.425, 6);
    expect(a.calves).toBeCloseTo(0.5, 6);
    const heavy = muscleShares(mk('a', at(0), { exercises: [{ exerciseId: 'bicep-curl', sets: 3, reps: 10, loadKg: 5000 }, { exerciseId: 'calf-raise', sets: 3, reps: 10, loadKg: 20 }] }));
    expect(heavy.arms / heavy.calves).toBeLessThan(2); // bounded
  });
  it('compound lifts raise several groups', () => {
    const p = phys(history(8, 3, rotate({ exercises: sets('deadlift') })));
    const raised = MUSCLE_GROUPS.filter((g) => p.size[g] > 0.1);
    expect(raised.length).toBeGreaterThanOrEqual(4);
  });
});

describe('physique model', () => {
  it('is present, bounded and neutral for an empty ledger', () => {
    const p = phys([]);
    for (const g of MUSCLE_GROUPS) {
      expect(p.size[g]).toBe(0);
      expect(p.definition[g]).toBe(0);
    }
    for (const w of [4, 52, 150]) for (const f of Object.values(profiles)) {
      const q = phys(f(w));
      for (const g of MUSCLE_GROUPS) for (const v of [q.size[g], q.definition[g]]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    }
  });
  it('muscleMorphOf returns the computed physique', () => {
    const m = computeProgress(profiles.arms(8)).morphology;
    expect(muscleMorphOf(m).size).toEqual(m.muscles!.size);
  });
  it('is deterministic and independent of input order', () => {
    const ws = profiles.balanced(20);
    expect(computeProgress(ws)).toEqual(computeProgress(JSON.parse(JSON.stringify(ws))));
    const shuffled = [...ws].sort((a, b) => ((a.id.length * 7919 + a.id.charCodeAt(1)) % 13) - ((b.id.length * 7919 + b.id.charCodeAt(1)) % 13));
    expect(computeProgress(shuffled).morphology).toEqual(computeProgress(ws).morphology);
    expect(computeProgress([...ws, ...ws]).morphology).toEqual(computeProgress(ws).morphology);
  });
  it('leaves the aggregate morphology fields unchanged by the physique model', () => {
    const m = computeProgress(profiles.arms(12)).morphology;
    expect(m.armMass).toBeGreaterThan(0);
    expect(Object.keys(m).sort()).toEqual(['armMass', 'chestMass', 'leanness', 'legMass', 'muscles', 'posture', 'shoulderWidth']);
  });

  it('each specialist\'s target group is its highest size', () => {
    expect(top(phys(profiles.arms(26)).size)).toBe('arms');
    expect(top(phys(profiles.chest(26)).size)).toBe('chest');
    expect(['thighs']).toContain(top(phys(profiles.legs(26)).size));
    expect(['thighs', 'glutes', 'calves']).toContain(top(phys(profiles.endurance(26)).size));
  });
  it('arm and leg specialists at about the same level differ clearly', () => {
    const a = computeProgress(profiles.arms(26)), l = computeProgress(profiles.legs(26));
    expect(Math.abs(a.forgeXp - l.forgeXp) / a.forgeXp).toBeLessThan(0.05);
    expect(a.morphology.muscles!.size.arms - a.morphology.muscles!.size.thighs).toBeGreaterThanOrEqual(0.3);
    expect(l.morphology.muscles!.size.thighs - l.morphology.muscles!.size.arms).toBeGreaterThanOrEqual(0.3);
  });
  it('balanced training leaves no group above twice the mean', () => {
    for (const weeks of [12, 52]) {
      const s = phys(profiles.balanced(weeks)).size;
      for (const g of MUSCLE_GROUPS) expect(s[g], `${g}@${weeks}`).toBeLessThanOrEqual(2 * mean(s));
    }
  });
  it('endurance work gives high definition and moderate leg size; heavy lifting gives size without it', () => {
    const e = phys(profiles.endurance(52)), c = phys(profiles.chest(52)), l = phys(profiles.legs(52));
    expect(mean(e.definition)).toBeGreaterThan(mean(c.definition));
    expect(mean(e.definition)).toBeGreaterThan(mean(l.definition));
    expect(mean(e.definition)).toBeGreaterThan(0.7);
    expect(e.size.thighs).toBeGreaterThan(0.3);
    expect(e.size.thighs).toBeLessThan(0.75);
    expect(c.size.chest).toBeGreaterThan(0.6);
    expect(mean(c.definition)).toBeGreaterThan(0.15);
    expect(mean(c.definition)).toBeLessThan(0.5);
  });
  it('a novice gets near zero for both', () => {
    const n = phys(profiles.novice(1));
    for (const g of MUSCLE_GROUPS) { expect(n.size[g]).toBeLessThan(0.05); expect(n.definition[g]).toBeLessThan(0.05); }
  });

  it('the weekly cap holds: 7 sessions a week do not beat 4', () => {
    const four = phys(history(12, 4, rotate(ARMS))).size.arms;
    const seven = phys(history(12, 7, rotate(ARMS))).size.arms;
    expect(seven).toBeLessThanOrEqual(four + 1e-6);
  });
  it('a second session for a group within 20 hours earns diminishing credit', () => {
    const solo = phys([mk('a', at(0, '07:00'), ARMS)]).size.arms;
    const twice = phys([mk('a', at(0, '07:00'), ARMS), mk('b', at(0, '17:00'), { ...ARMS, durationMin: 50 })]).size.arms;
    const apart = phys([mk('a', at(0, '07:00'), ARMS), mk('b', at(2, '07:00'), { ...ARMS, durationMin: 50 })]).size.arms;
    expect(twice).toBeGreaterThan(solo);
    expect(twice).toBeLessThan(apart);
  });
  it('adding a workout never lowers any size or definition', () => {
    const base = profiles.balanced(10);
    const before = phys(base);
    // Appended after the history, so the engine's own rest bonus for later sessions is not in play.
    const extras = [
      mk('x1', at(10 * 7 + 2, '19:00'), ARMS), mk('x2', at(10 * 7 + 9, '12:00'), RUN), mk('x3', at(10 * 7 + 70), CHEST), mk('x4', at(10 * 7 + 3, '07:30'), { category: 'mobility' }),
    ];
    for (const x of extras) {
      const after = phys([...base, x]);
      for (const g of MUSCLE_GROUPS) {
        expect(after.size[g]).toBeGreaterThanOrEqual(before.size[g] - 1e-12);
        expect(after.definition[g]).toBeGreaterThanOrEqual(before.definition[g] - 1e-12);
      }
    }
    // The accumulator itself, with fixed efforts: inserting a session anywhere, including inside a
    // 20 hour window, never lowers the result.
    const feed = (list: { w: Workout; ms: number; week: string }[]) => {
      const acc = createPhysiqueAccumulator();
      [...list].sort((a, b) => a.ms - b.ms).forEach((e) => acc.add(e.w, 40, e.ms, e.week));
      return acc.result();
    };
    const H = 3_600_000, t0 = Date.parse('2026-03-02T07:00:00Z');
    const e = (id: string, h: number, w: Partial<Workout> = ARMS) => ({ w: mk(id, at(0), w), ms: t0 + h * H, week: h < 150 ? '2026-W10' : '2026-W11' });
    const fixed = [e('a', 0), e('c', 24), e('d', 60, CHEST), e('f', 100, RUN)];
    const ref = feed(fixed);
    for (const h of [5, 12, 23, 30, 59, 61, 99, 101, 140, 200]) {
      for (const w of [ARMS, CHEST, RUN, { category: 'walk' as const }]) {
        const after = feed([...fixed, e('ins', h, w)]);
        for (const g of MUSCLE_GROUPS) {
          expect(after.size[g], `${g}@${h}`).toBeGreaterThanOrEqual(ref.size[g] - 1e-12);
          expect(after.definition[g]).toBeGreaterThanOrEqual(ref.definition[g] - 1e-12);
        }
      }
    }
    // and along a growing history
    let prev = phys([]);
    for (const w of [1, 2, 4, 8, 16, 30]) {
      const cur = phys(profiles.endurance(w));
      for (const g of MUSCLE_GROUPS) { expect(cur.size[g]).toBeGreaterThanOrEqual(prev.size[g]); expect(cur.definition[g]).toBeGreaterThanOrEqual(prev.definition[g]); }
      prev = cur;
    }
  });
  it('resting never costs anything: a long gap changes nothing', () => {
    const base = profiles.arms(8);
    const gap = [...base, mk('late', at(8 * 7 + 400), { category: 'mobility', durationMin: 5 })];
    const a = phys(base), b = phys(gap);
    for (const g of MUSCLE_GROUPS) { expect(b.size[g]).toBeGreaterThanOrEqual(a.size[g]); expect(b.definition[g]).toBeGreaterThanOrEqual(a.definition[g]); }
  });

  describe('tuning targets (3 focused sessions a week)', () => {
    it('size of the trained group: >= .25 at 4 weeks, >= .55 at 12, >= .85 at 52', () => {
      expect(phys(profiles.arms(4)).size.arms).toBeGreaterThanOrEqual(0.25);
      expect(phys(profiles.arms(12)).size.arms).toBeGreaterThanOrEqual(0.55);
      expect(phys(profiles.arms(52)).size.arms).toBeGreaterThanOrEqual(0.85);
    });
    it('nothing reaches 1.0 in under about two years', () => {
      for (const f of Object.values(profiles)) {
        const p = phys(f(104));
        for (const g of MUSCLE_GROUPS) expect(p.size[g]).toBeLessThan(0.9999);
      }
      expect(phys(profiles.arms(52)).size.arms).toBeLessThan(0.99);
    });
    it('one session gives a small, nonzero change', () => {
      const p = phys([mk('a', at(0), ARMS)]);
      expect(p.size.arms).toBeGreaterThan(0.005);
      expect(p.size.arms).toBeLessThan(0.08);
    });
    it('untrained groups stay low', () => {
      for (const w of [12, 52]) expect(phys(profiles.arms(w)).size.thighs).toBeLessThanOrEqual(0.1);
    });
  });
});

describe('physique and the weekly XP cap', () => {
  it('a late-week session still builds the muscles it trained, even after a big week', () => {
    const big: Partial<Workout> = { ...CHEST, durationMin: 75, rpe: 8 };
    const legs: Partial<Workout> = { ...LEGS, durationMin: 60, rpe: 7 };
    const legsLast: Workout[] = [];
    const legsFirst: Workout[] = [];
    for (let wk = 0; wk < 8; wk++) {
      for (let d = 0; d < 5; d++) legsLast.push(mk(`a${wk}-${d}`, at(wk * 7 + d), big));
      legsLast.push(mk(`a${wk}-legs`, at(wk * 7 + 5), legs));
      legsFirst.push(mk(`b${wk}-legs`, at(wk * 7), legs));
      for (let d = 1; d < 6; d++) legsFirst.push(mk(`b${wk}-${d}`, at(wk * 7 + d), big));
    }
    const late = computeProgress(legsLast);
    const early = computeProgress(legsFirst);
    // XP is capped for the week, so the Saturday session earns less XP than the Monday one...
    expect(late.rewards.find((r) => r.workoutId === 'a0-legs')!.xp).toBeLessThan(early.rewards.find((r) => r.workoutId === 'b0-legs')!.xp);
    // ...but the legs it trained grow about as much as when they are trained first.
    const lt = muscleMorphOf(late.morphology).size.thighs;
    const et = muscleMorphOf(early.morphology).size.thighs;
    expect(lt).toBeGreaterThan(0.15);
    expect(lt).toBeGreaterThan(0.8 * et);
  });
});
