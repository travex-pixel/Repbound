import { describe, expect, it } from 'vitest';
import { buildHeroLook, deriveArchetype, stageTitleFor } from '../../src/core/character';
import { computeProgress } from '../../src/core/progression';
import type { Hero, ItemDef } from '../../src/core/types';

const hero: Hero = { name: 'Ash', createdAt: '2026-12-01T00:00:00Z', appearance: { skinTone: 1, hairColor: 2, hairStyle: 0, build: 0.5, eyeColor: 1 } };

describe('deriveArchetype', () => {
  it('pure at >= 0.55', () => {
    const a = deriveArchetype({ iron: 0.6, gale: 0.3, flow: 0.1 });
    expect(a).toMatchObject({ kind: 'pure', id: 'iron', className: 'Ironclad', primary: 'iron' });
    expect(deriveArchetype({ iron: 0.1, gale: 0.55, flow: 0.35 }).className).toBe('Windrunner');
  });
  it('hybrid ids are sorted alphabetically', () => {
    expect(deriveArchetype({ iron: 0.45, gale: 0.45, flow: 0.1 })).toMatchObject({ kind: 'hybrid', id: 'gale+iron', className: 'Stormbreaker', primary: 'iron', secondary: 'gale' });
    expect(deriveArchetype({ iron: 0.5, gale: 0.1, flow: 0.4 }).id).toBe('flow+iron');
    expect(deriveArchetype({ iron: 0.1, gale: 0.45, flow: 0.45 }).id).toBe('flow+gale');
  });
  it('balanced when the smallest share is >= 0.22', () => {
    expect(deriveArchetype({ iron: 0.34, gale: 0.33, flow: 0.33 })).toMatchObject({ kind: 'balanced', id: 'balanced', className: 'Wayfarer' });
    expect(deriveArchetype({ iron: 0.5, gale: 0.28, flow: 0.22 }).kind).toBe('balanced');
  });
  it('has stage titles', () => {
    expect(deriveArchetype({ iron: 1, gale: 0, flow: 0 }, 3).stageTitle).toBe('Titan');
    expect(stageTitleFor('flow+gale', 2)).toBe('Bladedancer');
    expect(stageTitleFor('balanced', 0)).toBe('Novice');
  });
});

describe('buildHeroLook', () => {
  const p = computeProgress([]);
  const sword: ItemDef = { id: 's', name: 'Sword', slot: 'weapon', rarity: 'common', stats: {}, description: '', unlock: { kind: 'starter' }, weaponKind: 'sword', layers: [{ bone: 'weapon', sprite: 'proc:sword', z: 1 }] };
  const helm: ItemDef = { id: 'h', name: 'Helm', slot: 'head', rarity: 'common', stats: {}, description: '', unlock: { kind: 'starter' }, layers: [{ bone: 'head', sprite: 'proc:helm', z: 1, morph: true }] };
  it('uses fists when unarmed and nothing else equipped', () => {
    const l = buildHeroLook(hero, p, []);
    expect(l.weaponKind).toBe('fists');
    expect(l.layers).toEqual([]);
    expect(l.palette).toBe(p.archetype.id);
    expect(l.aura).toBeGreaterThanOrEqual(0);
    expect(l.aura).toBeLessThanOrEqual(1);
  });
  it('takes layers and weapon kind from equipped items', () => {
    const l = buildHeroLook(hero, p, [sword, helm]);
    expect(l.weaponKind).toBe('sword');
    expect(l.layers.map((x) => x.sprite)).toEqual(['proc:sword', 'proc:helm']);
  });
  it('aura grows with stage', () => {
    const hi = { ...p, stage: 3 as const, attributes: { ...p.attributes, mastery: 80 } };
    expect(buildHeroLook(hero, hi, []).aura).toBeGreaterThan(buildHeroLook(hero, p, []).aura);
  });
});
