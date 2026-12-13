import { sanitizeAppearance } from '../../src/core/character/appearance';
import { pressPath } from '../../src/render/athlete/floor';
import { highlights } from '../../src/ui/athlete/memories';
import { expect, it } from 'vitest';
import { computeProgress } from '../../src/core/progression';
import type { Workout, HeroAppearance } from '../../src/core/types';
import { defaultAppearance } from '../../src/core/save/schema';
import { createMemoryStorage } from '../../src/core/save/store';
import { GameStore } from '../../src/state/store';
import type { GameRuntime } from '../../src/state/boot';
import { proportions } from '../../src/render/athlete/portrait';
import { checkImport, confirmWrite, record, diaryKey, timeline, sportOf } from '../../src/ui/athlete/model';

function history(count: number, region: Workout['region'] = 'upper'): Workout[] {
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.UTC(2023, 0, 1 + i * 2)).toISOString();
    return {
      id: String(i),
      performedAt: day,
      loggedAt: day,
      category: 'strength',
      region,
      durationMin: 50,
      source: { kind: 'manual' },
    };
  });
}

it.each(['male', 'female'] as const)(
  'the %s portrait preserves height-independent, region-specific gains',
  (frame) => {
    const a: HeroAppearance = { ...defaultAppearance(), frame };
    const measure = (n: number, region: Workout['region']) =>
      proportions(a, computeProgress(history(n, region)).morphology);
    const first = measure(0, 'upper');
    const upper = measure(60, 'upper'),
      legs = measure(60, 'lower');
    expect(upper.arm).toBeGreaterThan(first.arm);
    expect(upper.shoulder).toBeGreaterThan(legs.shoulder);
    expect(legs.thigh).toBeGreaterThan(upper.thigh);
    expect(legs.calf).toBeGreaterThan(first.calf);
    for (const region of ['upper', 'lower'] as const) {
      let previous = first;
      for (const n of [1, 3, 5, 10, 20, 35, 60, 100, 200]) {
        const current = measure(n, region);
        for (const key of Object.keys(current) as (keyof typeof current)[])
          expect(current[key]).toBeGreaterThanOrEqual(previous[key]);
        previous = current;
      }
    }
  }
);

it('replays sorted, real history only and leaves the ledger untouched', () => {
  const rows = history(6).reverse();
  const demo: Workout = { ...rows[0], id: 'fake', source: { kind: 'demo' } };
  const t = timeline([...rows, demo]);
  expect(t.rows.map((w) => w.id)).toEqual(['0', '1', '2', '3', '4', '5']);
  expect(t.moments).toEqual([0, 1, 3, 5]);
  expect(t.now).toEqual(computeProgress(rows));
  expect(rows[0].id).toBe('5');
  expect(sportOf({ ...demo, title: 'Sprints', category: 'run' })).toBe('Sprints');
  expect(sportOf({ ...demo, title: 'Sprints', category: 'sport' })).toBe('Other sport');
});

function fixture() {
  const clock = () => '2026-12-01T12:00:00Z';
  const storage = Object.assign(createMemoryStorage(), {
    backend: 'indexeddb' as const,
    flush: async () => {},
    pending: 0,
    lastError: null as string | null,
  });
  const store = new GameStore(storage, clock);
  store.boot();
  store.createHero({ name: 'Test', appearance: defaultAppearance() });
  return { rt: { storage, store, clock } as unknown as GameRuntime, storage, store };
}
it('checks an import without writing the primary or rotating any backup', () => {
  const { store, rt, storage } = fixture();
  const original = storage.dump();
  const raw = JSON.parse(store.exportSave()!);
  raw.save.hero.name = 'Replacement';
  expect(checkImport(rt, JSON.stringify(raw))).toMatchObject({
    ok: true,
    save: { hero: { name: 'Replacement' } },
  });
  expect(checkImport(rt, '{}').ok).toBe(false);
  expect(storage.dump()).toEqual(original);
});
it('does not mistake a resolved flush for acknowledged storage', async () => {
  const { storage, rt } = fixture();
  expect(await confirmWrite(rt)).toBeNull();
  storage.pending = 1;
  expect(await confirmWrite(rt)).toBeTruthy();
  storage.lastError = 'quota exceeded';
  expect(await confirmWrite(rt)).toBe('quota exceeded');
});
it('the diary defaults off and stores only the local day and action', () => {
  const { storage, rt, store } = fixture();
  record(rt, 'view');
  expect(storage.getItem(diaryKey)).toBeNull();
  storage.setItem(diaryKey, '[]');
  record(rt, 'logged');
  expect(JSON.parse(storage.getItem(diaryKey)!)).toEqual([['2026-12-01', 'logged']]);
  store.resetPlayer();
  expect(storage.getItem(diaryKey)).toBeNull();
});

it('keeps only real, credited firsts and PBs, recomputing when an older session changes', () => {
  const rows = history(7);
  for (const [i, w] of rows.entries()) {
    if (i < 3) {
      w.category = 'run';
      w.distanceKm = [3, 5, 8][i];
    } else w.exercises = [{ exerciseId: 'bench-press', sets: 3, reps: 8, loadKg: [40, 45, 45, 45][i - 3] }];
  }
  expect(highlights(timeline(rows)).map((m) => m.index)).toEqual([4, 3, 1, 0]);
  rows[0].distanceKm = 6;
  expect(highlights(timeline(rows)).map((m) => m.index)).toEqual([4, 3, 0]);
  rows[0].durationMin = 1;
  delete rows[0].distanceKm;
  expect(highlights(timeline(rows)).map((m) => m.index)).toEqual([4, 3, 1]);
  expect(highlights(timeline([]))).toEqual([]);
});

it('keeps a first sport with partial credit on a mixed day', () => {
  const rows = history(2);
  rows[1] = {
    ...rows[1],
    performedAt: rows[0].performedAt.replace('T00', 'T08'),
    category: 'sport',
    title: 'Basketball',
  };
  const today = timeline(rows);
  expect(today.now.rewards[1].lines.some((line) => line.kind === 'daily-limit')).toBe(true);
  expect(highlights(today).map((m) => m.index)).toEqual([1, 0]);
});

it('keeps legacy accessories, rejecting only malformed new options', () => {
  const wear = { top: 'singlet', bottom: 'shorts', color: 3, band: 2 };
  const legacy = { ...defaultAppearance(), wear };
  expect(sanitizeAppearance(legacy).wear).toEqual(wear);
  const invalid = { ...wear, headset: true, shoeStyle: 8, headwear: 'other', belt: 'on' };
  expect(sanitizeAppearance({ ...legacy, wear: invalid }).wear).toEqual({ ...wear, headset: true });
});

it.each([true, false])('keeps the press grips aligned through a full rep (incline %s)', (incline) => {
  const rep = Array.from({ length: 33 }, (_, i) => pressPath(i, incline));
  for (const { grip } of rep) {
    expect(grip(10)[0] - grip(-10)[0]).toBeCloseTo(20);
    expect(grip(10)[1] - grip(-10)[1]).toBeCloseTo(6.4);
  }
  expect(rep[0].grip(0)).toEqual(rep[32].grip(0));
  expect(rep[15].grip(0)[1]).toBeGreaterThan(rep[0].grip(0)[1]);
  expect(rep[15].down).toBe(rep[17].down);
});
