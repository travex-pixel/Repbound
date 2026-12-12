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
  expect(checkImport(rt, JSON.stringify(raw))).toMatchObject({ ok: true, save: { hero: { name: 'Replacement' } } });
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
