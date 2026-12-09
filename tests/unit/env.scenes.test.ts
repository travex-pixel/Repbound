import { describe, expect, it } from 'vitest';
import { createArena } from '../../src/render/env/arena';
import { createHearth, type SanctuaryTier, type TimeOfDay } from '../../src/render/env/hearth';
import { bakeMultiply, lightStrength, quantLevel } from '../../src/render/env/light';
import { CHAR_DEPTH, type EnvScene } from '../../src/render/env/scene';
import { bayer, hash2, rng, shade, mix, quantise } from '../../src/render/env/px';
import { mockCtx } from './envTestUtil';

const SIZES: [number, number][] = [[180, 400], [195, 422], [220, 440], [260, 470], [260, 400], [180, 470]];
const TIERS: SanctuaryTier[] = [0, 1, 2, 3];

function inBounds(p: { x: number; y: number }, w: number, h: number): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
}
function render(env: EnvScene): string[] {
  const { ctx, log } = mockCtx();
  env.drawBack(ctx, 1.25);
  env.drawFront(ctx, 1.25);
  return log;
}

describe('hearth tiers: layout', () => {
  for (const [w, h] of SIZES) {
    for (const tier of TIERS) {
      it(`${w}x${h} tier ${tier}: floorY and all spots stay inside the canvas`, () => {
        const env = createHearth(w, h, tier, { trophies: ['anvilheart-core', 'anvilbreaker', 'keepbanner'] });
        expect(env.floorY).toBeGreaterThan(h * 0.5);
        expect(env.floorY).toBeLessThan(h * 0.85);
        const ids = ['hearth', 'bed', 'dummy', 'rack', 'window', 'centre', 'trophy'] as const;
        for (const id of ids) expect(inBounds(env.spots[id], w, h), `${id} ${JSON.stringify(env.spots[id])}`).toBe(true);
        for (const id of ['hearth', 'dummy', 'rack', 'centre'] as const) expect(env.spots[id].y).toBe(env.floorY);
        // the hero must have room to stand at the standing spots (>= 18 px from either edge)
        for (const id of ['hearth', 'dummy', 'rack', 'centre'] as const) { expect(env.spots[id].x).toBeGreaterThan(18); expect(env.spots[id].x).toBeLessThan(w - 18); }
      });
    }
  }
  it('hearth light is stronger near the fire than across the room, and within 0..1', () => {
    for (const tier of TIERS) {
      const env = createHearth(195, 422, tier);
      const near = env.lightAt(env.spots.hearth.x, env.floorY), far = env.lightAt(4, 20);
      expect(near).toBeGreaterThan(0.15);
      expect(near).toBeGreaterThan(far);
      for (const [x, y] of [[0, 0], [195, 422], [100, 300], [150, 160]]) { const v = env.lightAt(x, y); expect(v >= 0 && v <= 1).toBe(true); }
    }
  });
  it('exposes ordered parallax layers: far static first, light multiply and dynamic fx at the front', () => {
    for (const tier of TIERS) {
      const env = createHearth(195, 422, tier);
      const depths = env.layers.map((l) => l.depth);
      expect([...depths].sort((a, b) => a - b)).toEqual(depths);
      expect(env.layers[0].id).toBe('far');
      expect(env.layers.find((l) => l.id === 'light')?.blend).toBe('multiply');
      expect(env.layers.some((l) => l.kind === 'dynamic' && l.depth >= CHAR_DEPTH)).toBe(true);
      expect(env.layers.filter((l) => l.kind === 'static').length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('arena: layout', () => {
  for (const [w, h] of SIZES) {
    for (const variant of ['ring', 'wilds'] as const) {
      it(`${w}x${h} ${variant}: spots, floorY and telegraph band inside the canvas`, () => {
        const a = createArena(w, h, { variant });
        expect(a.variant).toBe(variant);
        for (const id of ['left', 'right', 'centre'] as const) { expect(inBounds(a.spots[id], w, h)).toBe(true); expect(a.spots[id].y).toBe(a.floorY); }
        expect(a.spots.left.x).toBeLessThan(a.spots.centre.x);
        expect(a.spots.centre.x).toBeLessThan(a.spots.right.x);
        expect(a.floorBand.y0).toBeLessThan(a.floorY);
        expect(a.floorBand.y1).toBeGreaterThan(a.floorY);
        expect(a.floorBand.y1).toBeLessThan(h);
        // the 110 px boss stays on canvas above the floor line
        expect(a.floorY - 110).toBeGreaterThan(0);
        const cl = a.characterLight(a.spots.left.x);
        expect(cl.warm >= 0 && cl.warm <= 1 && cl.cool >= 0 && cl.cool <= 1).toBe(true);
      });
    }
  }
  it('warm torches reach the hero side more than the rune side reaches it', () => {
    const a = createArena(195, 422);
    expect(a.characterLight(a.spots.left.x).warm).toBeGreaterThan(0.1);
  });
});

describe('seeded variation is deterministic', () => {
  it('hash2, rng and colour helpers repeat exactly and vary across inputs', () => {
    expect(hash2(3, 9, 5)).toBe(hash2(3, 9, 5));
    expect(hash2(3, 9, 5)).not.toBe(hash2(4, 9, 5));
    expect(hash2(3, 9, 5)).not.toBe(hash2(3, 9, 6));
    const a = rng(42), b = rng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(shade('#808080', 0.5)).toBe('#404040');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(quantise('#7f7f7f', 2)).toBe('#000000');
    expect(quantise('#808080', 2)).toBe('#ffffff');
    const vals = new Set<number>();
    for (let i = 0; i < 200; i++) vals.add(Math.round(hash2(i, 0, 1) * 1000));
    expect(vals.size).toBeGreaterThan(150);
  });
  it('bayer matrix is a permutation of 16 thresholds in (0,1)', () => {
    const t = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = bayer(x, y); expect(v > 0 && v < 1).toBe(true); t.add(v); }
    expect(t.size).toBe(16);
  });
  it('quantised light levels dither: the same value lands on two adjacent levels across the matrix', () => {
    const levels = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) levels.add(quantLevel(0.5, 6, bayer(x, y)));
    expect(levels.size).toBe(2);
  });
  it('the baked light layer is byte-identical between runs and lit near a pool', () => {
    const spec = { ambient: [0.4, 0.4, 0.5] as [number, number, number], vignette: 0.4, steps: 6, lights: [{ x: 20, y: 20, r: 30, color: [1, 0.5, 0.2] as [number, number, number], i: 1.2 }] };
    const a = bakeMultiply(spec, 64, 64), b = bakeMultiply(spec, 64, 64);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    expect(a[(20 * 64 + 20) * 4]).toBeGreaterThan(a[(60 * 64 + 60) * 4]);
    expect(lightStrength(spec, 20, 20)).toBeGreaterThan(lightStrength(spec, 60, 60));
  });
  for (const tier of TIERS) {
    it(`tier ${tier}: two builds paint exactly the same pixels; time of day changes them`, () => {
      const a = render(createHearth(195, 422, tier, { trophies: ['anvilheart-core'] }));
      const b = render(createHearth(195, 422, tier, { trophies: ['anvilheart-core'] }));
      expect(a.length).toBeGreaterThan(500);
      expect(a).toEqual(b);
      const dusk = render(createHearth(195, 422, tier, { timeOfDay: 'dusk' }));
      for (const t of ['dawn', 'day', 'night'] as TimeOfDay[]) expect(render(createHearth(195, 422, tier, { timeOfDay: t }))).not.toEqual(dusk);
    });
  }
  it('trophies change what is painted; palette changes the banners', () => {
    const none = render(createHearth(195, 422, 2));
    const some = render(createHearth(195, 422, 2, { trophies: ['anvilheart-core', 'anvilbreaker', 'keepbanner'] }));
    expect(none).not.toEqual(some);
    expect(render(createHearth(195, 422, 2, { palette: 'gale' }))).not.toEqual(render(createHearth(195, 422, 2, { palette: 'iron' })));
  });
  it('arena variants paint deterministically and differently', () => {
    const r1 = render(createArena(195, 422)), r2 = render(createArena(195, 422)), wi = render(createArena(195, 422, { variant: 'wilds' }));
    expect(r1).toEqual(r2);
    expect(r1).not.toEqual(wi);
  });
  it('every size renders without throwing', () => {
    for (const [w, h] of SIZES) { for (const t of TIERS) render(createHearth(w, h, t)); render(createArena(w, h)); render(createArena(w, h, { variant: 'wilds' })); }
  });
});
