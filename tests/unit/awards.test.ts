import { expect, test } from 'vitest';
import { collect, events, personalAward, validDay } from '../../src/core/character/events';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import { sanitizeSave } from '../../src/core/save/sanitize';

const now = '2026-12-14T09:00:00+11:00';
const hero = { name: 'River', createdAt: now, appearance: defaultAppearance() };
const bondi = { id: 'bondi26' };
const finish = collect(hero, { kind: 'add', award: bondi }, now);
const cup = personalAward(' Club  doubles ', '2026-10-01', 'cup');
const pixels = Buffer.alloc(8192, 32).toString('base64');

test('each 2026 event has a different key and a valid date', () => {
  expect(new Set(events.map(([id]) => id)).size).toBe(events.length);
  for (const [, , date] of events) expect(validDay(date) && date.startsWith('2026-')).toBe(true);
  expect(validDay('2026-02-29')).toBe(false);
  expect(validDay('2024-02-29')).toBe(true);
  expect(() => collect(hero, { kind: 'add', award: bondi }, '2026-08-08T23:59:59+10:00')).toThrow();
});

test('repeated finishes are idempotent, pinning preserves other entries and removal is reversible', () => {
  expect(collect(finish, { kind: 'add', award: bondi }, now)).toBe(finish);
  const two = collect(finish, { kind: 'add', award: cup }, now);
  expect(collect(two, { kind: 'add', award: personalAward('club doubles', '2026-10-01', 'cup') }, now)).toBe(
    two
  );
  expect(collect(two, { kind: 'pin', id: bondi.id }, now).awards).toEqual([bondi, cup]);
  expect(collect(two, { kind: 'remove', id: cup.id }, now)).toEqual(finish);
  expect(collect(finish, { kind: 'remove', id: bondi.id }, now)).toEqual(hero);
});

test('legacy hero, photo and custom award survive sanitization with no workout changes', () => {
  const save = newSave('a', hero, now);
  expect(sanitizeSave(save, now).save?.hero.awards).toBeUndefined();
  const two = collect(finish, { kind: 'add', award: cup }, now);
  const updated = collect(two, { kind: 'photo', id: cup.id, pixels }, now);
  const restored = sanitizeSave({ ...save, hero: updated }, now);
  expect(restored.save?.hero.awards).toEqual([{ ...cup, pixels }, bondi]);
  expect(restored.save?.workouts).toEqual([]);
  expect(collect(updated, { kind: 'photo', id: cup.id }, now)).toEqual(two);
  const damaged = sanitizeSave(
    {
      ...save,
      hero: { ...hero, awards: [{ ...cup, pixels: 'https://invalid' }, { id: 'invalid' }, bondi, bondi] },
    },
    now
  );
  expect(damaged.save?.hero.awards).toEqual([cup, bondi]);
  expect(damaged.repairs.length).toBeGreaterThanOrEqual(3);
});
