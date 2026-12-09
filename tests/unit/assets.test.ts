import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateItemManifest, validatePartsManifest } from '../../src/assets/schema';
import { createRegistry } from '../../src/assets/registry';
import { readPng, readPngInfo, writePng } from '../../scripts/png';
import { parsePxl, pxlToPng } from '../../scripts/pixels-to-png';
import { validateAssets } from '../../scripts/validate-assets';

const FX = resolve(__dirname, '../fixtures/assets');
const json = (p: string) => JSON.parse(readFileSync(resolve(FX, p), 'utf8'));
const valid = () => json('valid/equipment/ember-scarf/item.json');

describe('item schema', () => {
  it('accepts the valid fixture', () => {
    const r = validateItemManifest(valid(), 'ember-scarf');
    expect(r.ok).toBe(true);
  });

  it('suggests the closest bone', () => {
    const r = validateItemManifest(json('invalid-bone/equipment/ember-scarf/item.json'), 'ember-scarf');
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('assets/equipment/ember-scarf/item.json: layer 2 uses bone "nek" — did you mean "neck"?');
  });

  it('reports slot, rarity, stats, weaponKind, unlock and layers problems together', () => {
    const r = validateItemManifest(json('invalid-stats/equipment/iron-helm/item.json'), 'iron-helm');
    const all = r.errors.join('\n');
    expect(all).toContain('slot "hed" is not valid — did you mean "head"?');
    expect(all).toContain('rarity "mythic" is not valid');
    expect(all).toContain('stat "atk" is 99, above the allowed maximum of 15');
    expect(all).toContain('stat "luck" is not valid');
    expect(all).toContain('"weaponKind" is only allowed on weapons');
    expect(all).toContain('unlock "level" needs');
    expect(all).toContain('"layers" must be a non-empty array');
  });

  it('checks id, z range, sprite references, pivots and slot bones', () => {
    const bad = { ...valid(), id: 'Ember_Scarf', layers: [
      { bone: 'head', sprite: 'png:equipment/ember-scarf/nope.png', z: 9 },
      { bone: 'chest', sprite: 'png:equipment/other/scarf.png', z: 0 },
    ], sprites: { 'scarf.png': { pivot: [20, 0], size: [8, 4] } } };
    const all = validateItemManifest(bad, 'ember-scarf').errors.join('\n');
    expect(all).toContain('must be kebab-case');
    expect(all).toContain('must match the folder name');
    expect(all).toContain('"z" must be a number from -3 to 3');
    expect(all).toContain('which a body item cannot use');
    expect(all).toContain('pivot [20,0] is outside the 8x4 image');
    expect(all).toContain("points at another item's folder");
  });

  it('requires a head item to have a head layer, and a weapon a weapon layer', () => {
    const head = { ...valid(), id: 'x', slot: 'head', layers: [{ bone: 'neck', sprite: 'proc:a', z: 0 }], sprites: {} };
    expect(validateItemManifest(head, 'x').errors.join()).toContain('needs at least one layer on "head"');
    const w = { ...valid(), id: 'x', slot: 'weapon', weaponKind: 'sword', layers: [{ bone: 'handF', sprite: 'proc:a', z: 0 }], sprites: {} };
    expect(validateItemManifest(w, 'x').errors.join()).toContain('"weapon"');
  });

  it('never throws on junk input', () => {
    for (const junk of [null, undefined, 3, 'x', [], { layers: 5, sprites: 'a', stats: [], unlock: 1 }]) {
      expect(validateItemManifest(junk, 'x').ok).toBe(false);
    }
  });

  it('validates parts.json', () => {
    expect(validatePartsManifest({ parts: {} }).ok).toBe(true);
    expect(validatePartsManifest({ parts: { head: { file: 'head.png', pivot: [2, 2], size: [8, 8] } } }).ok).toBe(true);
    expect(validatePartsManifest({ parts: { head: { file: 'head.png', pivot: [9, 2], size: [8, 8] } } }).errors[0]).toContain('outside');
    expect(validatePartsManifest(7).ok).toBe(false);
    const bad = validatePartsManifest({ parts: { torso: { file: 't.png', pivot: [1, 1], size: [4, 4] } } });
    expect(bad.ok).toBe(false);
    expect(bad.errors[0]).toContain('"torso" is not a body part');
  });

  it('registers body-part overrides as body:<part> sprites', () => {
    const reg = createRegistry(
      { '/assets/characters/hero/parts.json': { parts: { chest: { file: 'chest.png', pivot: [5, 0], size: [10, 12] } } } },
      { '/assets/characters/hero/chest.png': '/a/chest.png' },
    );
    expect(reg.problems()).toEqual([]);
    expect(reg.spriteMeta('body:chest')).toEqual({ url: '/a/chest.png', pivot: [5, 0], size: [10, 12] });
    expect(Object.keys(reg.bodyOverrides())).toEqual(['chest']);
  });
});

