import { describe, expect, it } from 'vitest';
import { computeProgress, diffProgress, levelForXp, RULES, RULES_VERSION } from '../../src/core/progression';
import type { ActivityCategory, Workout } from '../../src/core/types';

const mk = (id: string, performedAt: string, over: Partial<Workout> = {}): Workout => ({
  id, performedAt, loggedAt: performedAt, category: 'strength', durationMin: 45, rpe: 6, source: { kind: 'manual' }, ...over,
});
const at = (day: string, time = '07:00') => `${day}T${time}:00+10:00`;
const dayN = (start: string, k: number) => new Date(Date.parse(start + 'T00:00:00Z') + k * 86_400_000).toISOString().slice(0, 10);
const rewardOf = (p: ReturnType<typeof computeProgress>, id: string) => p.rewards.find((r) => r.workoutId === id)!;
const has = (p: ReturnType<typeof computeProgress>, kind: string, label: RegExp) => rewardLinesOf(p).some((l) => l.kind === kind && label.test(l.label));
const rewardLinesOf = (p: ReturnType<typeof computeProgress>) => p.rewards.flatMap((r) => r.lines);

describe('basics', () => {
  it('empty ledger is a fresh hero', () => {
    const p = computeProgress([]);
    expect(p).toMatchObject({ rulesVersion: RULES_VERSION, forgeXp: 0, level: 1, stage: 0, sanctuaryTier: 0 });
    expect(p.archetype.id).toBe('balanced');
    expect(Object.values(p.attributes).every((v) => v === RULES.rating.floor)).toBe(true);
  });
  it('a 45 minute RPE 6 strength session: 45 x 1.1 = 49.5 effort, 495 xp', () => {
    const p = computeProgress([mk('a', at('2026-12-01'))]);
    expect(p.rewards[0].effort).toBeCloseTo(49.5);
    expect(p.forgeXp).toBe(495);
    expect(p.unlocks[0]).toMatchObject({ kind: 'ability', id: 'forge-strike', atWorkoutId: 'a' });
  });
  it('session curve gives diminishing returns beyond 45 minutes', () => {
    const e = (m: number) => computeProgress([mk('a', at('2026-12-01'), { durationMin: m })]).rewards[0].effort;
    expect(e(90)).toBeLessThan(2 * e(45));
    expect(e(600)).toBeLessThan(85 * 1.1 + 1);
  });
  it('rejects unsupported rules versions rather than lying', () => {
    expect(() => computeProgress([], { rulesVersion: 99 })).toThrow();
    expect(computeProgress([], { rulesVersion: 2 }).rulesVersion).toBe(RULES_VERSION);
  });
  it('pace guard fixes unit mistakes but never inflates honest logs', () => {
    const mistake = computeProgress([mk('a', at('2026-12-01'), { category: 'run', durationMin: 5, distanceKm: 5 })]);
    const honest = computeProgress([mk('a', at('2026-12-01'), { category: 'run', durationMin: 25, distanceKm: 5 })]);
    expect(mistake.rewards[0].effort).toBeCloseTo(33); // 30 min x 1.1
    expect(honest.rewards[0].effort).toBeCloseTo(27.5); // 25 min x 1.1
  });
  it('strength sets floor raises short logged durations', () => {
    const p = computeProgress([mk('a', at('2026-12-01'), { durationMin: 10, exercises: [{ exerciseId: 'squat', sets: 12, reps: 5 }] })]);
    expect(p.rewards[0].effort).toBeCloseTo(30 * 1.1);
  });
  it('walk is scaled 0.6 and RPE-capped at 7', () => {
    const p = computeProgress([mk('a', at('2026-12-01'), { category: 'walk', durationMin: 40, rpe: 10 })]);
    expect(p.rewards[0].effort).toBeCloseTo(40 * 1.2 * 0.6);
  });
});

