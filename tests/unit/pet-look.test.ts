import { expect, it } from 'vitest';
import { newSave, defaultAppearance } from '../../src/core/save/schema';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { updateLake } from '../../src/core/character/book';
import { companions, petPieces } from '../../src/core/character/visits';
import type { Hero, PetLook } from '../../src/core/types';

const date = '2026-12-08T12:00:00Z';
const original: Hero = {
  name: 'Sunny',
  createdAt: date,
  appearance: defaultAppearance(),
  lake: { count: 7, active: 0, lastDay: '2026-12-08', book: [{ month: 12, stamps: 4 }], coat: 12 },
};
it('remembers all head and neck combinations per companion independently of stamps, coat and workouts', () => {
  let hero = original;
  for (const dress of companions.keys()) {
    for (const head of [undefined, ...Object.keys(petPieces.head)])
      for (const neck of [undefined, ...Object.keys(petPieces.neck)]) {
        const look: PetLook = JSON.parse(JSON.stringify({ head, neck }));
        hero = updateLake(hero, date, { dress, look });
        expect(updateLake(hero, date, { dress, look })).toBe(hero);
        const save = newSave('player', hero, date);
        const restored = sanitizeSave(JSON.parse(JSON.stringify(save)), date);
        expect(restored.repairs).toEqual([]);
        expect(restored.save?.hero.lake?.styles?.[dress] ?? {}).toEqual(look);
        expect(restored.save?.hero.lake).toMatchObject(original.lake!);
        expect(restored.save?.workouts).toEqual([]);
      }
  }
  expect(Object.keys(hero.lake!.styles!)).toHaveLength(7);
  const bare = updateLake(hero, date, { dress: 0, look: {} });
  expect(bare.lake?.styles?.[0]).toBeUndefined();
  expect(bare.lake?.styles?.[1]).toEqual({ head: 'santa', neck: 'scarf' });
});
it('rejects locked friends, invalid slots and unknown accessory IDs while keeping valid items', () => {
  const hero = { ...original, lake: { ...original.lake!, count: 1 } };
  for (const dress of [-1, 0.5, 1, 9])
    expect(updateLake(hero, date, { dress, look: { neck: 'lei' } })).toBe(hero);
  const save = newSave('player', original, date);
  const styles = {
    0: { head: 'bow' },
    1: { neck: 'constructor' },
    2: { tail: 'bell' },
    7: { neck: 'scarf' },
    5: null,
  };
  const result = sanitizeSave({ ...save, hero: { ...original, lake: { ...original.lake, styles } } }, date);
  expect(result.save?.hero.lake?.styles).toEqual({ 0: { head: 'bow' } });
  expect(result.repairs.length).toBeGreaterThan(0);
});