describe('registry', () => {
  const modules = {
    '/assets/equipment/ember-scarf/item.json': { default: valid() },
    '/assets/equipment/invalid-bone/item.json': json('invalid-bone/equipment/ember-scarf/item.json'),
    '/assets/characters/hero/parts.json': { parts: {} },
  };
  const urls = { '/assets/equipment/ember-scarf/scarf.png': '/a/scarf-123.png' };

  it('skips invalid manifests and lists them as problems', () => {
    const reg = createRegistry(modules, urls);
    expect(reg.items().map((i) => i.id)).toEqual(['ember-scarf']);
    expect(reg.items()[0]).not.toHaveProperty('sprites');
    expect(reg.problems().join('\n')).toContain('must match the folder name');
  });

  it('resolves sprite metadata and skips items whose PNG is missing', () => {
    const reg = createRegistry(modules, urls);
    expect(reg.spriteMeta('png:equipment/ember-scarf/scarf.png')).toEqual({ url: '/a/scarf-123.png', pivot: [4, 0], size: [8, 4] });
    expect(reg.spriteMeta('png:equipment/nope/x.png')).toBeNull();
    const none = createRegistry({ '/assets/equipment/ember-scarf/item.json': valid() }, {});
    expect(none.items()).toEqual([]);
    expect(none.problems()[0]).toContain('"scarf.png" was not found');
  });

  it('caches loaded images', async () => {
    let calls = 0;
    const reg = createRegistry(modules, urls, async () => { calls++; return {} as HTMLImageElement; });
    const id = 'png:equipment/ember-scarf/scarf.png';
    const [a, b] = await Promise.all([reg.loadImage(id), reg.loadImage(id)]);
    expect(a).toBe(b);
    expect(calls).toBe(1);
    await expect(reg.loadImage('png:equipment/x/y.png')).rejects.toThrow('Unknown sprite');
  });
});

describe('png tooling', () => {
  it('round-trips RGBA', () => {
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0, 9, 8, 7, 6]);
    const buf = writePng(2, 2, rgba);
    expect(readPngInfo(buf)).toMatchObject({ width: 2, height: 2, colorType: 6, hasAlpha: true });
    expect([...readPng(buf).rgba]).toEqual([...rgba]);
  });

  it('rejects non-PNG data with a message instead of crashing the reader', () => {
    expect(() => readPngInfo(Buffer.from('hello world'))).toThrow('not a PNG');
  });

  it('turns a pixel grid into a PNG of the right size', () => {
    const txt = '. = transparent\na = #ff0000\n\n.a.\naaa\n';
    const info = readPngInfo(pxlToPng(txt));
    expect([info.width, info.height]).toEqual([3, 2]);
    expect([...parsePxl(txt).rgba.subarray(0, 8)]).toEqual([0, 0, 0, 0, 255, 0, 0, 255]);
    expect(() => parsePxl('a = #ff0000\n\naa\naaa\n')).toThrow('row 2');
    expect(() => parsePxl('a = #ff0000\n\nab\n')).toThrow('"b" is not in the palette');
  });

  it('the fixture PNG is the 8x4 output of its .pxl', () => {
    const info = readPngInfo(readFileSync(resolve(FX, 'valid/equipment/ember-scarf/scarf.png')));
    expect([info.width, info.height, info.hasAlpha]).toEqual([8, 4, true]);
  });
});

describe('validate-assets script', () => {
  it('passes the valid fixture', async () => {
    const r = await validateAssets(resolve(FX, 'valid'), '/nonexistent');
    expect(r.errors).toEqual([]);
    expect(r.items).toBe(1);
  });

  it('fails on missing PNG, wrong size and schema errors', async () => {
    expect((await validateAssets(resolve(FX, 'missing-png'), '/nonexistent')).errors[0]).toContain('boot.png: file is missing');
    expect((await validateAssets(resolve(FX, 'wrong-size'), '/nonexistent')).errors[0]).toContain('image is 8x4 but the manifest says size [16, 16]');
    expect((await validateAssets(resolve(FX, 'invalid-bone'), '/nonexistent')).errors.length).toBeGreaterThan(0);
  });
});

describe('asset index (D15)', async () => {
  const { buildAssetIndex } = await import('../../src/assets/indexer');
  const { registryFromIndex } = await import('../../src/assets/registry');
  it('inlines manifests and lists PNGs under /assets URLs, and the registry reads it', () => {
    const index = buildAssetIndex(resolve(FX, 'valid'));
    expect(Object.keys(index.json).every((k) => k.startsWith('/assets/'))).toBe(true);
    expect(index.png.every((p) => p.startsWith('/assets/') && p.endsWith('.png'))).toBe(true);
    const reg = registryFromIndex(index);
    expect(reg.problems()).toEqual([]);
    expect(reg.items().length).toBe(Object.keys(index.json).filter((k) => k.endsWith('/item.json')).length);
  });
});

describe('frame-specific body parts', () => {
  const entry = { file: 'c.png', pivot: [5, 0], size: [10, 12] };
  it('validates <bone>@male and <bone>@female and rejects an unknown frame or bone', () => {
    expect(validatePartsManifest({ parts: { 'chest@female': entry, 'chest@male': entry, chest: entry } }).ok).toBe(true);
    const badFrame = validatePartsManifest({ parts: { 'chest@other': entry } });
    expect(badFrame.ok).toBe(false);
    expect(badFrame.errors[0]).toContain('names the frame "other"');
    const badBone = validatePartsManifest({ parts: { 'torso@female': entry } });
    expect(badBone.errors[0]).toContain('"torso@female" is not a body part');
  });
  it('registers chest@female as body:chest@female next to the generic body:chest', () => {
    const reg = createRegistry(
      { '/assets/characters/hero/parts.json': { parts: { chest: entry, 'chest@female': { ...entry, file: 'cf.png' } } } },
      { '/assets/characters/hero/c.png': '/a/c.png', '/assets/characters/hero/cf.png': '/a/cf.png' },
    );
    expect(reg.problems()).toEqual([]);
    expect(reg.spriteMeta('body:chest@female')?.url).toBe('/a/cf.png');
    expect(reg.spriteMeta('body:chest')?.url).toBe('/a/c.png');
    expect(reg.spriteMeta('body:chest@male')).toBeNull();
  });
});
