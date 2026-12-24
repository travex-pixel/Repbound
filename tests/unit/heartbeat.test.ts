import { it, expect } from 'vitest';
import { newSave, defaultAppearance } from '../../src/core/save/schema';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { defaultWear } from '../../src/core/character/appearance';
import { kitIds, fullKit, stylePiece, restyle } from '../../src/core/character/style';
import { themes, score } from '../../src/audio/themes';

const createdAt = '2026-04-01T10:00:00.000Z';
const base = { name: 'Jo', createdAt, appearance: defaultAppearance() };
const initial = { ...defaultWear('female'), shades: true, watch: true };
it('separates styling, claims and play, including after a JSON round trip', () => {
  const court = fullKit(initial, 'court');
  expect(restyle(base, { kind: 'claim', id: 'court' })).toBe(base);
  expect(restyle(base, { kind: 'wear', wear: court })).toBe(base);
  let hero = restyle(base, { kind: 'round' });
  expect(restyle(hero, { kind: 'round' })).toBe(hero);
  for (const id of kitIds) {
    hero = restyle(hero, { kind: 'claim', id });
    expect(restyle(hero, { kind: 'claim', id })).toBe(hero);
    const wear = fullKit(initial, id);
    expect(wear).toMatchObject({ jersey: id, shorts: id, trainers: id, watch: true, shades: true });
    hero = restyle(hero, { kind: 'wear', wear });
  }
  const wear = stylePiece(court, 'race', 'jersey');
  expect(wear).toMatchObject({ jersey: 'race', shorts: 'court', trainers: 'court' });
  hero = restyle(hero, { kind: 'pin', wear, index: 2 });
  const save = newSave('player', hero, createdAt);
  const restored = sanitizeSave(JSON.parse(JSON.stringify(save)), createdAt);
  expect(restored.repairs).toEqual([]);
  expect(restored.save?.hero).toEqual(hero);
  expect(restored.save?.workouts).toEqual([]);
});
it('does not create items for old saves and reports invalid entitlements', () => {
  const save = newSave('player', base, createdAt);
  expect(sanitizeSave(save, createdAt).save?.hero).toEqual(base);
  const bad = {
    ...base,
    locker: { owned: ['race', 'race', 'bad'], looks: [null, null, fullKit(initial, 'court')] },
    appearance: { ...base.appearance, wear: fullKit(initial, 'court') },
  };
  const result = sanitizeSave({ ...save, hero: bad }, createdAt);
  expect(result.repairs.length).toBeGreaterThan(0);
  expect(result.save?.hero.locker?.owned).toEqual(['race']);
  expect(result.save?.hero.appearance.wear?.jersey).toBeUndefined();
  expect(result.save?.hero.locker?.looks?.[2]?.shorts).toBeUndefined();
});
it('renders three distinct, bounded phrases with continuous seams', () => {
  const lengths = new Set();
  for (const theme of themes) {
    if (theme === 'Lakeside') continue;
    const a = score(theme);
    lengths.add(a.length);
    const peak = a.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThan(1);
    expect(Math.abs(a[0] - a[a.length - 1])).toBeLessThan(0.04);
  }
  expect(lengths.size).toBe(3);
});

it('preserves layered sportswear in a backup and a saved look under a collection', () => {
  const wear = {
    ...initial,
    cut: 'asymmetric' as const,
    color: 9,
    shoes: 11,
    trouserColor: 3,
    chain: true,
    towel: true,
    bag: true,
  };
  let hero = restyle(base, { kind: 'wear', wear });
  hero = restyle(hero, { kind: 'pin', wear, index: 0 });
  hero = restyle(hero, { kind: 'claim', id: 'midnight' });
  hero = restyle(hero, { kind: 'wear', wear: fullKit(wear, 'midnight') });
  const restored = sanitizeSave(JSON.parse(JSON.stringify(newSave('player', hero, createdAt))), createdAt);
  expect(restored.repairs).toEqual([]);
  expect(restored.save?.hero.locker?.looks?.[0]).toEqual(wear);
  expect(restored.save?.hero.appearance.wear).toMatchObject({ ...wear, jersey: 'midnight' });
  expect(restored.save?.workouts).toEqual([]);
});

import { lines } from '../../src/ui/athlete/outfits';
import { GROWTH_STYLES } from '../../src/core/types';
import { illustration } from '../../src/ui/athlete/illustration';
import { proportions } from '../../src/render/athlete/portrait';

it('keeps studio looks and growth choices through save repair without adding training', () => {
  const looks = Object.values(lines).flatMap((line) => Object.values(line));
  expect(Object.keys(lines.Pro)).toEqual(['Muse', 'Cloud', 'Volt', 'Rim']);
  expect(looks).toHaveLength(27);
  for (const frame of ['male', 'female'] as const) {
    for (const wear of looks) {
      for (const growthStyle of GROWTH_STYLES) {
        const appearance = { ...base.appearance, frame, growthStyle, wear };
        const hero = restyle({ ...base, appearance }, { kind: 'pin', index: 0, wear });
        const restored = sanitizeSave(
          JSON.parse(JSON.stringify(newSave('player', hero, createdAt))),
          createdAt
        );
        expect(restored.repairs).toEqual([]);
        expect(restored.save?.hero.appearance).toEqual(appearance);
        expect(restored.save?.hero.locker?.looks?.[0]).toEqual(wear);
        expect(restored.save?.workouts).toEqual([]);
      }
    }
  }
});

it('renders the same history with different size responses and preserves the old default', () => {
  const earned = illustration('Hybrid'),
    start = illustration();
  const snapshot = JSON.stringify(earned);
  for (const frame of ['male', 'female'] as const) {
    const look = { ...base.appearance, frame };
    const values = GROWTH_STYLES.map((growthStyle) => proportions({ ...look, growthStyle }, earned));
    const [toned, athletic, muscular, powerful, natural] = values;
    expect(natural).toEqual(proportions(look, start));
    expect(athletic).toEqual(proportions(look, earned));
    for (const region of ['arm', 'thigh', 'shoulder'] as const) {
      expect(toned[region]).toBeLessThan(athletic[region]);
      expect(athletic[region]).toBeLessThanOrEqual(muscular[region]);
      expect(muscular[region]).toBeLessThanOrEqual(powerful[region]);
    }
  }
  expect(JSON.stringify(earned)).toBe(snapshot);
});

it('keeps earned Relay shoes in the locker, outfit and backup independently of workouts', () => {
  const wear = { ...initial, shoeStyle: 5 as const };
  expect(restyle(base, { kind: 'wear', wear })).toBe(base);
  let hero = restyle(base, { kind: 'relay' });
  expect(restyle(hero, { kind: 'relay' })).toBe(hero);
  hero = restyle(hero, { kind: 'wear', wear });
  hero = restyle(hero, { kind: 'pin', wear, index: 1 });
  const saved = newSave('player', hero, createdAt);
  const restored = sanitizeSave(JSON.parse(JSON.stringify(saved)), createdAt);
  expect(restored.repairs).toEqual([]);
  expect(restored.save?.hero).toEqual(hero);
  expect(restored.save?.workouts).toEqual([]);
});
