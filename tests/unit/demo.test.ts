import { describe, expect, it } from 'vitest';
import { DEMO_PROFILE_IDS, generateAllDemoProfiles, generateDemoProfile, saveFromDemo } from '../../src/core/demo/profiles';
import { migrate } from '../../src/core/save/migrations';
import { sanitizeWorkout } from '../../src/core/save/sanitize';
import { validateLoadout } from '../../src/core/items/inventory';

const NOW = '2026-12-09T07:30:00+10:00';
const DAY = 86400000;
const days = (iso: string) => Math.round((Date.parse(NOW) - Date.parse(iso)) / DAY);

describe('demo profiles', () => {
  it('are deterministic for a fixed nowIso and differ across profiles', () => {
    expect(generateAllDemoProfiles(NOW)).toEqual(generateAllDemoProfiles(NOW));
    const profiles = generateAllDemoProfiles(NOW);
    expect(new Set(profiles.map((p) => p.hero.name)).size).toBe(5);
    expect(new Set(profiles.map((p) => p.hero.appearance.frame))).toEqual(new Set(['female', 'male']));
  });

  it('shift with nowIso but keep the same session count shape', () => {
    const a = generateDemoProfile('iron-week2', NOW);
    const b = generateDemoProfile('iron-week2', '2027-03-01T20:00:00+10:00');
    expect(b.workouts).toHaveLength(a.workouts.length);
    expect(b.workouts[0].performedAt).not.toBe(a.workouts[0].performedAt);
  });

  for (const id of DEMO_PROFILE_IDS) {
    it(`${id}: ids unique, workouts valid, chronological, not in the future, sane volumes`, () => {
      const p = generateDemoProfile(id, NOW);
      expect(p.id).toBe(id);
      expect(p.label && p.blurb).toBeTruthy();
      const ids = p.workouts.map((w) => w.id);
      expect(new Set(ids).size).toBe(ids.length);
      ids.forEach((x, i) => expect(x).toBe(`demo-${id}-${i + 1}`));
      const perDay = new Map<string, number>();
      p.workouts.forEach((w, i) => {
        expect(sanitizeWorkout(w)).toMatchObject({ notes: [] });
        expect(w.source).toEqual({ kind: 'demo' });
        expect(Date.parse(w.performedAt)).toBeLessThanOrEqual(Date.parse(NOW));
        if (i > 0) expect(w.performedAt >= p.workouts[i - 1].performedAt).toBe(true);
        expect(w.durationMin).toBeLessThanOrEqual(120);
        if (w.distanceKm) expect(w.durationMin / w.distanceKm).toBeGreaterThan(1.5);
        perDay.set(w.performedAt.slice(0, 10), (perDay.get(w.performedAt.slice(0, 10)) ?? 0) + 1);
      });
      expect(Math.max(...perDay.values())).toBeLessThanOrEqual(1);
      // loadout is valid for generous tiers; hero name distinct and non-empty
      expect(p.hero.name.length).toBeGreaterThan(0);
      expect(validateLoadout(p.loadout, { familyTier: { iron: 3, gale: 3, flow: 3 } })).toEqual(p.loadout);
      // the save built from it is clean
      const s = saveFromDemo(p, NOW);
      const res = migrate(JSON.parse(JSON.stringify(s)), NOW);
      expect(res.repaired).toEqual([]);
    });
  }

  it('have plausible session counts and spans', () => {
    const p = Object.fromEntries(generateAllDemoProfiles(NOW).map((x) => [x.id, x]));
    expect(p['day1'].workouts).toHaveLength(1);
    expect(p['day1'].workouts[0]).toMatchObject({ category: 'strength', durationMin: 30 });
    expect(days(p['day1'].workouts[0].performedAt)).toBeLessThanOrEqual(1);
    const iron = p['iron-week2'].workouts;
    expect(iron).toHaveLength(6);
    expect(days(iron[0].performedAt)).toBeLessThanOrEqual(14);
    expect(iron.map((w) => w.region)).toEqual(['upper', 'lower', 'upper', 'lower', 'upper', 'lower']);
    const loads = iron.filter((w) => w.region === 'upper').map((w) => w.exercises![0].loadKg!);
    expect(loads[2]).toBeGreaterThan(loads[0]);
    const gale = p['gale-developed'].workouts;
    expect(gale.length).toBeGreaterThan(60);
    expect(gale.length).toBeLessThan(120);
    expect(gale.some((w) => w.category === 'swim') && gale.some((w) => w.category === 'cycle') && gale.some((w) => w.category === 'run')).toBe(true);
    expect(gale.every((w) => ['run', 'cycle', 'swim'].includes(w.category))).toBe(true);
    const flow = p['flow-developed'].workouts;
    expect(flow.length).toBeGreaterThan(50);
    expect(flow.some((w) => w.category === 'mobility') && flow.some((w) => w.category === 'bodyweight')).toBe(true);
    const hyb = p['hybrid-advanced'].workouts;
    expect(hyb.length).toBeGreaterThan(150);
    expect(hyb.length).toBeLessThan(260);
    expect(days(hyb[0].performedAt)).toBeGreaterThan(280);
    expect(new Set(hyb.map((w) => w.category))).toEqual(new Set(['strength', 'run', 'sport']));
    expect(Object.keys(p['hybrid-advanced'].bossesDefeated ?? {})).toHaveLength(3);
  });
});

// Integration guard (orchestrator, 2026-12-09): demo histories must only use catalogue exercises,
// otherwise the engine cannot derive body regions for them.
import { EXERCISES } from '../../src/core/workouts/catalog';
import { generateAllDemoProfiles as genAllForCatalog } from '../../src/core/demo/profiles';
describe('demo profiles use catalogue exercises', () => {
  it('every exerciseId exists in EXERCISES', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const p of genAllForCatalog('2026-12-09T09:00:00+10:00')) {
      for (const w of p.workouts) for (const e of w.exercises ?? []) expect(ids.has(e.exerciseId), `${p.id}: ${e.exerciseId}`).toBe(true);
    }
  });
});

import { computeProgress } from '../../src/core/progression';
describe('demo profiles land on their documented stage and archetype', () => {
  const want: Record<string, [number, string | null]> = {
    day1: [0, null], 'iron-week2': [1, 'iron'], 'gale-developed': [2, 'gale'], 'flow-developed': [2, 'flow'], 'hybrid-advanced': [3, 'gale+iron'],
  };
  for (const p of generateAllDemoProfiles('2026-12-09T07:30:00+10:00')) {
    it(p.id, () => {
      const pr = computeProgress(p.workouts);
      expect(pr.stage).toBe(want[p.id][0]);
      if (want[p.id][1]) expect(pr.archetype.id).toBe(want[p.id][1]);
    });
  }
});
