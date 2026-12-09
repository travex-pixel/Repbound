// Head rig: two constructions (male, female), face features, marks, facial hair, hairstyles and palettes.
// Render tests run the real HeroRig in headless Chromium (as tests/unit/helpers/silhouette.ts does) and compare head pixels.
import { afterAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { resolve } from 'node:path';
import { APPEARANCE_COUNTS, appearanceOf } from '../../src/core/character/appearance';
import type { BodyFrame, HeroAppearance, PartLayer } from '../../src/core/types';
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES, eyeFor, hairFor, resolvePalette, skinFor } from '../../src/render/rig/palettes';
import { headGearOf, HAIRSTYLE_COUNT } from '../../src/render/rig/painters/head';
import { hasChromium } from './helpers/silhouette';

type Expr = 'neutral' | 'determined' | 'happy' | 'strain' | 'hurt' | 'sleep';
const EXPRS: Expr[] = ['neutral', 'determined', 'happy', 'strain', 'hurt', 'sleep'];

interface Spec { app: Partial<HeroAppearance>; expr?: Expr; blink?: boolean; detail?: 1 | 2; facing?: 1 | -1; layers?: PartLayer[] }
interface Shot { err?: string; w: number; h: number; px: string; alpha: string }

let browser: Browser | null = null;
let bundle: string | null = null;
async function getBundle(): Promise<string> {
  if (bundle) return bundle;
  const entry = resolve(__dirname, '../../src/render/rig/HeroRig.ts').replace(/\\/g, '/');
  const out = await build({
    stdin: {
      contents: `import { HeroRig } from '${entry}';
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
window.__heads = (specs) => specs.map((s) => {
  try {
    const look = { appearance: Object.assign({ skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 1 }, s.app), morphology: { armMass: .5, chestMass: .5, legMass: .5, shoulderWidth: .5, leanness: .5, posture: .5 }, stage: 1, archetypeId: 'iron', primaryFamily: 'iron', palette: 'iron', layers: s.layers || [], weaponKind: 'fists', aura: 0, dress: 'gear' };
    const r = new HeroRig(look, undefined, 1);
    r.shadow = false; r.rim = 0; r.reducedMotion = true;
    r.setExpression(s.expr || 'neutral');
    r.play('idle', { loop: true });
    for (let i = 0; i < 20; i++) r.update(1 / 60);
    if (s.blink) r.play('blink');
    const D = s.detail || 1;
    let canvas, ox, oy;
    const a = r.anchors(0, 0, 1);
    if ((s.facing || 1) === -1) {
      canvas = document.createElement('canvas'); canvas.width = 128 * D; canvas.height = 112 * D;
      const g = canvas.getContext('2d'); g.scale(D, D); r.draw(g, 64, 96, -1);
      ox = 64 * D - a.head.x * D; oy = 96 * D + a.head.y * D;
    } else {
      const c = r.renderToCanvas({ detail: D }); canvas = c.canvas; ox = c.originX + a.head.x * D; oy = c.originY + a.head.y * D;
    }
    // head window: 26 px each side horizontally, 26 above and 16 below the skull centre
    const x0 = Math.round(ox - 26 * D), y0 = Math.round(oy - 26 * D), w = 52 * D, h = 42 * D;
    const d = canvas.getContext('2d').getImageData(x0, y0, w, h).data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
    return { w, h, px: b64(new Uint8Array(d.buffer)), alpha: b64(alpha) };
  } catch (e) { return { err: String(e && e.stack || e), w: 0, h: 0, px: '', alpha: '' }; }
});`,
      resolveDir: resolve(__dirname, '../..'),
      loader: 'ts',
    },
    bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
  });
  bundle = out.outputFiles[0].text;
  return bundle;
}
async function heads(specs: Spec[]): Promise<Shot[]> {
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.setContent('<html><body></body></html>');
    await page.addScriptTag({ content: await getBundle() });
    return (await page.evaluate((s) => (window as unknown as { __heads: (x: unknown) => unknown }).__heads(s), specs as unknown)) as Shot[];
  } finally {
    await page.close();
  }
}
const maskXor = (a: Shot, b: Shot): number => {
  const x = Buffer.from(a.alpha, 'base64'), y = Buffer.from(b.alpha, 'base64');
  let xor = 0, ca = 0, cb = 0;
  for (let i = 0; i < x.length; i++) { xor += x[i] ^ y[i]; ca += x[i]; cb += y[i]; }
  return xor / Math.max(ca, cb, 1);
};
const topRow = (a: Shot): number => {
  const x = Buffer.from(a.alpha, 'base64');
  for (let i = 0; i < x.length; i++) if (x[i]) return Math.floor(i / a.w);
  return -1;
};

