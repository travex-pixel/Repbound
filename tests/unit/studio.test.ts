import { afterEach, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { buildAssetIndex } from '../../src/assets/indexer';
import { createRegistry, registryFromIndex } from '../../src/assets/registry';
import { clearRegisteredItems, getItem, registerItems } from '../../src/core/items/inventory';
import {
  MORPH_PRESETS, PALETTES, buildStudioLook, explainProblem, pngSpriteIds, spriteSourceFromRegistry, withSlot, type StudioSettings,
} from '../../src/studio/studioLogic';

const base: StudioSettings = { palette: 'flow', stage: 1, morph: 'neutral', skinTone: 1, equipment: {} };
const ASSETS = resolve(__dirname, '../../public/assets');
const fakeImg = { width: 18, height: 24 } as unknown as HTMLImageElement;

afterEach(() => clearRegisteredItems());

describe('studio look', () => {
  it('uses equipped items only, in slot order, and the weapon kind', () => {
    const look = buildStudioLook(withSlot(withSlot(base, 'weapon', 'ember-cleaver'), 'back', 'wanderers-cloak'), getItem);
    expect(look.layers.length).toBeGreaterThan(0);
    expect(look.layers.some((l) => l.bone === 'cape')).toBe(true);
    expect(look.weaponKind).not.toBe('fists');
    expect(buildStudioLook(base, getItem).layers).toEqual([]);
  });
  it('ignores an item equipped in the wrong slot and unknown ids', () => {
    const look = buildStudioLook({ ...base, equipment: { head: 'ember-cleaver', body: 'nope' } }, getItem);
    expect(look.layers).toEqual([]);
  });
  it('every palette and morphology preset is bounded', () => {
    expect(PALETTES.length).toBe(7);
    for (const p of MORPH_PRESETS) for (const v of Object.values(p.m)) expect(v >= 0 && v <= 1).toBe(true);
  });
});

describe('studio with the repository assets', () => {
  it('the Dusk Mantle in public/assets loads, registers and reaches the hero look with no code change', async () => {
    const reg = registryFromIndex(buildAssetIndex(ASSETS), () => Promise.resolve(fakeImg));
    expect(reg.problems()).toEqual([]);
    const mantle = reg.items().find((i) => i.id === 'dusk-mantle');
    expect(mantle?.slot).toBe('back');
    expect(registerItems(reg.items())).toContain('dusk-mantle');
    const look = buildStudioLook(withSlot(base, 'back', 'dusk-mantle'), getItem);
    expect(pngSpriteIds(look)).toEqual(['png:equipment/dusk-mantle/mantle.png']);
    const src = spriteSourceFromRegistry(reg);
    expect(src.get('png:equipment/dusk-mantle/mantle.png')).toBeNull(); // not preloaded yet
    expect(await src.preload(pngSpriteIds(look))).toEqual([]);
    expect(src.get('png:equipment/dusk-mantle/mantle.png')).toMatchObject({ pivot: [17, 1], size: [18, 24] });
  });
  it('reports failed image loads instead of throwing', async () => {
    const reg = createRegistry(
      { '/assets/equipment/a-b/item.json': { id: 'a-b', name: 'A', slot: 'back', rarity: 'common', stats: {}, description: 'x', unlock: { kind: 'starter' }, sprites: { 'a.png': { pivot: [0, 0], size: [2, 2] } }, layers: [{ bone: 'cape', sprite: 'png:equipment/a-b/a.png', z: -1 }] } },
      { '/assets/equipment/a-b/a.png': '/assets/equipment/a-b/a.png' },
      () => Promise.reject(new Error('boom')),
    );
    const failed = await spriteSourceFromRegistry(reg).preload(['png:equipment/a-b/a.png']);
    expect(failed[0]).toContain('boom');
  });
});

describe('problem explanations', () => {
  it('turns validator messages into plain words with a fix', () => {
    const bone = explainProblem('assets/equipment/x/item.json: layer 2 uses bone "nek" — did you mean "neck"?');
    expect(bone.fix).toContain('neck');
    expect(explainProblem('assets/equipment/x/item.json: sprite file "a.png" was not found; item skipped').what).toMatch(/PNG/);
    expect(explainProblem('assets/equipment/x/item.json: id "x" must match the folder name "y"').fix).toMatch(/Rename/);
    const unknown = explainProblem('something odd');
    expect(unknown.problem).toBe('something odd');
    expect(unknown.fix.length).toBeGreaterThan(10);
  });
});