describe('determinism and idempotency', () => {
  const ledger = [
    mk('c', at('2026-12-03'), { category: 'run', durationMin: 30 }),
    mk('a', at('2026-12-01')),
    mk('b', at('2026-12-02'), { category: 'mobility', durationMin: 30 }),
    mk('d', at('2026-12-05'), { category: 'sport', durationMin: 60 }),
  ];
  it('same input gives deep-equal output', () => {
    expect(computeProgress(ledger)).toEqual(computeProgress(JSON.parse(JSON.stringify(ledger))));
  });
  it('is independent of input order', () => {
    expect(computeProgress([...ledger].reverse())).toEqual(computeProgress(ledger));
    expect(computeProgress([ledger[2], ledger[0], ledger[3], ledger[1]])).toEqual(computeProgress(ledger));
  });
  it('does not mutate its input', () => {
    const copy = JSON.stringify(ledger);
    computeProgress(ledger);
    expect(JSON.stringify(ledger)).toBe(copy);
  });
  it('a repeated id is ignored', () => {
    const once = computeProgress([ledger[1]]);
    const twice = computeProgress([ledger[1], { ...ledger[1] }]);
    expect(twice).toEqual(once);
    expect(twice.rewards).toHaveLength(1);
  });
});

describe('duplicates, short sessions and limits', () => {
  it('flags a near-identical entry within 10 minutes and earns nothing', () => {
    const p = computeProgress([mk('a', at('2026-12-01', '07:00')), mk('b', at('2026-12-01', '07:08'), { durationMin: 47 })]);
    expect(rewardOf(p, 'b').xp).toBe(0);
    expect(rewardOf(p, 'b').lines[0].kind).toBe('duplicate');
    expect(p.totals.sessions).toBe(1);
  });
  it('is not a duplicate when category, time or duration differ', () => {
    const base = mk('a', at('2026-12-01', '07:00'));
    for (const other of [mk('b', at('2026-12-01', '07:08'), { category: 'run' }), mk('b', at('2026-12-01', '07:20')), mk('b', at('2026-12-01', '07:08'), { durationMin: 60 })]) {
      expect(rewardOf(computeProgress([base, other]), 'b').lines.some((l) => l.kind === 'duplicate')).toBe(false);
    }
  });
  it('under 8 minutes earns nothing but counts as activity', () => {
    const p = computeProgress([mk('a', at('2026-12-01'), { durationMin: 7 })]);
    expect(p.forgeXp).toBe(0);
    expect(p.rewards[0].lines[0].kind).toBe('too-short');
    expect(p.totals).toMatchObject({ sessions: 1, activeDays: 1, minutes: 7 });
    expect(computeProgress([mk('a', at('2026-12-01'), { durationMin: 8 })]).forgeXp).toBeGreaterThan(0);
  });
  it('daily limit: 100 full, 100-160 half, then nothing', () => {
    // each run: 60 min x 1.1 = 66 effort (curve: 45 + 40(1-e^-0.375)=57.5 -> effort 63.2); use steady blocks
    const ws = [0, 1, 2].map((i) => mk('r' + i, at('2026-12-01', `${String(6 + i * 2).padStart(2, '0')}:00`), { category: 'run', durationMin: 45, rpe: 6 }));
    const p = computeProgress(ws);
    const e = ws.map((w) => rewardOf(p, w.id).effort);
    expect(e[0]).toBeCloseTo(49.5);
    expect(e[1]).toBeCloseTo(49.5); // total 99
    expect(e[2]).toBeCloseTo(1 + 0.5 * 48.5, 1); // 1 full + half of the rest
    expect(has(p, 'daily-limit', /spent for today/)).toBe(true);
    expect(e[0] + e[1] + e[2]).toBeLessThanOrEqual(160);
    const lots = computeProgress(Array.from({ length: 3 }, (_, i) => mk('q' + i, at('2026-12-01', `${String(6 + i * 3).padStart(2, '0')}:00`), { durationMin: 90, rpe: 10 })));
    expect(lots.rewards.reduce((s, r) => s + r.effort, 0)).toBeLessThanOrEqual(130 + 1e-9); // 100 + 50% of the next 60
  });
  it('weekly limit: nothing beyond 800 effort in an ISO week', () => {
    // 6 days x 2 sessions of 55 effort-ish each: heavy enough to pass 800 well before the week ends
    const ws: Workout[] = [];
    for (let d = 0; d < 7; d++) for (let s = 0; s < 2; s++) ws.push(mk(`w${d}-${s}`, at(dayN('2026-12-07', d), `0${7 + s * 4}:00`.slice(-5)), { durationMin: 60, rpe: 10 }));
    const p = computeProgress(ws);
    expect(p.rewards.reduce((s, r) => s + r.effort, 0)).toBeLessThanOrEqual(800 + 1e-9);
    expect(has(p, 'weekly-limit', /big week/)).toBe(true);
    const last = p.rewards[p.rewards.length - 1];
    expect(last.effort).toBeLessThan(p.rewards[0].effort);
  });
  it('spam rule: 4th and 5th sessions of a day at 50%, 6th+ at nothing', () => {
    const ws = Array.from({ length: 7 }, (_, i) => mk('s' + i, at('2026-12-01', `${String(6 + i * 2).padStart(2, '0')}:00`), { category: 'mobility', durationMin: 10, rpe: 4 }));
    const e = computeProgress(ws).rewards.map((r) => r.effort);
    expect(e[0]).toBeCloseTo(10 * 0.9 * 0.5);
    expect(e[3]).toBeCloseTo(e[0] * 0.5);
    expect(e[4]).toBeCloseTo(e[0] * 0.5);
    expect(e[5]).toBe(0);
    expect(e[6]).toBe(0);
  });
});