const FRAMES: BodyFrame[] = ['male', 'female'];
type Feature = 'faceShape' | 'eyeShape' | 'browStyle' | 'noseStyle' | 'mouthStyle' | 'facialHair' | 'mark' | 'hairStyle' | 'skinTone' | 'hairColor' | 'eyeColor';
const countOf = (f: Feature, frame: BodyFrame): number => {
  const c = APPEARANCE_COUNTS[f];
  return typeof c === 'number' ? c : c[frame];
};
const FEATURES: Feature[] = ['faceShape', 'eyeShape', 'browStyle', 'noseStyle', 'mouthStyle', 'facialHair', 'mark', 'hairStyle', 'skinTone', 'hairColor', 'eyeColor'];
const featuresOf = (frame: BodyFrame): Feature[] => FEATURES.filter((f) => f !== 'facialHair' || frame === 'male');

describe('head palettes and counts (no browser)', () => {
  it('APPEARANCE_COUNTS match the palettes and hairstyles painted', () => {
    expect(APPEARANCE_COUNTS.skinTone).toBe(SKIN_TONES.length);
    expect(APPEARANCE_COUNTS.hairColor).toBe(HAIR_COLORS.length);
    expect(APPEARANCE_COUNTS.eyeColor).toBe(EYE_COLORS.length);
    expect(APPEARANCE_COUNTS.hairStyle.male).toBe(HAIRSTYLE_COUNT.male);
    expect(APPEARANCE_COUNTS.hairStyle.female).toBe(HAIRSTYLE_COUNT.female);
    expect(SKIN_TONES).toHaveLength(8);
    expect(HAIR_COLORS).toHaveLength(8);
    expect(EYE_COLORS).toHaveLength(6);
    expect([APPEARANCE_COUNTS.faceShape, APPEARANCE_COUNTS.eyeShape, APPEARANCE_COUNTS.browStyle, APPEARANCE_COUNTS.noseStyle, APPEARANCE_COUNTS.mouthStyle, APPEARANCE_COUNTS.facialHair, APPEARANCE_COUNTS.mark]).toEqual([4, 3, 3, 3, 3, 4, 5]);
  });
  it('keeps the original six skin, hair and eye colours at their old indices', () => {
    expect(SKIN_TONES.slice(0, 6)).toEqual(['#f3cfb0', '#e6b68a', '#d39a63', '#b07444', '#8a5530', '#5e3a22']);
    expect(HAIR_COLORS.slice(0, 6)).toEqual(['#4b2a18', '#2a1a14', '#6b3a1e', '#7a2f1c', '#5a524a', '#1d2236']);
    expect(EYE_COLORS).toEqual(['#c26a22', '#6b3f22', '#3c8a5a', '#3f6fc0', '#7a8590', '#7a4fb0']);
  });
  it('every skin tone has a distinct, darker shade and a lighter rim, and the range is inclusive', () => {
    const lums: number[] = [];
    for (let i = 0; i < SKIN_TONES.length; i++) {
      const s = skinFor({ skinTone: i } as HeroAppearance);
      expect(s.base).toMatch(/^#[0-9a-f]{6}$/);
      expect(s.shade).not.toBe(s.base);
      expect(s.lum).toBeGreaterThan(0);
      expect(s.light).not.toBe(s.base);
      lums.push(s.lum);
    }
    expect(Math.max(...lums)).toBeGreaterThan(0.75);
    expect(Math.min(...lums)).toBeLessThan(0.2);
    expect(new Set(SKIN_TONES).size).toBe(8);
    expect(new Set(HAIR_COLORS).size).toBe(8);
  });
  it('palette lookups wrap modulo the counts', () => {
    expect(skinFor({ skinTone: 9 } as HeroAppearance).base).toBe(SKIN_TONES[1]);
    expect(hairFor({ hairColor: 8 } as HeroAppearance).base).toBe(HAIR_COLORS[0]);
    expect(eyeFor({ eyeColor: 7 } as HeroAppearance)).toBe(EYE_COLORS[1]);
  });
  it('appearanceOf never carries facial hair on the female frame, and the plaster is the default mark', () => {
    expect(appearanceOf({ skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0, frame: 'female', facialHair: 3 }).facialHair).toBe(0);
    expect(appearanceOf({ skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 }).mark).toBe(0);
  });
  it('headGearOf reads the head-slot item shape', () => {
    const pal = resolvePalette('iron', 'iron');
    const L = (sprite: string, bone: PartLayer['bone'] = 'head'): PartLayer => ({ bone, sprite, z: 1 });
    expect(headGearOf([], pal)).toBeNull();
    expect(headGearOf([L('proc:head.iron-helm')], pal)).toBe('helm');
    expect(headGearOf([L('proc:head.gale-hood')], pal)).toBe('hood');
    expect(headGearOf([L('proc:head.flow-band')], pal)).toBe('circlet');
    expect(headGearOf([L('proc:body.iron-plate', 'chest')], pal)).toBeNull();
  });
});

describe.skipIf(!hasChromium)('head rendering (real canvas in headless Chromium)', () => {
  afterAll(async () => { await browser?.close(); browser = null; });

  it('male and female heads differ in shape, not only colour (same settings)', async () => {
    const specs: Spec[] = [];
    const combos = [{}, { faceShape: 1 }, { faceShape: 2, hairStyle: 3 }, { faceShape: 3, hairStyle: 5 }];
    for (const c of combos) for (const frame of FRAMES) specs.push({ app: { ...c, frame } });
    const shots = await heads(specs);
    for (let i = 0; i < combos.length; i++) {
      const m = shots[i * 2], f = shots[i * 2 + 1];
      expect(m.err ?? f.err).toBeUndefined();
      expect(maskXor(m, f), `combo ${i}`).toBeGreaterThan(0.04);
    }
    // also with identical hair so only the face construction differs
    const same = await heads([{ app: { frame: 'male', hairStyle: 0 } }, { app: { frame: 'female', hairStyle: 0 } }]);
    expect(maskXor(same[0], same[1])).toBeGreaterThan(0.02);
  });

  it('every option of every feature renders on both frames, and index k > 0 changes pixels against index 0', async () => {
    for (const frame of FRAMES) {
      const specs: Spec[] = [];
      const idx: { f: Feature; k: number }[] = [];
      for (const f of featuresOf(frame)) for (let k = 0; k < countOf(f, frame); k++) { specs.push({ app: { frame, [f]: k } }); idx.push({ f, k }); }
      for (const detail of [1, 2] as const) {
        const shots = await heads(specs.map((s) => ({ ...s, detail })));
        const base = new Map<Feature, Shot>();
        shots.forEach((s, i) => { if (idx[i].k === 0) base.set(idx[i].f, s); });
        shots.forEach((s, i) => {
          expect(s.err, `${frame} ${idx[i].f}=${idx[i].k} d${detail}`).toBeUndefined();
          if (idx[i].k > 0) expect(s.px === base.get(idx[i].f)!.px, `${frame} ${idx[i].f}=${idx[i].k} d${detail} unchanged`).toBe(false);
        });
      }
    }
  });

  it('facial hair never paints on the female frame, and does on the male frame', async () => {
    const shots = await heads([0, 1, 2, 3].flatMap((k) => FRAMES.map((frame): Spec => ({ app: { frame, facialHair: k } }))));
    for (let k = 1; k < 4; k++) {
      expect(shots[k * 2 + 1].px, `female facialHair=${k}`).toBe(shots[1].px);
      expect(shots[k * 2].px, `male facialHair=${k}`).not.toBe(shots[0].px);
    }
  });

  it('every expression and a blink render on both frames, differ from each other, and keep every feature working', async () => {
    for (const frame of FRAMES) {
      const specs: Spec[] = [...EXPRS.map((expr): Spec => ({ app: { frame }, expr })), { app: { frame }, expr: 'neutral', blink: true }];
      const shots = await heads(specs);
      shots.forEach((s, i) => expect(s.err, `${frame} ${i}`).toBeUndefined());
      expect(new Set(shots.map((s) => s.px)).size).toBe(specs.length);
      // a spread of feature combinations across every expression and blink, both densities
      const combo: Partial<HeroAppearance>[] = [
        { faceShape: 3, eyeShape: 2, browStyle: 2, noseStyle: 2, mouthStyle: 2, facialHair: 3, mark: 3, hairStyle: 5 },
        { faceShape: 1, eyeShape: 1, browStyle: 1, noseStyle: 1, mouthStyle: 1, facialHair: 2, mark: 2, hairStyle: 3 },
      ];
      const big: Spec[] = [];
      for (const c of combo) for (const detail of [1, 2] as const) for (const expr of EXPRS) for (const blink of [false, true]) big.push({ app: { frame, ...c }, expr, blink, detail });
      (await heads(big)).forEach((s, i) => expect(s.err, `${frame} combo ${i}`).toBeUndefined());
    }
  });

  it('the far-side flip (facing left) draws every frame and feature without error', async () => {
    const shots = await heads(FRAMES.flatMap((frame) => [0, 1, 2].map((k): Spec => ({ app: { frame, faceShape: k, eyeShape: k, hairStyle: k + 2, mark: k + 2, facialHair: k }, facing: -1 }))));
    for (const s of shots) { expect(s.err).toBeUndefined(); expect(Buffer.from(s.alpha, 'base64').some((v) => v)).toBe(true); }
  });

  it('indices wrap modulo the counts', async () => {
    for (const frame of FRAMES) {
      const specs: Spec[] = [];
      const idx: { f: Feature; k: number; n: number }[] = [];
      for (const f of featuresOf(frame)) {
        const n = countOf(f, frame);
        for (const k of [0, n - 1]) for (const wrap of [0, 1, 3]) { specs.push({ app: { frame, [f]: k + wrap * n } }); idx.push({ f, k, n }); }
      }
      const shots = await heads(specs);
      for (let i = 0; i < shots.length; i += 3) {
        expect(shots[i + 1].px, `${frame} ${idx[i].f}=${idx[i].k} +1 wrap`).toBe(shots[i].px);
        expect(shots[i + 2].px, `${frame} ${idx[i].f}=${idx[i].k} +3 wraps`).toBe(shots[i].px);
      }
    }
  });

  it('hair that rises above the head (knot, bun, ponytail) hides under a helm and does not poke through it', async () => {
    const helm: PartLayer[] = [{ bone: 'head', sprite: 'proc:head.iron-helm', z: 1 }];
    const hood: PartLayer[] = [{ bone: 'head', sprite: 'proc:head.gale-hood', z: 1 }];
    const cases: [BodyFrame, number][] = [['male', 3], ['female', 4], ['female', 0], ['male', 5]];
    for (const [frame, style] of cases) {
      for (const layers of [helm, hood]) {
        const [plain, styled, noHair] = await heads([
          { app: { frame, hairStyle: style }, layers },
          { app: { frame, hairStyle: style, hairColor: 6 }, layers },
          { app: { frame, hairStyle: (style + 1) % 6 }, layers },
        ]);
        void noHair;
        // the top of the silhouette is the item's, whatever the hairstyle; hair colour changes nothing under a hood
        expect(topRow(plain), `${frame} ${style}`).toBe(topRow(noHair));
        if (layers === hood) expect(styled.alpha).toBe(plain.alpha);
      }
    }
    // without the item the knot rises above the cap
    const [bare, cap] = await heads([{ app: { frame: 'male', hairStyle: 3 } }, { app: { frame: 'male', hairStyle: 0 } }]);
    expect(topRow(bare)).not.toBe(topRow(cap));
  });

  it('the headband stays on every hairstyle of both frames', async () => {
    const shots = await heads(FRAMES.flatMap((frame) => Array.from({ length: 6 }, (_, k): Spec => ({ app: { frame, hairStyle: k, hairColor: 5 } }))));
    for (const [n, s] of shots.entries()) {
      const px = Buffer.from(s.px, 'base64');
      // band pixels above the skull centre only (rows 0..25 of the head window), so collar and outfit colours
      // below the head never count; long hair covers more of the band on some styles, so a few pixels suffice
      let band = 0;
      for (let y = 0; y < 26; y++) {
        for (let x = 0; x < s.w; x++) {
          const i = (y * s.w + x) * 4;
          if (px[i + 3] === 255 && [[0xf1, 0xe8, 0xd2], [0xc9, 0xbf, 0x9f]].some(([r, g, b]) => Math.abs(px[i] - r) < 20 && Math.abs(px[i + 1] - g) < 20 && Math.abs(px[i + 2] - b) < 20)) band++;
        }
      }
      expect(band, `${FRAMES[Math.floor(n / 6)]} style ${n % 6}`).toBeGreaterThanOrEqual(5);
    }
  });
});
