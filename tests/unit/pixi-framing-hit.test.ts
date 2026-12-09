import { describe, expect, it } from 'vitest';
import { BOSS_BACK, CONTACT_D, CONTACT_GAP, FIST_REACH, MARGIN, MAX_GAP, farScale, pairLayout, rivalSlots, screenGap } from '../../src/render/pixi/battleFrame';
import { inRect, maskHit, pickHearthTarget, tapZone, MIN_TAP_H, MIN_TAP_W, type OpaqueMask } from '../../src/render/pixi/hit';
import { createHearth, type SanctuaryTier } from '../../src/render/env/hearth';

const WIDTHS = [180, 195, 215, 260]; // 360, 390, 430 CSS wide phones and the 520 px desktop column, at scale 2

describe('boss fight framing (battleFrame)', () => {
  for (const w of WIDTHS) {
    it(`${w}px: hero and boss body stay on screen at every sim distance and position`, () => {
      for (let a = 20; a <= 175; a += 5) for (let b = a + 8; b <= 175; b += 5) {
        const l = pairLayout(w, a, b);
        const reach = Math.min(FIST_REACH, w - 2 * MARGIN - BOSS_BACK);
        expect(l.boss - l.hero, `gap ${b - a}`).toBe(Math.round(screenGap(b - a, w)));
        expect(l.boss - reach, `left a=${a} b=${b}`).toBeGreaterThanOrEqual(MARGIN - 1);
        expect(l.hero - 14).toBeGreaterThanOrEqual(MARGIN - 1);
        expect(l.boss + BOSS_BACK, `right a=${a} b=${b}`).toBeLessThanOrEqual(w - MARGIN + 1);
      }
    });
    it(`${w}px: melee range puts the hero at the fist, wider gaps never invert`, () => {
      expect(screenGap(CONTACT_GAP, w)).toBe(CONTACT_D);
      let prev = 0;
      for (let g = 8; g <= MAX_GAP; g++) { const s = screenGap(g, w); expect(s).toBeGreaterThanOrEqual(prev); prev = s; }
      expect(screenGap(8, w)).toBeGreaterThanOrEqual(CONTACT_D - 8); // never inside the torso
    });
  }
  it('the far scale is 1 on wide screens and shrinks on a 360 phone', () => {
    expect(farScale(260)).toBeGreaterThan(0.5);
    expect(farScale(180)).toBeLessThan(0.2);
    expect(farScale(180)).toBeGreaterThanOrEqual(0.02);
  });
  it('telegraph lane ends where a hero standing that sim distance away is drawn', () => {
    for (const w of WIDTHS) for (const lane of [46, 54, 64]) {
      const l = pairLayout(w, 80, 80 + lane);
      expect(l.boss - Math.round(screenGap(lane, w))).toBe(l.hero);
    }
  });
});

describe('rival line-up', () => {
  for (const w of [180, 195, 215, 260]) {
    it(`${w}px: six rivals have distinct slots, left to right, inside the screen, neighbours on different rows`, () => {
      const s = rivalSlots(6, w, 300);
      expect(new Set(s.map((p) => `${p.x},${p.y}`)).size).toBe(6);
      for (let i = 0; i < 6; i++) {
        expect(s[i]!.x).toBeGreaterThanOrEqual(20); expect(s[i]!.x).toBeLessThanOrEqual(w - 20);
        if (i) { expect(s[i]!.x).toBeGreaterThan(s[i - 1]!.x); expect(s[i]!.y).not.toBe(s[i - 1]!.y); }
        if (i >= 3) expect(s[i]!.x - s[i - 3]!.x, 'same row').toBeGreaterThanOrEqual(0.4 * (w - 40) * 3 / 5 + 0);
      }
    });
  }
  it('one rival stands in the middle', () => { expect(rivalSlots(1, 195, 300)[0]).toEqual({ x: 98, y: 300 }); });
});