describe('bonuses', () => {
  it('rest bonus: +10% per full rest day, max +20%', () => {
    const p = computeProgress([mk('a', at('2026-12-01')), mk('b', at('2026-12-03')), mk('c', at('2026-12-07')), mk('d', at('2026-12-08'))]);
    expect(rewardOf(p, 'a').effort).toBeCloseTo(49.5);
    expect(rewardOf(p, 'b').effort).toBeCloseTo(49.5 * 1.1, 1);
    expect(rewardOf(p, 'c').effort).toBeCloseTo(49.5 * 1.2, 1);
    expect(rewardOf(p, 'd').effort).toBeCloseTo(49.5, 1);
    expect(rewardOf(p, 'c').lines.some((l) => l.kind === 'rest-bonus')).toBe(true);
  });
  it('rekindle: +50% for 3 sessions after 21+ days away, then back to normal', () => {
    const ws = [mk('a', at('2026-10-01')), mk('b', at('2026-11-01')), mk('c', at('2026-11-02')), mk('d', at('2026-11-03')), mk('e', at('2026-11-04')), mk('f', at('2026-11-05'))];
    const p = computeProgress(ws);
    for (const id of ['b', 'c', 'd']) expect(rewardOf(p, id).lines.some((l) => l.kind === 'rekindle-bonus'), id).toBe(true);
    for (const id of ['e', 'f']) expect(rewardOf(p, id).lines.some((l) => l.kind === 'rekindle-bonus'), id).toBe(false);
    expect(rewardOf(p, 'c').effort).toBeCloseTo(49.5 * 1.5, 1);
    expect(rewardOf(computeProgress([mk('a', at('2026-10-01')), mk('b', at('2026-10-20'))]), 'b').lines.some((l) => l.kind === 'rekindle-bonus')).toBe(false);
  });
  it('personal best: +15% against your own previous best; the first log is only a baseline', () => {
    const lift = (id: string, day: string, kg: number) => mk(id, at(day), { exercises: [{ exerciseId: 'bench-press', sets: 3, reps: 5, loadKg: kg }] });
    const p = computeProgress([lift('a', '2026-12-01', 40), lift('b', '2026-12-02', 40), lift('c', '2026-12-03', 42.5)]);
    expect(rewardOf(p, 'a').personalBests).toEqual([]);
    expect(rewardOf(p, 'b').personalBests).toEqual([]);
    expect(rewardOf(p, 'c').personalBests).toEqual([{ exerciseId: 'bench-press', previousBestKg: 40, newBestKg: 42.5 }]);
    expect(rewardOf(p, 'c').lines.some((l) => l.kind === 'personal-best')).toBe(true);
    expect(rewardOf(p, 'c').effort / rewardOf(p, 'b').effort).toBeCloseTo(1.15, 1);
    expect(p.personalBests['bench-press']).toBe(42.5);
  });
  it('lifting more is not rewarded beyond personal bests', () => {
    const light = computeProgress([mk('a', at('2026-12-01'), { exercises: [{ exerciseId: 'squat', sets: 4, reps: 5, loadKg: 20 }] })]);
    const heavy = computeProgress([mk('a', at('2026-12-01'), { exercises: [{ exerciseId: 'squat', sets: 4, reps: 5, loadKg: 300 }] })]);
    expect(heavy.rewards[0].xp).toBe(light.rewards[0].xp);
  });
  it('mastery comes from consistency: daily, 3-day weeks and variety', () => {
    const ws = [mk('a', at('2026-12-07')), mk('b', at('2026-12-09'), { category: 'run' }), mk('c', at('2026-12-11'), { category: 'mobility' })];
    const p = computeProgress(ws);
    expect(rewardOf(p, 'a').attributeXp.mastery).toBe(6 + 4);
    expect(rewardOf(p, 'b').attributeXp.mastery).toBe(6 + 4);
    expect(rewardOf(p, 'c').attributeXp.mastery).toBe(6 + 12 + 4);
    expect(p.attributeXp.mastery).toBe(10 + 10 + 22);
  });
});

