import { derive } from '../../src/state/store';
import { describe, expect, it } from 'vitest';
import { appearanceOf, sanitizeAppearance, defaultWear, muscleMorphOf, buildHeroLook } from '../../src/core/character';
import { computeProgress } from '../../src/core/progression/engine';
import { starterItems } from '../../src/core/items/inventory';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { newSave } from '../../src/core/save/schema';
import { MUSCLE_GROUPS, type HeroAppearance, type Morphology } from '../../src/core/types';

const base: HeroAppearance = { skinTone: 2, hairColor: 1, hairStyle: 3, build: 0.4, eyeColor: 1 };

describe('appearance contract', () => {
  it('reads saves made before frames as the male frame with neutral defaults', () => {
    const a = appearanceOf(base);
    expect(a.frame).toBe('male');
    expect(a.height).toBe(0.5);
    expect(a.wear).toEqual(defaultWear('male'));
    expect(appearanceOf({ ...base, frame: 'female' }).wear).toEqual(defaultWear('female'));
  });

  it('sanitising a valid appearance returns it unchanged and silently', () => {
    const full: HeroAppearance = { ...base, frame: 'female', height: 0.3, faceShape: 2, eyeShape: 1, browStyle: 2, noseStyle: 0, mouthStyle: 1, mark: 1, wear: { top: 'sports-top', bottom: 'leggings', color: 3 } };
    const fixes: string[] = [];
    expect(sanitizeAppearance(full, (m) => fixes.push(m))).toEqual(full);
    expect(sanitizeAppearance(base, (m) => fixes.push(m))).toEqual(base);
    expect(fixes).toEqual([]);
    expect(sanitizeAppearance(sanitizeAppearance(full))).toEqual(full);
  });

  it('repairs hostile input and reports each fix', () => {
    const fixes: string[] = [];
    const out = sanitizeAppearance({ skinTone: -1, hairColor: 'x', hairStyle: 1e9, build: 7, eyeColor: 2.7, frame: 'robot', height: NaN, faceShape: -3, wear: { top: 'cape', bottom: 'shorts', color: -2 } }, (m) => fixes.push(m));
    expect(out).toEqual({ skinTone: 0, hairColor: 0, hairStyle: 0, build: 1, eyeColor: 2, height: 0.5, faceShape: 0, wear: { top: 'singlet', bottom: 'shorts', color: 0 } });
    expect(fixes.length).toBeGreaterThanOrEqual(7);
    expect(sanitizeAppearance(null, () => {}).build).toBe(0.5);
    expect(sanitizeAppearance({ abilities: 1 } as unknown)).toMatchObject({ skinTone: 0, build: 0.5 });
  });

  it('never gives the female frame facial hair', () => {
    expect(sanitizeAppearance({ ...base, frame: 'female', facialHair: 2 }).facialHair).toBe(0);
    expect(appearanceOf({ ...base, frame: 'female', facialHair: 2 }).facialHair).toBe(0);
    expect(appearanceOf({ ...base, frame: 'male', facialHair: 2 }).facialHair).toBe(2);
  });

  it('save sanitiser keeps the sanctuary outfit and repairs a bad one', () => {
    const s = newSave('player', { name: 'T', appearance: { ...base, frame: 'female' }, createdAt: '2026-12-01T08:00:00+10:00' }, '2026-12-01T08:00:00+10:00');
    expect(s.settings.sanctuaryOutfit).toBe('training');
    const r = sanitizeSave({ ...s, settings: { ...s.settings, sanctuaryOutfit: 'gear' } }, '2026-12-02T08:00:00+10:00');
    expect(r.save?.settings.sanctuaryOutfit).toBe('gear');
    expect(r.save?.hero.appearance.frame).toBe('female');
    const bad = sanitizeSave({ ...s, settings: { ...s.settings, sanctuaryOutfit: 'nude' } }, '2026-12-02T08:00:00+10:00');
    expect(bad.save?.settings.sanctuaryOutfit).toBe('training');
    expect(bad.repairs.join()).toMatch(/sanctuaryOutfit/);
  });
});

describe('physique contract', () => {
  const legacy: Morphology = { armMass: 0.8, chestMass: 0.6, legMass: 0.1, shoulderWidth: 0.5, leanness: 0.2, posture: 0.3 };

  it('derives a bounded per-group physique from aggregate morphology', () => {
    const p = muscleMorphOf(legacy);
    for (const g of MUSCLE_GROUPS) {
      expect(p.size[g]).toBeGreaterThanOrEqual(0);
      expect(p.size[g]).toBeLessThanOrEqual(1);
      expect(p.definition[g]).toBeGreaterThanOrEqual(0);
      expect(p.definition[g]).toBeLessThanOrEqual(1);
    }
    expect(p.size.arms).toBeGreaterThan(p.size.thighs);
  });

  it('prefers the stored physique and clamps it', () => {
    const size = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, 2])) as Record<(typeof MUSCLE_GROUPS)[number], number>;
    const definition = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g, -1])) as typeof size;
    const p = muscleMorphOf({ ...legacy, muscles: { size, definition } });
    expect(p.size.calves).toBe(1);
    expect(p.definition.chest).toBe(0);
  });
});

describe('hero look dress', () => {
  const hero = { name: 'T', appearance: base, createdAt: '' };
  const progress = computeProgress([]);
  const items = starterItems();

  it('gear keeps item layers and the weapon; training and minimal drop them', () => {
    const gear = buildHeroLook(hero, progress, items);
    expect(gear.dress).toBe('gear');
    expect(gear.layers.length).toBeGreaterThan(0);
    for (const dress of ['training', 'minimal'] as const) {
      const l = buildHeroLook(hero, progress, items, { dress });
      expect(l.layers).toEqual([]);
      expect(l.weaponKind).toBe('fists');
    }
    expect(buildHeroLook(hero, progress, items, { dress: 'minimal' }).aura).toBe(0);
  });
});

it('the sanctuary preference only dresses the sanctuary look, including older saves', () => {
  const now = '2026-12-01T08:00:00+10:00';
  const save = newSave('player', { name: 'Test', appearance: base, createdAt: now }, now);
  delete save.settings.sanctuaryOutfit;
  const d = derive(save, now);
  expect(d.look.dress).toBe('gear');
  expect(d.sanctuaryLook.dress).toBe('training');
  expect(d.sanctuaryLook.layers).toEqual([]);
  save.settings.sanctuaryOutfit = 'gear';
  const dressed = derive(save, now);
  expect(dressed.sanctuaryLook).toBe(dressed.look);
});
