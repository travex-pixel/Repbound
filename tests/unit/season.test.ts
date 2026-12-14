import { it, expect } from 'vitest';
import { collected, offerFor, pieces, updateLake } from '../../src/core/character/book';
import { readVisits } from '../../src/core/character/visits';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import type { Hero } from '../../src/core/types';

const now = '2026-12-31T23:59:59+11:00';
const base: Hero = { name: 'Val', createdAt: now, appearance: defaultAppearance() };
const full = { ...base, lake: { count: 7, active: 3, lastDay: '2026-12-30' } };

it('adds a stamp and a friend together just once, then completes a page across a break', () => {
  let athlete = updateLake(base, now, 'collect');
  expect(athlete.lake).toMatchObject({ count: 1, lights: 12, book: [{ month: 12, stamps: 1 }] });
  expect(updateLake(athlete, now, 'collect')).toBe(athlete);
  expect(updateLake(athlete, now, { month: 12, piece: 'lakeBand', claim: true })).toBe(athlete);
  for (const date of ['2027-01-01', '2027-01-12', '2027-01-30']) {
    athlete = updateLake(athlete, date + 'T00:01:00+11:00', 'collect');
  }
  expect(athlete.lake?.book).toEqual([{ month: 12, stamps: 4 }]);
  expect(athlete.lake?.count).toBe(4);
  expect(offerFor(athlete.lake, '2027-01-30')).toMatchObject({ ready: false });
  expect(offerFor(athlete.lake, '2027-01-31')).toMatchObject({ ready: true, month: 1, next: 'lights' });
  expect(updateLake(athlete, '2027-01-31T07:00:00+11:00', 'collect').lake?.book).toEqual([
    { month: 12, stamps: 4 },
    { month: 1, stamps: 1 },
  ]);
});

it('works with a full legacy shelf, retains old gear and permits only earned overlays', () => {
  const previous = {
    ...full,
    appearance: {
      ...base.appearance,
      wear: { top: 'tee', headwear: 'cap', bottom: 'shorts', jacket: true, color: 2 } as const,
    },
  };
  let a: Hero = previous;
  for (const [i, piece] of pieces.entries()) {
    const stamp = '2027-01-0' + (i + 1) + 'T12:00:00Z';
    expect(updateLake(a, stamp, { month: 1, piece })).toBe(a);
    expect(updateLake(a, stamp, { month: 2, piece, claim: true })).toBe(a);
    a = updateLake(a, stamp, { month: 1, piece, claim: true });
    expect(collected(a.lake, 1, piece)).toBe(true);
    expect(updateLake(a, stamp, { month: 1, piece, claim: true })).toBe(a);
  }
  expect(a.appearance.wear).toMatchObject({ lakeKit: 1, lakeBand: 1 });
  expect(a.lake).toMatchObject({ active: 3, coat: 1, lights: 1, count: 7 });
  expect(updateLake(a, '2027-01-26T08:30:00Z', 'collect')).toBe(a);
  for (const piece of pieces) a = updateLake(a, now, { month: 1, piece });
  expect(a.appearance).toEqual(previous.appearance);
  expect(a.lake?.coat).toBeUndefined();
  expect(a.lake?.lights).toBeUndefined();
});

it('keeps a bounded annual book with no rerolls, preserves older pages and rejects malformed imports', () => {
  let hero: Hero = full;
  for (let month = 1; month <= 12; month++)
    for (const [i, piece] of pieces.entries()) {
      const date = '2027-' + String(month).padStart(2, '0') + '-0' + (i + 1) + 'T10:00:00Z';
      hero = updateLake(hero, date, { month, piece, claim: true });
    }
  expect(hero.lake?.book).toHaveLength(12);
  expect(updateLake(hero, '2028-05-09T08:30:00Z', 'collect')).toBe(hero);
  expect(
    readVisits(hero.lake, () => {
      throw Error('unexpected repair');
    })
  ).toEqual(hero.lake);
  const errors: string[] = [];
  expect(
    readVisits(
      {
        ...hero.lake,
        book: [null, { month: 2, stamps: 5 }, { month: 3, stamps: 1 }, { month: 3, stamps: 3 }],
      },
      (s) => errors.push(s)
    )
  ).toEqual({
    count: 7,
    active: 3,
    lastDay: '2027-12-04',
    book: [{ month: 3, stamps: 3 }],
  });
  expect(errors.length).toBeGreaterThan(0);
  const save = newSave('player', hero, now);
  expect(sanitizeSave(save, now).save?.hero).toEqual(hero);
  const fake = { ...save, hero: { ...hero, lake: full.lake } };
  const result = sanitizeSave(fake, now);
  expect(result.save?.hero.appearance.wear?.lakeKit).toBeUndefined();
  expect(result.repairs).toContain('Unknown lake clothing unequipped');
});