describe('ratings, morphology and absurd input', () => {
  it('stay bounded with a year of 5 x 600 minute sessions per day', () => {
    const ws: Workout[] = [];
    const cats: ActivityCategory[] = ['strength', 'run', 'cycle', 'swim', 'bodyweight', 'racket', 'sport', 'mobility', 'walk'];
    for (let d = 0; d < 365; d++) for (let s = 0; s < 5; s++) {
      ws.push(mk(`x${d}-${s}`, at(dayN('2026-01-01', d), `${String(2 + s * 4).padStart(2, '0')}:00`), { category: cats[(d + s) % cats.length], durationMin: 600, rpe: 10, distanceKm: 300 }));
    }
    const p = computeProgress(ws);
    for (const v of Object.values(p.attributes)) { expect(v).toBeLessThanOrEqual(100); expect(v).toBeGreaterThanOrEqual(3); }
    for (const v of Object.values({ ...p.morphology, muscles: undefined }).filter((x) => x !== undefined)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(Number.isFinite(p.forgeXp)).toBe(true);
    // weekly cap bounds the whole year: 53 weeks x 800 effort x 10 xp
    expect(p.forgeXp).toBeLessThanOrEqual(53 * 800 * 10);
    const share = Object.values(p.familyShare);
    expect(share.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
  it('morphology follows the training that built it', () => {
    const lifter = computeProgress(Array.from({ length: 40 }, (_, i) => mk('l' + i, at(dayN('2026-01-01', i * 2)), { region: 'upper' })));
    const runner = computeProgress(Array.from({ length: 40 }, (_, i) => mk('r' + i, at(dayN('2026-01-01', i * 2)), { category: 'run' })));
    expect(lifter.morphology.armMass).toBeGreaterThan(runner.morphology.armMass);
    expect(runner.morphology.leanness).toBeGreaterThan(lifter.morphology.leanness);
  });
});

describe('edits and deletes recompute transparently', () => {
  const ledger = Array.from({ length: 12 }, (_, i) => mk('w' + i, at(dayN('2026-12-01', i * 2))));
  it('editing a duration changes the rewards', () => {
    const edited = ledger.map((w) => (w.id === 'w3' ? { ...w, durationMin: 20 } : w));
    const a = computeProgress(ledger), b = computeProgress(edited);
    expect(rewardOf(b, 'w3').xp).toBeLessThan(rewardOf(a, 'w3').xp);
    expect(b.forgeXp).toBeLessThan(a.forgeXp);
  });
  it('deleting a workout removes its reward and its unlocks', () => {
    const big = Array.from({ length: 5 }, (_, i) => mk('g' + i, at(dayN('2026-12-01', i * 3)), { durationMin: 120, rpe: 10 }));
    const a = computeProgress(big);
    expect(a.unlocks.some((u) => u.kind === 'stage' && u.id === '1')).toBe(true);
    const idx = a.unlocks.find((u) => u.kind === 'stage' && u.id === '1')!.atWorkoutId;
    const b = computeProgress(big.filter((w) => w.id !== idx));
    expect(b.rewards.find((r) => r.workoutId === idx)).toBeUndefined();
    expect(b.unlocks.some((u) => u.atWorkoutId === idx)).toBe(false);
    expect(b.forgeXp).toBeLessThan(a.forgeXp);
  });
});

describe('levels, stages, families and unlocks', () => {
  it('level curve: XP(L) = base (L-1)^exponent', () => {
    const { base, exponent } = RULES.level;
    const xp = (l: number) => base * Math.pow(l - 1, exponent);
    expect(levelForXp(0)).toEqual({ level: 1, progress: 0 });
    expect(levelForXp(xp(2) - 1).level).toBe(1);
    expect(levelForXp(xp(2)).level).toBe(2);
    expect(levelForXp(xp(4)).level).toBe(4);
    expect(levelForXp(xp(4) - 1).level).toBe(3);
    expect(levelForXp(xp(12)).level).toBe(12);
    expect(levelForXp(xp(25)).level).toBe(25);
    const mid = levelForXp((xp(2) + xp(3)) / 2);
    expect(mid.level).toBe(2);
    expect(mid.progress).toBeCloseTo(0.5, 5);
  });
  it('stages and sanctuary tiers at levels 4, 12, 25', () => {
    const at = (xp: number) => {
      const ws = [mk('a', '2026-12-01T07:00:00+10:00')];
      const p = computeProgress(ws);
      return { ...p, xp };
    };
    void at;
    const grind = (days: number) => computeProgress(Array.from({ length: days }, (_, i) => mk('d' + i, `${dayN('2026-01-01', i)}T07:00:00+10:00`, { category: 'run', durationMin: 60, rpe: 8 })));
    const lowP = grind(3), midP = grind(40), highP = grind(200);
    expect([lowP.level, lowP.stage, lowP.sanctuaryTier]).toEqual([lowP.level, 0, 0]);
    expect(midP.stage).toBeGreaterThanOrEqual(1);
    expect(highP.stage).toBeGreaterThan(midP.stage - 1);
    for (const p of [lowP, midP, highP]) {
      expect(p.stage).toBe(p.level >= 25 ? 3 : p.level >= 12 ? 2 : p.level >= 4 ? 1 : 0);
      expect(p.sanctuaryTier).toBe(p.stage);
    }
  });
  it('stage unlocks fire once, in order, with a sanctuary and a title', () => {
    const ws = Array.from({ length: 120 }, (_, i) => mk('d' + i, `${dayN('2026-01-01', i)}T07:00:00+10:00`, { durationMin: 60, rpe: 8 }));
    const p = computeProgress(ws);
    const kinds = p.unlocks.filter((u) => u.kind === 'stage').map((u) => u.id);
    expect(kinds).toEqual(['1', '2', '3'].slice(0, p.stage));
    expect(p.unlocks.filter((u) => u.kind === 'sanctuary').map((u) => u.id)).toEqual(['hut', 'training-hall', 'champions-keep'].slice(0, p.stage));
    expect(p.unlocks.filter((u) => u.kind === 'title').length).toBe(p.stage);
    expect(new Set(p.unlocks.map((u) => `${u.kind}:${u.id}`)).size).toBe(p.unlocks.length);
  });
  it('family tiers unlock abilities and never decay', () => {
    const iron = Array.from({ length: 6 }, (_, i) => mk('i' + i, at(dayN('2026-01-01', i * 2)), { durationMin: 60 }));
    const p = computeProgress(iron);
    expect(p.familyTier.iron).toBeGreaterThanOrEqual(1);
    expect(p.unlocks.filter((u) => u.kind === 'ability').map((u) => u.id)).toEqual(['forge-strike', 'ember-cleave', 'bulwark', 'forgefall'].slice(0, 1 + p.familyTier.iron));
    const later = computeProgress([...iron, mk('yoga', at('2027-06-01'), { category: 'mobility' })]);
    expect(later.familyTier.iron).toBe(p.familyTier.iron);
    expect(later.familyShare.iron).toBeLessThan(p.familyShare.iron);
  });
  it('archetype shifts with recent training while lifetime tiers stay', () => {
    const lift = Array.from({ length: 20 }, (_, i) => mk('l' + i, at(dayN('2026-01-01', i * 2)), { durationMin: 60 }));
    expect(computeProgress(lift).archetype.id).toBe('iron');
    const runs = Array.from({ length: 60 }, (_, i) => mk('r' + i, at(dayN('2026-04-01', i)), { category: 'run', durationMin: 45 }));
    const p = computeProgress([...lift, ...runs]);
    expect(p.archetype.primary).toBe('gale');
    expect(p.familyTier.iron).toBeGreaterThanOrEqual(1);
  });
  it('every reward explains itself in words', () => {
    const p = computeProgress([mk('a', at('2026-12-01')), mk('b', at('2026-12-01', '07:03'))]);
    for (const r of p.rewards) expect(r.lines.length).toBeGreaterThan(0);
    for (const l of rewardLinesOf(p)) expect(l.label.length).toBeGreaterThan(10);
  });
});

describe('diffProgress', () => {
  it('summarises what one workout changed', () => {
    const before = computeProgress([mk('a', at('2026-12-01'))]);
    const after = computeProgress([mk('a', at('2026-12-01')), mk('b', at('2026-12-03'), { durationMin: 90, rpe: 9 })]);
    const d = diffProgress(before, after);
    expect(d.xpGained).toBe(after.forgeXp - before.forgeXp);
    expect(d.levelsGained).toBe(after.level - before.level);
    expect(d.reward?.workoutId).toBe('b');
    expect(d.attributeXpDeltas.power).toBeGreaterThan(0);
    expect(d.ratingDeltas.power).toBeGreaterThan(0);
    expect(d.morphologyDelta.armMass).toBeGreaterThanOrEqual(0);
    expect(d.stageChanged).toBe(before.stage !== after.stage);
    expect(diffProgress(after, after)).toMatchObject({ xpGained: 0, newUnlocks: [], reward: null, archetypeChanged: false });
  });
  it('lists only new unlocks', () => {
    const before = computeProgress([]);
    const after = computeProgress([mk('a', at('2026-12-01'))]);
    expect(diffProgress(before, after).newUnlocks.map((u) => u.id)).toEqual(['forge-strike']);
  });
});

describe('pacing sanity (3 x 45 min per week beginner)', () => {
  const schedule = (start: string, perWeek: number[], minutes: number, weeks: number, category: ActivityCategory = 'strength') => {
    const ws: Workout[] = [];
    for (let wk = 0; wk < weeks; wk++) for (const dow of perWeek) ws.push(mk(`p${wk}-${dow}`, at(dayN(start, wk * 7 + dow)), { category, durationMin: minutes, rpe: 6 }));
    return ws;
  };
  const daysTo = (ws: Workout[], stage: string) => {
    const p = computeProgress(ws);
    const u = p.unlocks.find((x) => x.kind === 'stage' && x.id === stage);
    if (!u) return null;
    const w = ws.find((x) => x.id === u.atWorkoutId)!;
    return Math.round((Date.parse(w.performedAt) - Date.parse(ws[0].performedAt)) / 86_400_000);
  };
  // 2026-12-07 is a Monday
  const beginner = schedule('2026-12-07', [0, 2, 4], 45, 60);
  const athlete = schedule('2026-12-07', [0, 1, 2, 3, 4, 5], 60, 80);
  it('reaches Trained in about 2 weeks and Forged in about 3 months', () => {
    const t = daysTo(beginner, '1'), f = daysTo(beginner, '2'), a = daysTo(beginner, '3');
    console.log(`BEGINNER 3x45/wk days to Trained=${t} Forged=${f} Ascendant=${a}`);
    expect(t).toBeGreaterThanOrEqual(7);
    expect(t).toBeLessThanOrEqual(21);
    expect(f).toBeGreaterThanOrEqual(50);
    expect(f).toBeLessThanOrEqual(120);
    expect(a).not.toBeNull();
  });
  it('athlete progresses faster but is bounded by the limits', () => {
    const t = daysTo(athlete, '1'), f = daysTo(athlete, '2'), a = daysTo(athlete, '3');
    console.log(`ATHLETE 6x60/wk days to Trained=${t} Forged=${f} Ascendant=${a}`);
    expect(t!).toBeLessThanOrEqual(daysTo(beginner, '1')!);
    expect(f!).toBeLessThan(daysTo(beginner, '2')!);
    expect(a!).toBeGreaterThan(60);
  });
});