function mask(x0: number, y0: number, w: number, h: number, on: (x: number, y: number) => boolean): OpaqueMask {
  const alpha = new Uint8Array(w * h);
  let x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { alpha[y * w + x] = 1; x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  return { x0, y0, x1: x0 + x1, y1: y0 + y1, w, h, ox: x0, oy: y0, alpha };
}

describe('hit mapping', () => {
  it('tapZone grows small art to a tappable size and leaves big art alone', () => {
    const z = tapZone({ x: 100, y: 50, w: 4, h: 6 });
    expect(z.w).toBe(MIN_TAP_W); expect(z.h).toBe(MIN_TAP_H);
    expect(z.x + z.w / 2).toBe(102); expect(z.y + z.h / 2).toBe(53);
    expect(tapZone({ x: 0, y: 0, w: 40, h: 50 })).toEqual({ x: 0, y: 0, w: 40, h: 50 });
  });
  it('maskHit follows drawn pixels, not the bounding box', () => {
    const m = mask(10, 10, 20, 20, (x, y) => x < 6 && y < 20); // an L-less bar on the left
    expect(maskHit(m, 12, 20)).toBe(true);
    expect(maskHit(m, 28, 20)).toBe(false); // inside the box, on empty pixels
    expect(maskHit(m, 100, 100)).toBe(false);
  });

  for (const tier of [0, 1, 2, 3] as SanctuaryTier[]) {
    for (const [w, h] of [[180, 400], [195, 422], [260, 470]] as const) {
      const env = createHearth(w, h, tier, { timeOfDay: 'night', trophies: ['anvilheart-core'] });
      const ctx = { objects: env.objects, hero: null, floorY: env.floorY, hasTrophies: true };
      it(`tier ${tier} ${w}x${h}: every object's zone is its own art, inside the canvas`, () => {
        for (const [id, r] of Object.entries(env.objects)) {
          expect(r!.w, id).toBeGreaterThan(0); expect(r!.h, id).toBeGreaterThan(0);
          expect(r!.x + r!.w, id).toBeGreaterThan(0); expect(r!.x, id).toBeLessThan(w);
          expect(r!.y + r!.h, id).toBeGreaterThan(0); expect(r!.y, id).toBeLessThan(env.floorY + 4);
          const c = { x: r!.x + r!.w / 2, y: r!.y + r!.h / 2 };
          expect(pickHearthTarget(ctx, c.x, c.y), `${id} centre`).toBe(id);
        }
        expect(env.objects.fire).toBeDefined();
        expect(env.objects.dummy === undefined).toBe(tier === 3);
      });
      it(`tier ${tier} ${w}x${h}: the old standing spots are not tap zones (the hero stands there, the object is elsewhere)`, () => {
        const f = env.objects.fire!;
        // the point where the hero used to sit on top of the flames now belongs to the floor, not the fire
        const old = pickHearthTarget(ctx, env.spots.hearth.x + 16, env.floorY - 20);
        expect(old === 'fire' && inRect(tapZone(f), env.spots.hearth.x + 16, env.floorY - 20)).toBe(false);
      });
      it(`tier ${tier} ${w}x${h}: the sit spot is beside the fire, not under it`, () => {
        const f = env.objects.fire!;
        expect(env.sitX).toBeGreaterThanOrEqual(14);
        expect(env.sitX).toBeLessThan(f.x + f.w / 2); // on the near side, facing right to the fire
        if (f.y + f.h > env.floorY - 60) expect(env.sitX + 16, 'body clear of the flames').toBeLessThanOrEqual(f.x + 2); // camp fire stands on the floor
        else expect(f.y + f.h, 'fire is in the wall above the hero').toBeLessThan(env.floorY - 50);
      });
    }
  }

  it('a seated hero beside the fire does not swallow taps on the flames; one on top of it does', () => {
    const env = createHearth(195, 422, 0, { timeOfDay: 'day' });
    const f = env.objects.fire!;
    const fc = { x: f.x + f.w / 2, y: f.y + f.h / 2 };
    const seated = mask(env.sitX - 16, env.floorY - 36, 32, 40, () => true);
    const base = { objects: env.objects, floorY: env.floorY, hasTrophies: false };
    expect(pickHearthTarget({ ...base, hero: seated }, fc.x, fc.y)).toBe('fire');
    expect(pickHearthTarget({ ...base, hero: seated }, env.sitX, env.floorY - 18)).toBe('hero');
    const onFire = mask(fc.x - 16, env.floorY - 36, 32, 40, () => true);
    expect(pickHearthTarget({ ...base, hero: onFire }, fc.x, fc.y + 6)).toBe('hero');
  });

  it('floor strip walks, empty sky does nothing, trophy zone needs a trophy', () => {
    const env = createHearth(195, 422, 1, { timeOfDay: 'day' });
    const base = { objects: env.objects, hero: null, floorY: env.floorY };
    expect(pickHearthTarget({ ...base, hasTrophies: false }, 100, env.floorY + 10)).toBe('floor');
    expect(pickHearthTarget({ ...base, hasTrophies: false }, 100, 4)).toBeNull();
    const t = env.objects.trophy!;
    expect(pickHearthTarget({ ...base, hasTrophies: false }, t.x + t.w / 2, t.y + t.h / 2)).not.toBe('trophy');
    expect(pickHearthTarget({ ...base, hasTrophies: true }, t.x + t.w / 2, t.y + t.h / 2)).toBe('trophy');
  });
});
