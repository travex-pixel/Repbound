// The sanctuary in four tiers: Camp, Hut, Training Hall, Champion's Keep.
// Painted at internal resolution relative to width/height; a floor line and anchor spots are computed from the size.
// Each tier is a stack of parallax layers (far / mid / near / front statics + sway / window / fx dynamics).
import { flicker, lightRGB, lightStrength, PoolPainter, type Light, type LightSpec } from './light';
import { bayer, bevel, clamp, dot, ell, hash2, line, makeLayer, mix, poly, R, rng, shade, vgrad, type Ctx, type Layer, type RGB } from './px';
import {
  animateWindow, armourStand, banner, barrel, bucket, cot, drawLantern, drawTrophy, drawWindow, dummy, embers, firewood, flagFloor, flames,
  hearthStone, lanternGlow, plankFloor, plant, ringMat, rug, sack, stool, stoneWall, timberWall, trophyShelf, weaponRack, WOOD, WOODD, WOODL,
  type SkyKind, type TrophyGlow, type WindowInfo,
} from './props';
import { assemble, type DynamicDef, type EnvScene, type Rect, type Spot, type StaticDef } from './scene';
import { boots, clothesLine, contact, deskCrate, ditherEll, letter, mapSheet, noiseWash, sootGrad, tallies, tin, wornPatch } from './story';

export type SanctuaryTier = 0 | 1 | 2 | 3;
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export interface HearthOpts {
  /** family id ('iron' | 'gale' | 'flow' | 'ember') or a #rrggbb colour for the lead banner */
  palette?: string;
  /** trophy ids drawn on the shelf: 'anvilheart-core' | 'anvilbreaker' | 'keepbanner' | anything else = generic cup */
  trophies?: string[];
  /** window view and lighting; default 'dusk' */
  timeOfDay?: TimeOfDay;
  /** The title screen: the logo covers the top quarter of the screen, so the moon sits below it. */
  title?: boolean;
}
export type HearthSpotId = 'hearth' | 'bed' | 'dummy' | 'rack' | 'window' | 'centre' | 'trophy';
/** The art of the things a player can tap, in internal px (the room's own drawing, not where the hero stands). */
export type HearthObjectId = 'fire' | 'dummy' | 'rack' | 'trophy';
export interface Hearth extends EnvScene {
  /** Bounding boxes of the drawn fire, practice dummy, weapon rack and trophy shelf; the Keep has no dummy. */
  readonly objects: Partial<Record<HearthObjectId, Rect>>;
  /** Where the hero sits beside the fire, clear of the flames (feet x on floorY). */
  readonly sitX: number;
  readonly tier: SanctuaryTier;
  readonly timeOfDay: TimeOfDay;
  /** hero standing points are on floorY; bed/window/trophy are the objects' own positions */
  readonly spots: Record<HearthSpotId, Spot>;
}

export const FAMILY_BANNERS: Record<string, { main: string; trim: string; emblem: 'hammer' | 'wing' | 'lotus' | 'flame' }> = {
  iron: { main: '#8a5a2c', trim: '#e0a24a', emblem: 'hammer' },
  gale: { main: '#2f8f8a', trim: '#d6e2e6', emblem: 'wing' },
  flow: { main: '#6e54a0', trim: '#efe6cf', emblem: 'lotus' },
  ember: { main: '#9a2f34', trim: '#e8b75a', emblem: 'flame' },
};
function leadBanner(palette?: string): { main: string; trim: string; emblem: 'hammer' | 'wing' | 'lotus' | 'flame' } {
  if (palette && FAMILY_BANNERS[palette]) return FAMILY_BANNERS[palette];
  if (palette && /^#[0-9a-fA-F]{6}$/.test(palette)) return { main: palette, trim: '#e8b75a', emblem: 'flame' };
  return FAMILY_BANNERS.ember;
}

const TOD: Record<TimeOfDay, { amb: RGB; win: RGB; wi: number; camp: RGB }> = {
  dawn: { amb: [0.7, 0.58, 0.62], win: [1, 0.72, 0.5], wi: 0.75, camp: [0.62, 0.58, 0.72] },
  day: { amb: [0.8, 0.74, 0.68], win: [1, 0.95, 0.8], wi: 1.0, camp: [0.86, 0.86, 0.82] },
  dusk: { amb: [0.64, 0.5, 0.58], win: [0.85, 0.5, 0.75], wi: 0.62, camp: [0.5, 0.46, 0.66] },
  night: { amb: [0.5, 0.5, 0.74], win: [0.5, 0.62, 1], wi: 0.55, camp: [0.4, 0.46, 0.68] },
};

const KEEP_WASH: Record<TimeOfDay, { to: string; k: number }> = { dawn: { to: '#ffb8a0', k: 0.22 }, day: { to: '#ffe8c8', k: 0.38 }, dusk: { to: '#ff7a3a', k: 0.04 }, night: { to: '#0a0a30', k: 0.3 } };
interface Build {
  floorY: number;
  spots: Record<HearthSpotId, Spot>;
  spec: LightSpec;
  statics: StaticDef[];
  dynamics: DynamicDef[];
  objects: Partial<Record<HearthObjectId, Rect>>;
  sitX: number;
}
const WARM: RGB = [1, 0.55, 0.22];

export function createHearth(w: number, h: number, tier: SanctuaryTier, opts: HearthOpts = {}): Hearth {
  const sY = Math.round(h * 0.46);
  const floorY = Math.round(h * 0.7);
  const t = Math.max(0, Math.min(3, Math.round(tier))) as SanctuaryTier;
  const tod = opts.timeOfDay ?? 'dusk';
  const b = [buildCamp, buildHut, buildHall, buildKeep][t](w, h, sY, floorY, opts, tod);
  const env = assemble(w, h, b.spec, b.statics, b.dynamics);
  return {
    w, h, tier: t, timeOfDay: tod, floorY: b.floorY, spots: b.spots,
    layers: env.layers, drawStatic: env.drawStatic, drawBack: env.drawBack, drawFront: env.drawFront,
    lightAt: (x, y) => lightStrength(b.spec, x, y),
    lightColor: (x, y) => lightRGB(b.spec, w, h, x, y, [0, 0, 0]),
    objects: b.objects, sitX: b.sitX,
  };
}

const spec = (ambient: RGB, lights: Light[], vignette = 0.4): LightSpec => ({ ambient, lights, vignette, steps: 6 });

function motes(c: Ctx, t: number, w: number, h: number, n: number, seed: number, lit: (x: number, y: number) => number, cols: [string, string], y0 = 20): void {
  for (let i = 0; i < n; i++) {
    const x = (hash2(i, 1, seed) * w + t * (1.2 + hash2(i, 2, seed) * 2.2) + Math.sin(t * 0.7 + i) * 5 + w * 4) % w;
    const y = y0 + hash2(i, 3, seed) * (h * 0.6) + Math.sin(t * 0.6 + i * 2) * 5;
    const l = lit(x, y);
    if (l < 0.1 || Math.sin(t * 1.3 + i * 2.3) < -0.2) continue;
    dot(c, x, y, l > 0.4 ? cols[0] : cols[1]);
  }
}
/** Light shaft from a window onto the floor: dithered, baked once per call site, breathing via alpha. */
function makeShaft(w: number, h: number, wx: number, wy0: number, ww: number, floorBottom: number, col: RGB): (c: Ctx, a: number, t: number) => void {
  let layer: Layer | null | undefined;
  return (c, a, t) => {
    if (layer === undefined) {
      layer = makeLayer(w, h);
      if (layer) {
        const g = layer.ctx, dx = 46;
        g.fillStyle = `rgb(${Math.round(col[0] * 255)},${Math.round(col[1] * 255)},${Math.round(col[2] * 255)})`;
        for (let y = wy0; y < floorBottom; y++) {
          const u = (y - wy0) / (floorBottom - wy0), a0 = Math.round(wx + dx * u), a1 = wx + ww + dx * u;
          // thins toward the floor and toward both edges, so it reads as light through a window, not a column
          for (let x = a0; x < a1; x++) {
            const side = Math.min(x - a0, a1 - x) / Math.max(1, (a1 - a0) / 2);
            if (bayer(x, y) < (0.7 - u * 0.5) * Math.min(1, 0.25 + side * 2.2)) g.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    if (!layer) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = clamp(0.07 * a * (0.85 + 0.15 * Math.sin(t * 0.5)) * 3, 0, 1);
    c.drawImage(layer.canvas, 0, 0);
    c.restore();
  };
}

// ---------------------------------------------------------------------------------------------------
// Tier 0: Camp
// ---------------------------------------------------------------------------------------------------
function ridge(c: Ctx, w: number, baseY: number, amp: number, seed: number, col: string, hi: string): void {
  const pts: number[] = [0, baseY];
  const rr = rng(seed);
  let y = baseY - amp * 0.5;
  for (let x = 0; x <= w + 8; x += 7) {
    y += (rr() - 0.5) * amp * 0.9;
    y = Math.max(baseY - amp, Math.min(baseY - amp * 0.15, y));
    pts.push(x, y);
  }
  pts.push(w, baseY);
  poly(c, pts, col);
  for (let i = 2; i < pts.length - 2; i += 2) if (pts[i + 1] < baseY - amp * 0.72) R(c, pts[i] - 1, pts[i + 1], 3, 1, hi);
}
function pine(c: Ctx, x: number, base: number, ht: number, seed: number, col: string, hi: string): void {
  R(c, x - 1, base - 6, 3, 6, shade(col, 0.5));
  const tiers = Math.max(3, Math.round(ht / 9));
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers, ty = base - 5 - u * (ht - 8), hw = ht * 0.26 * (1 - u * 0.8) + 2 + hash2(i, 1, seed) * 1.5;
    poly(c, [x - hw, ty, x - hw * 0.3, ty - 2, x, ty - ht / tiers - 4, x + hw * 0.4, ty - 3, x + hw, ty], col);
    R(c, x - hw + 1, ty - 1, hw, 1, hi);
  }
}
const CAMP_SKY: Record<TimeOfDay, { sky: string[]; m1: string; m1h: string; m2: string; m2h: string; haze: string; tree: string; treeHi: string; far: string; ground: string[]; stars: number }> = {
  night: { sky: ['#060a1a', '#0c1634', '#162850', '#27405f', '#41627a'], m1: '#3a5078', m1h: '#c8d4ee', m2: '#243a5e', m2h: '#7a90bc', haze: '#2a4a68', tree: '#0b1626', treeHi: '#1a2e42', far: '#16263c', ground: ['#13221a', '#18291e', '#1c2c1e', '#17241a'], stars: 80 },
  dusk: { sky: ['#2b1f55', '#4a2a68', '#8a3a6a', '#d8605a', '#f59a56'], m1: '#6a4a82', m1h: '#f0b8a0', m2: '#3e2c5e', m2h: '#a07898', haze: '#c8707a', tree: '#150f26', treeHi: '#3a2a4a', far: '#2e2048', ground: ['#1a2218', '#202a1a', '#242c1c', '#1c2418'], stars: 20 },
  dawn: { sky: ['#4a5a8e', '#8a86b4', '#d09aa0', '#f4b090', '#ffd8a0'], m1: '#8a7aa6', m1h: '#ffe8d0', m2: '#5c5282', m2h: '#c8a8b8', haze: '#f0b8a0', tree: '#1c2038', treeHi: '#4a4a66', far: '#4a4470', ground: ['#243a2a', '#2a4430', '#2e4a32', '#27402c'], stars: 6 },
  day: { sky: ['#4a86d0', '#6aa4de', '#8cc0ea', '#b4d8f0', '#d8ecf2'], m1: '#7a9cc0', m1h: '#ffffff', m2: '#4e7a64', m2h: '#a0c8a8', haze: '#c8e0ee', tree: '#17382a', treeHi: '#3a6a44', far: '#4a7a62', ground: ['#3a6a3a', '#40743e', '#467a42', '#3c6c3a'], stars: 0 },
};
function buildCamp(w: number, h: number, sY: number, floorY: number, opts: HearthOpts, tod: TimeOfDay): Build {
  const seed = 11;
  const P = CAMP_SKY[tod];
  const fx = Math.round(w * 0.66), fy = floorY - 6;
  const g = sY + 38;
  const xf = Math.round(w * 0.36), xb = xf - 60;
  const post = { x: Math.round(w * 0.89), base: sY + 54 };
  const stump = { x: Math.round(w * 0.4), y: floorY + 4 };
  const glows: TrophyGlow[] = [];
  const bedX = xb + 32;
  const sun = { x: Math.round(w * (tod === 'dawn' ? 0.3 : tod === 'day' ? 0.72 : 0.78)), y: Math.round(h * (tod === 'dawn' ? 0.2 : tod === 'day' ? 0.09 : tod === 'dusk' ? 0.2 : opts.title ? 0.31 : 0.1)) };
  const spots: Record<HearthSpotId, Spot> = {
    hearth: { x: fx - 36, y: floorY }, bed: { x: bedX, y: g - 4 }, dummy: { x: post.x - 26, y: floorY },
    rack: { x: xf + 10, y: floorY }, window: { x: sun.x, y: sun.y },
    centre: { x: Math.round(w * 0.5), y: floorY }, trophy: { x: xf + 35, y: g - 36 },
  };
  const sp = spec(TOD[tod].camp, [
    { x: fx, y: fy - 14, r: 120, color: WARM, i: 1.0 },
    { x: fx - 10, y: floorY + 4, r: 110, color: WARM, i: 0.85, sy: 0.4 },
    { x: sun.x, y: sun.y, r: 140, color: tod === 'night' ? [0.45, 0.58, 1] : tod === 'day' ? [1, 0.95, 0.8] : [1, 0.7, 0.55], i: tod === 'day' ? 0.5 : 0.55 },
  ], 0.4);
  const far = (c: Ctx): void => {
    vgrad(c, 0, 0, w, sY + 12, P.sky);
    for (let i = 0; i < P.stars; i++) {
      const sx = Math.floor(hash2(i, 1, seed) * w), sy = Math.floor(hash2(i, 2, seed) * sY * 0.8);
      dot(c, sx, sy, hash2(i, 3, seed) < 0.12 ? '#ffffff' : hash2(i, 3, seed) < 0.5 ? '#aab8e0' : '#6a7aa8');
    }
    if (tod === 'night') {
      ell(c, sun.x, sun.y, 15, 15, '#162850'); ell(c, sun.x, sun.y, 12, 12, '#27405f'); ell(c, sun.x, sun.y, 8, 8, '#eae4cc'); ell(c, sun.x + 2, sun.y + 2, 5, 5, '#d8d0b2');
      dot(c, sun.x - 3, sun.y - 2, '#b8b096'); dot(c, sun.x + 1, sun.y + 3, '#b8b096'); dot(c, sun.x - 1, sun.y - 4, '#c8c0a4');
    } else {
      ell(c, sun.x, sun.y, 14, 14, mix(P.sky[3], '#ffffff', 0.25)); ell(c, sun.x, sun.y, 9, 9, tod === 'day' ? '#fff8d8' : '#ffe0a0'); ell(c, sun.x, sun.y, 6, 6, tod === 'day' ? '#ffffff' : '#fff0c0');
    }
    for (let i = 0; i < 4; i++) { const cx0 = (hash2(i, 1, 90) * w * 1.2) % w, cy0 = 26 + i * 34 + hash2(i, 2, 90) * 14; R(c, cx0, cy0, 28 + i * 6, 2, mix(P.sky[2], P.haze, 0.5)); R(c, cx0 + 6, cy0 + 2, 20, 1, mix(P.sky[2], P.haze, 0.3)); }
    ridge(c, w, sY + 6, 70, 3, P.m1, P.m1h);
    R(c, 0, sY - 20, w, 30, P.haze);
    ridge(c, w, sY + 10, 44, 8, P.m2, P.m2h);
    vgrad(c, 0, sY - 22, w, 26, [mix(P.haze, P.sky[4], 0.2), P.far]);
    for (let x = -4; x < w + 8; x += 7 + Math.floor(hash2(x, 3, seed) * 4)) pine(c, x, sY + 8, 16 + hash2(x, 1, seed) * 16, x, P.far, mix(P.far, P.haze, 0.4));
    for (let x = 2; x < w + 8; x += 9 + Math.floor(hash2(x, 4, seed) * 5)) pine(c, x, sY + 12, 22 + hash2(x, 1, seed) * 20, x, P.tree, P.treeHi);
    pine(c, 14, sY + 16, 100, 5, shade(P.tree, 0.8), P.treeHi); pine(c, 42, sY + 18, 74, 6, P.tree, P.treeHi); pine(c, w - 18, sY + 16, 92, 7, shade(P.tree, 0.8), P.treeHi);
    vgrad(c, 0, sY + 10, w, h - sY - 10, P.ground);
    ditherEll(c, w / 2, sY + 12, w * 0.7, 12, mix(P.haze, P.ground[0], 0.5), 0.6);
    const gc = [shade(P.ground[1], 1.25), shade(P.ground[1], 1.6), shade(P.ground[2], 1.9)];
    for (let i = 0; i < 560; i++) {
      const gx = Math.floor(hash2(i, 4, seed) * w), gy = sY + 10 + Math.floor(hash2(i, 5, seed) * (h - sY - 10)), v = hash2(i, 6, seed);
      R(c, gx, gy, 1, 1 + (v > 0.7 ? 1 : 0), v < 0.5 ? gc[0] : v < 0.85 ? gc[1] : gc[2]);
    }
    for (let i = 0; i < 26; i++) { const gx = hash2(i, 1, 66) * w, gy = sY + 20 + hash2(i, 2, 66) * (h - sY - 20); R(c, gx, gy, 1, 3, gc[1]); R(c, gx - 1, gy + 1, 3, 1, gc[2]); dot(c, gx, gy, i % 3 ? '#e8d8a0' : '#d8a0c0'); }
    ell(c, fx - 20, floorY + 4, 92, 34, shade('#3a2e22', 0.6)); ell(c, fx - 20, floorY + 3, 88, 31, '#3a2e22');
    ditherEll(c, fx - 20, floorY + 3, 80, 26, '#4a3a2a', 0.7);
    for (let i = 0; i < 180; i++) { const a = hash2(i, 7, seed) * 6.28, r = Math.sqrt(hash2(i, 8, seed)); dot(c, fx - 20 + Math.cos(a) * r * 86, floorY + 3 + Math.sin(a) * r * 29, hash2(i, 9, seed) < 0.5 ? '#2c2318' : '#5a4a36'); }
    for (let i = 0; i < 18; i++) { const px = fx - 100 + hash2(i, 1, 77) * 190, py = floorY - 20 + hash2(i, 2, 77) * 70; if (hash2(i, 3, 77) > 0.3) { ell(c, px, py + 1, 3, 1.4, 'rgba(8,4,10,0.35)'); ell(c, px, py, 2.4, 1.4, '#6a6a70'); dot(c, px - 1, py - 1, '#9a9aa4'); } }
    // worn path of boots from the lean-to to the fire
    for (let i = 0; i < 14; i++) dot(c, xb + 20 + i * ((fx - xb - 30) / 14) + hash2(i, 1, 3) * 3, floorY - 8 + Math.sin(i * 0.5) * 3 + hash2(i, 2, 3) * 3, '#4a3a28');
  };
  const mid = (c: Ctx): void => {
    // lean-to over a dark hollow, tarp patches stitched in different cloth
    poly(c, [xb + 2, g - 3, xf + 2, g - 50, xf + 2, g + 2, xb + 2, g + 2], '#080e0c');
    contact(c, (xb + xf) / 2, g + 3, 34, 3);
    R(c, xb - 1, g - 12, 3, 14, WOODD); R(c, xf, g - 58, 3, 62, WOOD); R(c, xf, g - 58, 1, 62, WOODL);
    bevel(c, [xb - 2, g - 12, xf + 4, g - 60, xf + 9, g - 52, xb + 3, g - 4], '#7a6a4a', '#a89868', '#4a3e28', '#0a0806');
    for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5, px = xb + 3 + u * (xf - xb), py = g - 8 - u * 46; R(c, px, py, 3, 2, i % 2 ? '#5a4a34' : '#8a7a58'); dot(c, px + 4, py + 2, '#2a2218'); }
    poly(c, [xb + 20, g - 22, xb + 32, g - 30, xb + 34, g - 26, xb + 23, g - 18], '#6a5a8a'); line(c, xb + 20, g - 18, xb + 33, g - 26, '#d8c090');
    line(c, xb + 2, g - 4, xf + 6, g - 53, '#3a3020');
    R(c, xf - 3, g - 30, 8, 2, '#c8b078'); R(c, xf - 3, g - 12, 8, 2, '#c8b078');
    letter(c, xf + 5, g - 50);
    ell(c, bedX, g + 1, 22, 5, '#0a1210');
    R(c, bedX - 20, g - 6, 40, 6, '#5a4a38'); R(c, bedX - 20, g - 6, 40, 1, '#8a7658');
    poly(c, [bedX - 6, g - 7, bedX + 20, g - 7, bedX + 20, g - 1, bedX - 6, g - 1], '#8e2433'); R(c, bedX - 6, g - 7, 26, 1, '#b64656'); R(c, bedX + 4, g - 7, 2, 6, '#e8b75a');
    wornPatch(c, bedX + 10, g - 5, 5, 3, '#4a6a4a');
    ell(c, bedX - 15, g - 7, 6, 3, '#e0d4b8'); ell(c, bedX - 20, g - 3, 3, 3.5, '#6a5a44'); ell(c, bedX - 20, g - 3, 1.6, 1.8, '#3a2e22');
    line(c, xf + 7, g + 2, xf + 14, g - 44, '#6a4528'); poly(c, [xf + 12, g - 44, xf + 15, g - 53, xf + 17, g - 43], '#c3cbd8');
    R(c, xf + 11, g - 28, 2, 20, '#c3cbd8'); R(c, xf + 8, g - 10, 8, 2, '#dd9f48'); R(c, xf + 11, g - 8, 2, 7, '#5a2e1c');
    R(c, xf + 20, g - 36, 2, 40, WOODD); R(c, xf + 48, g - 36, 2, 40, WOODD); R(c, xf + 20, g - 36, 1, 40, WOODL);
    trophyShelf(c, xf + 16, g - 36, 38, opts.trophies ?? [], glows, seed);
    // practice post: carved tallies, rope, a patched target
    contact(c, post.x, post.base + 1, 12);
    R(c, post.x - 9, post.base - 2, 18, 4, '#2a1a10');
    R(c, post.x - 3, post.base - 54, 6, 54, '#7a5230'); R(c, post.x - 3, post.base - 54, 2, 54, '#9a6a3c'); R(c, post.x + 1, post.base - 54, 2, 54, '#5a3a22');
    R(c, post.x - 11, post.base - 40, 22, 4, '#7a5230'); R(c, post.x - 11, post.base - 40, 22, 1, '#9a6a3c');
    ell(c, post.x, post.base - 28, 7, 11, '#8a6a30'); ell(c, post.x, post.base - 28, 5.5, 9, '#c8a050');
    for (let i = 0; i < 6; i++) R(c, post.x - 6, post.base - 36 + i * 3.4, 12, 1, '#6a5020');
    ell(c, post.x, post.base - 28, 2.4, 3, '#a53a3c'); dot(c, post.x, post.base - 28, '#f1e6d2'); wornPatch(c, post.x + 2, post.base - 22, 4, 3, '#5a7a4a');
    tallies(c, post.x - 2, post.base - 14, 2, '#c8b890', 4);
    for (let i = 0; i < 4; i++) dot(c, post.x - 9 + i * 6, post.base - 28 + (i % 2) * 5, '#d6b25a');
    // stump seat with a hand-axe
    contact(c, stump.x, stump.y + 5, 11);
    R(c, stump.x - 10, stump.y - 4, 20, 9, '#4a3220'); R(c, stump.x - 10, stump.y - 4, 20, 1, '#6a4a30');
    for (let i = 0; i < 4; i++) R(c, stump.x - 9 + i * 5 + hash2(i, 1, 9), stump.y - 3, 1, 8, '#3a2616');
    ell(c, stump.x, stump.y - 4, 10, 4, '#9a7a4a'); ell(c, stump.x, stump.y - 4, 7, 2.6, '#b8945a'); ell(c, stump.x, stump.y - 4, 4, 1.5, '#9a7a4a'); ell(c, stump.x, stump.y - 4, 1.5, 0.8, '#7a5a30');
    boots(c, stump.x - 28, floorY + 12); tin(c, stump.x + 14, floorY + 4);
    // tripod and pot
    const tx = fx - 22;
    line(c, tx - 8, fy + 3, tx, fy - 28, '#3a2616'); line(c, tx + 10, fy + 3, tx, fy - 28, '#4a2e1a'); line(c, tx, fy - 28, tx + 1, fy - 12, '#2c2a2e');
    R(c, tx - 4, fy - 14, 10, 7, '#16110e'); R(c, tx - 3, fy - 13, 8, 5, '#3a3a44'); R(c, tx - 3, fy - 13, 8, 1, '#6a6a78'); R(c, tx - 5, fy - 14, 12, 1, '#16110e');
    // fire ring
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.28, sx = fx + Math.cos(a) * 17, sy = fy + 2 + Math.sin(a) * 6.4, r = 3 + hash2(i, 1, seed) * 1.6;
      ell(c, sx, sy + 1, r + 0.5, r * 0.7 + 0.8, '#16110e'); ell(c, sx, sy, r, r * 0.72, shade('#6a6a72', 0.7 + hash2(i, 2, seed) * 0.6)); ell(c, sx - 1, sy - 1, r * 0.5, r * 0.3, '#9a9aa4');
    }
    ell(c, fx, fy + 1, 13, 4.4, '#0c0806');
    line(c, fx - 12, fy + 2, fx + 8, fy - 3, '#3a2214'); line(c, fx - 12, fy + 1, fx + 8, fy - 4, '#6a4426'); line(c, fx + 12, fy + 2, fx - 9, fy - 3, '#3a2214'); line(c, fx + 12, fy + 1, fx - 9, fy - 4, '#5a3620');
    ell(c, fx, fy - 2, 6, 2, '#ff9a3a');
    for (let i = 0; i < 3; i++) { ell(c, fx + 42 + (i % 2) * 5, floorY + 14 - i * 5, 10, 3, '#4a3220'); ell(c, fx + 33 + (i % 2) * 5, floorY + 14 - i * 5, 2.5, 3, '#9a7a4a'); }
  };
  const near = (c: Ctx): void => {
    for (const [fxx, dir] of [[18, 1], [w - 22, -1]] as const) for (let i = 0; i < 6; i++) {
      const a = (-0.25 - i * 0.3) * dir; line(c, fxx, h - 14, fxx + Math.cos(a) * 24 * dir, h - 14 + Math.sin(a) * 26, shade(P.ground[1], 0.7));
    }
    for (let i = 0; i < 5; i++) { const px = 30 + hash2(i, 1, 55) * (w - 60), py = floorY + 60 + hash2(i, 2, 55) * (h - floorY - 80); ell(c, px, py + 1, 5, 2, 'rgba(8,4,10,0.4)'); ell(c, px, py, 4, 2.6, '#5a5a62'); ell(c, px - 1, py - 1, 2, 1, '#8a8a94'); }
  };
  // Foreground trunks frame the camp. At night they are silhouettes; by day they must read as bark,
  // not as black strips down the screen edges (review cycle 1).
  const FT = tod === 'day'
    ? { a: '#2e2016', b: '#3b2a1d', groove: '#1c130d', rim: '#5a4030', leaf: '#16271b', leafHi: '#223a28' }
    : tod === 'night'
      ? { a: '#070504', b: '#0e0a08', groove: '#1d140f', rim: '#2a1e16', leaf: '#060d0a', leafHi: '#0a1810' }
      : { a: '#1a120d', b: '#241912', groove: '#120c08', rim: '#3e2c20', leaf: '#0e1a12', leafHi: '#18291c' };
  const front = (c: Ctx): void => {
    const trunk = (x: number, wd: number, top: number, dir: number): void => {
      for (let yy = top; yy < h; yy++) { const wob = Math.sin(yy * 0.07 + x) * 1.2; R(c, x + wob * dir, yy, wd, 1, hash2(yy, x, 3) < 0.15 ? FT.b : FT.a); }
      for (let i = 0; i < wd; i += 3) for (let yy = top + (i % 5) * 7; yy < h; yy += 23) R(c, x + i, yy, 1, 7 + (i % 3) * 3, FT.groove);
      R(c, x + (dir > 0 ? wd - 1 : 0), top, 1, h - top, FT.rim);
    };
    trunk(-4, 11, -2, 1); trunk(w - 7, 9, 90, -1);
    for (let i = 0; i < 7; i++) { const bx = 6 + i * 4, by = 4 + i * 6; poly(c, [bx, by, bx + 30 - i * 2, by + 6 + i, bx + 6, by + 10], FT.leaf); for (let k = 0; k < 10; k++) R(c, bx + 4 + k * 3, by + 3 + k * 0.4, 1, 4, FT.leafHi); }
  };
  const dynamics: DynamicDef[] = [
    { id: 'sway', depth: 0.4, draw: (c, t) => { clothesLine(c, xf + 4, g - 52, Math.round(w * 0.12) + 6, sY - 40, t); } },
    {
      id: 'fx', depth: 1, draw: (c, tt) => {
        const pp = ppOf(c);
        const f = flicker(tt);
        pp.draw(c, fx, fy - 12, 62, WARM, 0.6 * f);
        pp.draw(c, fx - 6, floorY + 4, 108, WARM, 0.5 * f, 0.38);
        flames(c, fx, fy - 1, 22, 36, tt, 1);
        embers(c, tt, fx, fy - 22, 18, 20, 74, 5);
        for (let i = 0; i < 7; i++) { const ph = (tt * 0.3 + i * 0.14) % 1; ell(c, fx - 22 + Math.sin(tt + i) * 3 + ph * 5, fy - 18 - ph * 30, 1 + ph * 2, 1 + ph, `rgba(200,200,210,${(0.28 * (1 - ph)).toFixed(2)})`); }
        if (tod === 'night' || tod === 'dusk') motes(c, tt, w, h, 16, 4, (_x, y) => (y > sY - 10 ? 0.45 : 0), ['#c8f070', '#6a9a40'], sY - 10);
        else motes(c, tt, w, h, 14, 4, (_x, y) => (y > sY - 30 ? 0.45 : 0), ['#fff4c0', '#d8e8a0'], sY - 30);
        for (const gl of glows) pp.draw(c, gl.x, gl.y, gl.r, gl.rgb, 0.6 + 0.2 * Math.sin(tt * 2));
      },
    },
  ];
  return {
    floorY, spots, spec: sp, dynamics,
    objects: {
      fire: { x: fx - 18, y: fy - 34, w: 36, h: 38 },
      dummy: { x: post.x - 12, y: post.base - 54, w: 24, h: 56 },
      rack: { x: xf + 4, y: g - 54, w: 16, h: 58 },
      trophy: { x: xf + 16, y: g - 36, w: 38, h: 40 },
    },
    sitX: fx - 36,
    statics: [{ id: 'far', depth: 0, paint: far }, { id: 'mid', depth: 0.35, paint: mid }, { id: 'near', depth: 0.6, paint: near }, { id: 'front', depth: 0.85, paint: front }],
  };
}

const pools = new WeakMap<object, PoolPainter>();
/** One PoolPainter per destination context. */
function ppOf(c: Ctx): PoolPainter {
  let p = pools.get(c);
  if (!p) { p = new PoolPainter(); pools.set(c, p); }
  return p;
}

/** Floor wear, stains and straw shared by the room tiers. */
function floorStory(c: Ctx, w: number, sY: number, floorY: number, hx: number, seed: number, dumX: number, chalk: boolean): void {
  ditherEll(c, w * 0.5, floorY, w * 0.34, 20, '#a07a52', 0.5);
  ditherEll(c, hx - 30, floorY - 6, 46, 14, '#241710', 0.8);
  ditherEll(c, dumX + 8, sY + 50, 26, 8, '#b09060', 0.55);
  for (let i = 0; i < 70; i++) { const x = dumX - 18 + hash2(i, 1, seed) * 52, y = sY + 40 + hash2(i, 2, seed) * 30; R(c, x, y, 2 + (i % 3), 1, '#d8c070'); }
  noiseWash(c, 0, sY + 4, w, floorY + 90, seed + 3, 'rgba(10,6,4,0.35)', 0.62, 20, 0.6);
  for (let i = 0; i < 8; i++) { const x = 10 + hash2(i, 5, seed) * (w - 20), y = floorY + 20 + hash2(i, 6, seed) * 100; R(c, x, y, 3 + (i % 3), 1, '#d8c070'); dot(c, x + 1, y + 1, '#a89040'); }
  if (chalk) for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.28; dot(c, w * 0.5 + Math.cos(a) * (w * 0.31), floorY + 52 + Math.sin(a) * 16, 'rgba(240,235,220,0.45)'); }
}

// ---------------------------------------------------------------------------------------------------
// Tier 1: Hut
// ---------------------------------------------------------------------------------------------------
const windowKind = (tod: TimeOfDay): SkyKind => tod;
// Doubled cord on a wall peg, with the two wooden handles hanging free.
function skippingRope(c: Ctx, x: number, y: number): void {
  R(c, x - 3, y, 7, 3, WOODD);
  R(c, x - 2, y, 5, 1, WOODL);
  for (const side of [-1, 1]) {
    line(c, x + side, y + 1, x + side * 5, y + 5, '#86a9a0');
    line(c, x + side * 5, y + 5, x + side * 5, y + 17, '#57837e');
    line(c, x + side * 5, y + 17, x + side * 2, y + 21, '#57837e');
    line(c, x + side * 2, y + 2, x + side * 2, y + 10, '#86a9a0');
    const gripY = y + (side < 0 ? 10 : 13);
    R(c, x + side * 2, y + 10, 1, gripY - y - 9, '#57837e');
    R(c, x + side * 2 - 1, gripY, 3, 7, WOODD);
    R(c, x + side * 2 - 1, gripY + 1, 2, 5, '#bd8350');
    R(c, x + side * 2 - 1, gripY, 3, 1, '#dec08b');
  }
  R(c, x - 2, y + 21, 5, 1, '#86a9a0');
}

function buildHut(w: number, h: number, sY: number, floorY: number, opts: HearthOpts, tod: TimeOfDay): Build {
  const seed = 21;
  const glows: TrophyGlow[] = [];
  const hx = w - 44, base = sY + 8;
  const win = { x: Math.round(w * 0.07), y: Math.round(h * 0.075), w: Math.round(w * 0.27), h: Math.round(h * 0.16) };
  const lx = Math.round(w * 0.56), ly = 22;
  const rackR = { x: Math.round(w * 0.09), y: win.y + win.h + 18, w: Math.round(w * 0.27), h: 46 };
  const shelfX = Math.round(w * 0.4), shelfY = sY - 62;
  const dum = { x: Math.round(w * 0.17), base: sY + 44 };
  const cotP = { x: Math.round(w * 0.05), y: floorY + 34, w: 64 };
  const plaster = { x: Math.round(w * 0.37), y: 18, w: Math.round(w * 0.19) };
  let hs = { fireX: hx, fireY: base - 8, openW: 36, openTop: 0, baseY: base };
  const wis: WindowInfo[] = [];
  const spots: Record<HearthSpotId, Spot> = {
    hearth: { x: hx - 34, y: floorY }, bed: { x: cotP.x + 34, y: cotP.y + 4 }, dummy: { x: dum.x + 30, y: floorY },
    rack: { x: rackR.x + rackR.w / 2 + 6, y: floorY }, window: { x: win.x + win.w / 2, y: win.y + win.h / 2 },
    centre: { x: Math.round(w * 0.5), y: floorY }, trophy: { x: shelfX + 18, y: shelfY },
  };
  const T = TOD[tod];
  const sp = spec(T.amb, [
    { x: hx, y: base - 22, r: 125, color: WARM, i: 1.15 },
    { x: hx - 26, y: floorY, r: 125, color: WARM, i: 0.95, sy: 0.42 },
    { x: lx, y: ly + 12, r: 50, color: [1, 0.78, 0.42], i: 0.8 },
    { x: win.x + win.w / 2, y: win.y + win.h / 2, r: 62, color: T.win, i: T.wi },
    { x: win.x + win.w + 12, y: floorY - 6, r: 70, color: T.win, i: T.wi * 0.55, sy: 0.45 },
  ], 0.4);
  const far = (c: Ctx): void => {
    stoneWall(c, 0, 0, w, sY, seed, '#3c2a34', 15, 7);
    // lime-washed plaster panel with ragged edges over the stone, behind the shelf and banner
    for (let y = plaster.y; y < sY - 4; y++) {
      const a = plaster.x + Math.round(hash2(y >> 1, 1, seed) * 4 - 2), b = plaster.x + plaster.w + Math.round(hash2(y >> 1, 2, seed) * 4 - 2);
      R(c, a, y, b - a, 1, shade('#8a7a6c', 0.9 + hash2(y, 3, seed) * 0.15));
    }
    noiseWash(c, plaster.x, plaster.y, plaster.x + plaster.w + 3, sY - 4, seed, '#5a4a44', 0.5, 9, 1.2);
    for (let i = 0; i < 3; i++) line(c, plaster.x + 6 + i * 9, plaster.y + 30 + i * 12, plaster.x + 9 + i * 9, plaster.y + 44 + i * 12, '#4a3a38');
    noiseWash(c, 0, 0, w, sY, seed + 1, 'rgba(8,4,8,0.45)', 0.58, 22, 0.9);
    sootGrad(c, hx - 40, 30, hx + 40, sY - 80, 'rgba(6,3,6,0.7)', false);
    plankFloor(c, 0, sY, w, h, seed + 2, '#6a4630');
    R(c, 0, sY, w, 3, '#25171a'); R(c, 0, sY, w, 1, '#4a3640');
    floorStory(c, w, sY, floorY, hx, seed, dum.x, false);
    wis.length = 0;
    wis.push(drawWindow(c, win.x, win.y, win.w, win.h, windowKind(tod), seed));
    // heavy timber frame: rafters, corner post and a tie beam through the plaster
    R(c, 0, 0, w, 9, WOOD); R(c, 0, 0, w, 2, WOODL); R(c, 0, 9, w, 2, WOODD);
    for (let x = 22; x < w; x += 42) { R(c, x, 9, 5, 6, WOOD); R(c, x, 9, 5, 1, WOODL); poly(c, [x, 15, x + 5, 15, x + 14, 26], WOOD); }
    R(c, 0, 0, 5, sY, '#3a2416'); R(c, 4, 0, 1, sY, WOODD);
    R(c, plaster.x - 4, 0, 4, sY, '#3a2416'); R(c, plaster.x - 1, 0, 1, sY, WOODL);
    R(c, plaster.x - 4, sY - 42, plaster.w + 8, 5, WOOD); R(c, plaster.x - 4, sY - 42, plaster.w + 8, 1, WOODL);
  };
  const mid = (c: Ctx): void => {
    drawLantern(c, lx, ly);
    banner(c, plaster.x + 6, 26, 14, 40, '#8e2433', '#e8c066', 'hammer');
    letter(c, plaster.x + plaster.w - 14, 40); mapSheet(c, plaster.x + 3, sY - 38, 20, 22, seed);
    weaponRack(c, rackR.x, rackR.y, rackR.w, rackR.h, seed);
    trophyShelf(c, shelfX, shelfY, 38, opts.trophies ?? [], glows, seed);
    hs = hearthStone(c, hx, base, 60, 88, seed + 4, '#4d3b42');
    const my = base - 88;
    R(c, hx + 14, my - 11, 6, 11, '#e0a83c'); R(c, hx + 12, my - 11, 10, 2, '#f4cf70'); R(c, hx + 15, my - 1, 4, 2, '#a06a20');
    R(c, hx - 26, my - 9, 4, 9, '#e8ddc4'); R(c, hx - 25, my - 12, 2, 3, '#ffd27a'); R(c, hx - 6, my - 6, 8, 6, '#2a2a30'); R(c, hx - 6, my - 6, 8, 1, '#6a6a78');
    skippingRope(c, Math.round(w * 0.29), sY - 32);
    tallies(c, dum.x - 22, sY - 30, 5, '#d8d0bc', seed);
    dummy(c, dum.x, dum.base);
    wornPatch(c, dum.x - 2, dum.base - 38, 5, 4, '#6a8a52'); for (let i = 0; i < 4; i++) R(c, dum.x + 3 + i, dum.base - 21 - i * 2, 1, 4, '#d6b25a');
    rug(c, Math.round(w * 0.5), floorY - 4, 46, 13, seed);
    wornPatch(c, Math.round(w * 0.5) + 18, floorY - 6, 6, 4, '#5a7a8a');
    stool(c, hx - 56, floorY - 10);
    boots(c, hx - 26, floorY + 14);
    firewood(c, w - 40, sY + 44, 3, seed); sack(c, w - 12, sY + 44, seed);
  };
  const near = (c: Ctx): void => {
    cot(c, cotP.x, cotP.y, cotP.w, seed);
    boots(c, cotP.x + 78, floorY + 44);
    barrel(c, w - 30, floorY + 24, 20, 26); deskCrate(c, w - 66, floorY + 76, 28);
    plant(c, Math.round(w * 0.4), floorY + 44, seed); bucket(c, cotP.x + 106, floorY + 66);
  };
  const front = (c: Ctx): void => {
    R(c, 0, 0, w, 3, '#2a190f');
    for (const hxp of [Math.round(w * 0.18), Math.round(w * 0.72)]) { R(c, hxp, 3, 1, 9, '#5a4a30'); for (let i = 0; i < 6; i++) R(c, hxp - 3 + i, 11 + (i % 3), 1, 6 - (i % 2), ['#4f9a50', '#7ab05a', '#5a8a40'][i % 3]); R(c, hxp - 3, 10, 7, 1, '#c8b078'); }
    R(c, 0, 0, 3, h, '#1a0f08'); R(c, w - 2, 0, 2, h, '#1a0f08');
  };
  const shaftA = makeShaft(w, h, win.x + 6, win.y + win.h, win.w - 12, floorY + 40, T.win);
  const dynamics: DynamicDef[] = [
    { id: 'window', depth: 0.1, draw: (c, t) => { for (const wi of wis) animateWindow(c, wi, t); } },
    { id: 'sway', depth: 0.4, draw: (c, t) => { clothesLine(c, plaster.x + plaster.w + 8, 60, hx - 44, 74, t); } },
    {
      id: 'fx', depth: 1, draw: (c, tt) => {
        const pp = ppOf(c), f = flicker(tt);
        shaftA(c, T.wi * (tod === 'night' ? 0.4 : 1), tt);
        pp.draw(c, hx, base - 22, 70, WARM, 0.55 * f);
        pp.draw(c, hx - 26, floorY, 100, WARM, 0.45 * f, 0.4);
        flames(c, hx, hs.fireY - 1, 28, 38, tt, 2);
        embers(c, tt, hx, hs.fireY - 26, 14, 16, 70, 2);
        lanternGlow(c, lx, ly, tt);
        pp.draw(c, lx, ly + 12, 30, [1, 0.75, 0.4], 0.45 + 0.1 * Math.sin(tt * 9));
        for (const gl of glows) pp.draw(c, gl.x, gl.y, gl.r, gl.rgb, 0.6);
        motes(c, tt, w, h, 20, 3, (x, y) => lightStrength(sp, x, y), ['#ffe0a0', '#c8a070'], 30);
      },
    },
  ];
  return { floorY, spots, spec: sp, dynamics, objects: { fire: { x: hx - 16, y: hs.fireY - 38, w: 32, h: 42 }, dummy: { x: dum.x - 12, y: dum.base - 48, w: 24, h: 50 }, rack: { x: rackR.x, y: rackR.y, w: rackR.w, h: rackR.h }, trophy: { x: shelfX, y: shelfY - 14, w: 38, h: 30 } }, sitX: hx - 18, statics: [{ id: 'far', depth: 0, paint: far }, { id: 'mid', depth: 0.35, paint: mid }, { id: 'near', depth: 0.6, paint: near }, { id: 'front', depth: 0.85, paint: front }] };
}

// ---------------------------------------------------------------------------------------------------
// Tier 2: Training Hall
// ---------------------------------------------------------------------------------------------------
function buildHall(w: number, h: number, sY: number, floorY: number, opts: HearthOpts, tod: TimeOfDay): Build {
  const seed = 31;
  const glows: TrophyGlow[] = [];
  const hx = w - 40, base = sY + 8, hht = 100;
  const winW = Math.round(w * 0.14), winH = Math.round(h * 0.18), winY = Math.round(h * 0.13);
  const wins = [Math.round(w * 0.05), Math.round(w * 0.05) + winW + 10];
  const shelf = { x: Math.round(w * 0.38), y: sY - 78, w: 42 };
  const rack1 = { x: Math.round(w * 0.38), y: sY - 52, w: 42, h: 44 };
  const dum = { x: Math.round(w * 0.1), base: sY + 56 };
  const cotP = { x: Math.round(w * 0.05), y: floorY + 36, w: 64 };
  const ringC = { x: Math.round(w * 0.5), y: floorY - 3 };
  const lead = leadBanner(opts.palette);
  let hs = { fireX: hx, fireY: base - 8, openW: 40, openTop: 0, baseY: base };
  const wis: WindowInfo[] = [];
  const T = TOD[tod];
  const spots: Record<HearthSpotId, Spot> = {
    hearth: { x: hx - 40, y: floorY }, bed: { x: cotP.x + 34, y: cotP.y + 4 }, dummy: { x: dum.x + 32, y: floorY },
    rack: { x: rack1.x + rack1.w / 2, y: floorY }, window: { x: wins[0] + winW + 5, y: winY + winH / 2 },
    centre: { x: ringC.x, y: floorY }, trophy: { x: shelf.x + shelf.w / 2, y: shelf.y },
  };
  const chand = { x: Math.round(w * 0.5), y: 78 };
  const sp = spec(T.amb, [
    { x: hx, y: base - 26, r: 140, color: WARM, i: 1.2 },
    { x: hx - 34, y: floorY, r: 140, color: WARM, i: 0.95, sy: 0.42 },
    { x: wins[0] + winW + 5, y: winY + winH / 2, r: 78, color: T.win, i: T.wi * 0.9 },
    { x: wins[0] + winW + 20, y: floorY - 12, r: 84, color: T.win, i: T.wi * 0.5, sy: 0.4 },
    { x: chand.x, y: chand.y + 12, r: 68, color: [1, 0.78, 0.42], i: 0.8 },
  ], 0.38);
  const far = (c: Ctx): void => {
    timberWall(c, 0, 0, w, sY, seed, '#6a4a2e');
    noiseWash(c, 0, 0, w, sY, seed, 'rgba(8,4,2,0.4)', 0.56, 26, 0.9);
    plankFloor(c, 0, sY, w, h, seed + 2, '#7a5636');
    R(c, 0, sY, w, 4, '#2a1a10'); R(c, 0, sY, w, 1, '#8a6a44'); R(c, 0, sY + 4, w, 1, '#1a100a');
    floorStory(c, w, sY, floorY, hx, seed, dum.x, true);
    stoneWall(c, 0, sY - 16, w, sY, seed + 6, '#5a4a50', 14, 7);
    R(c, 0, sY - 17, w, 2, '#3a2a30');
    wis.length = 0;
    for (const wx of wins) wis.push(drawWindow(c, wx, winY, winW, winH, windowKind(tod), seed + wx));
    // roof trusses with diagonal braces
    R(c, 0, 0, w, 14, '#4a2e1a'); R(c, 0, 0, w, 2, WOODL); R(c, 0, 14, w, 2, WOODD);
    for (let x = 16; x < w; x += 46) { poly(c, [x, 14, x + 7, 14, x + 30, 34, x + 23, 34], '#3a2214'); poly(c, [x + 46, 14, x + 39, 14, x + 16, 34, x + 23, 34], '#4a2e1a'); }
    R(c, 0, 0, 7, sY, '#3a2214'); R(c, 6, 0, 1, sY, WOODD); R(c, 1, 0, 1, sY, WOODL);
  };
  const mid = (c: Ctx): void => {
    const fams = [FAMILY_BANNERS.iron, FAMILY_BANNERS.gale, FAMILY_BANNERS.flow];
    [wins[0] + 6, wins[1] + 6, Math.round(w * 0.4)].forEach((x, i) => banner(c, x, 16, 15, 38 + (i % 2) * 6, fams[i].main, fams[i].trim, fams[i].emblem));
    R(c, chand.x, 14, 1, chand.y - 14, '#2c2a2e'); R(c, chand.x - 14, chand.y, 29, 2, '#3a3a42'); R(c, chand.x - 14, chand.y, 29, 1, '#6a6a78');
    for (const dx of [-12, -4, 4, 12]) { R(c, chand.x + dx, chand.y - 7, 2, 7, '#e8ddc4'); dot(c, chand.x + dx, chand.y - 8, '#ffd27a'); }
    R(c, chand.x - 1, chand.y + 2, 3, 4, '#3a3a42');
    trophyShelf(c, shelf.x, shelf.y, shelf.w, opts.trophies ?? [], glows, seed);
    weaponRack(c, rack1.x, rack1.y, rack1.w, rack1.h, seed + 3);
    hs = hearthStone(c, hx, base, 68, hht, seed + 4, '#5a4650', true);
    const my = base - hht;
    banner(c, hx - 8, my - 52, 16, 40, lead.main, lead.trim, lead.emblem);
    R(c, hx + 22, my - 10, 6, 10, '#e0a83c'); R(c, hx - 30, my - 8, 4, 8, '#e8ddc4'); R(c, hx - 29, my - 11, 2, 3, '#ffd27a');
    // slate tally board with chalk, a map and pinned letters, below the windows
    const by = winY + winH + 12, bxx = wins[0];
    R(c, bxx - 1, by - 1, 40, 34, '#16110e'); R(c, bxx, by, 38, 32, '#2a3036'); R(c, bxx, by, 38, 1, '#4a5258');
    tallies(c, bxx + 3, by + 4, 6, '#e0dccc', seed); R(c, bxx + 3, by + 26, 32, 1, '#7a8288');
    mapSheet(c, bxx + 44, by, 24, 20, seed + 1); letter(c, bxx + 46, by + 22);
    dummy(c, dum.x, dum.base, 1.05);
    wornPatch(c, dum.x - 2, dum.base - 40, 5, 4, '#6a8a52'); for (let i = 0; i < 4; i++) R(c, dum.x + 4 + i, dum.base - 22 - i * 2, 1, 4, '#d6b25a');
    ringMat(c, ringC.x, ringC.y, 56, 15, seed);
    boots(c, hx - 74, floorY + 8); stool(c, hx - 56, floorY - 8);
    firewood(c, w - 40, sY + 44, 3, seed); sack(c, w - 12, sY + 44, seed);
  };
  const near = (c: Ctx): void => {
    cot(c, cotP.x, cotP.y, cotP.w, seed);
    barrel(c, w - 30, floorY + 26, 20, 26); barrel(c, w - 52, floorY + 32, 18, 22);
    deskCrate(c, Math.round(w * 0.4), floorY + 84, 30); plant(c, Math.round(w * 0.28), floorY + 52, seed);
    weaponRack(c, Math.round(w * 0.06), floorY + 72, 40, 34, seed + 9);
  };
  const front = (c: Ctx): void => {
    R(c, 0, 0, w, 4, '#2a1a0e'); R(c, 0, 0, 4, h, '#1a0f08'); R(c, w - 3, 0, 3, h, '#1a0f08');
    for (const hxp of [Math.round(w * 0.62), Math.round(w * 0.2)]) { R(c, hxp, 4, 1, 12, '#5a4a30'); for (let i = 0; i < 7; i++) R(c, hxp - 3 + i, 15 + (i % 3), 1, 7 - (i % 2), ['#4f9a50', '#7ab05a', '#5a8a40'][i % 3]); R(c, hxp - 3, 14, 8, 1, '#c8b078'); }
  };
  const shaftB = makeShaft(w, h, wins[0] + 3, winY + winH, winW * 2 + 4, floorY + 40, T.win);
  const dynamics: DynamicDef[] = [
    { id: 'window', depth: 0.1, draw: (c, t) => { for (const wi of wis) animateWindow(c, wi, t); } },
    { id: 'sway', depth: 0.4, draw: (c, t) => { clothesLine(c, Math.round(w * 0.04), sY + 12, Math.round(w * 0.36), sY + 6, t); } },
    {
      id: 'fx', depth: 1, draw: (c, tt) => {
        const pp = ppOf(c), f = flicker(tt);
        shaftB(c, T.wi * (tod === 'night' ? 0.4 : 1), tt);
        pp.draw(c, hx, base - 26, 82, WARM, 0.6 * f);
        pp.draw(c, hx - 34, floorY, 118, WARM, 0.48 * f, 0.4);
        flames(c, hx, hs.fireY - 1, 34, 46, tt, 3);
        embers(c, tt, hx, hs.fireY - 32, 18, 20, 80, 3);
        for (const dx of [-12, -4, 4, 12]) { const ff = Math.sin(tt * 10 + dx) * 0.5; R(c, chand.x + dx, chand.y - 10 + (ff > 0.2 ? 1 : 0), 2, 2, ff > 0 ? '#fff0b0' : '#ffb84a'); }
        pp.draw(c, chand.x, chand.y - 2, 40, [1, 0.75, 0.4], 0.5 + 0.1 * Math.sin(tt * 7));
        for (const gl of glows) pp.draw(c, gl.x, gl.y, gl.r, gl.rgb, 0.6);
        motes(c, tt, w, h, 24, 5, (x, y) => lightStrength(sp, x, y), ['#ffe0a0', '#c8a070'], 30);
      },
    },
  ];
  return { floorY, spots, spec: sp, dynamics, objects: { fire: { x: hx - 18, y: hs.fireY - 44, w: 36, h: 48 }, dummy: { x: dum.x - 13, y: dum.base - 50, w: 26, h: 52 }, rack: { x: rack1.x, y: rack1.y, w: rack1.w, h: rack1.h }, trophy: { x: shelf.x, y: shelf.y - 14, w: shelf.w, h: 30 } }, sitX: hx - 24, statics: [{ id: 'far', depth: 0, paint: far }, { id: 'mid', depth: 0.35, paint: mid }, { id: 'near', depth: 0.6, paint: near }, { id: 'front', depth: 0.85, paint: front }] };
}

// ---------------------------------------------------------------------------------------------------
// Tier 3: Champion's Keep
// ---------------------------------------------------------------------------------------------------
function buildKeep(w: number, h: number, sY: number, floorY: number, opts: HearthOpts, tod: TimeOfDay): Build {
  const seed = 41;
  const glows: TrophyGlow[] = [];
  const hx = w - 42, base = sY + 8, hht = 112;
  const win = { x: Math.round(w * 0.05), y: Math.round(h * 0.07), w: Math.round(w * 0.31), h: Math.round(h * 0.29) };
  const panel = { x: Math.round(w * 0.4), y: sY - 112, w: Math.round(w * 0.2), h: 106 };
  const armour = { x: Math.round(w * 0.14), base: sY + 58 };
  const cotP = { x: Math.round(w * 0.05), y: floorY + 38, w: 64 };
  const lead = leadBanner(opts.palette);
  let hs = { fireX: hx, fireY: base - 8, openW: 44, openTop: 0, baseY: base };
  let wi: WindowInfo | null = null;
  const T = TOD[tod];
  const spots: Record<HearthSpotId, Spot> = {
    hearth: { x: hx - 42, y: floorY }, bed: { x: cotP.x + 34, y: cotP.y + 4 }, dummy: { x: Math.round(w * 0.3), y: floorY },
    rack: { x: armour.x + 34, y: floorY }, window: { x: win.x + win.w / 2, y: win.y + win.h * 0.55 },
    centre: { x: Math.round(w * 0.5), y: floorY }, trophy: { x: panel.x + panel.w / 2, y: panel.y + 30 },
  };
  const sp = spec(T.amb.map((v, i) => v * [1.0, 1.02, 1.1][i]) as RGB, [
    { x: hx, y: base - 30, r: 150, color: [1, 0.52, 0.2], i: 1.3 },
    { x: hx - 36, y: floorY, r: 150, color: WARM, i: 1.0, sy: 0.42 },
    { x: win.x + win.w / 2, y: win.y + win.h * 0.6, r: 90, color: [1, 0.55, 0.4], i: 0.6 },
    { x: win.x + win.w / 2 + 14, y: floorY - 8, r: 90, color: [0.9, 0.45, 0.4], i: 0.32, sy: 0.4 },
    { x: panel.x + panel.w / 2, y: panel.y + 50, r: 60, color: [0.9, 0.7, 0.5], i: 0.35 },
  ], 0.38);
  const far = (c: Ctx): void => {
    stoneWall(c, 0, 0, w, sY, seed, '#4a4458', 17, 8);
    noiseWash(c, 0, 0, w, sY, seed, 'rgba(6,4,10,0.45)', 0.56, 24, 0.9);
    sootGrad(c, hx - 44, 14, hx + 44, sY - 100, 'rgba(6,3,6,0.7)', false);
    flagFloor(c, 0, sY, w, h, seed + 2, '#5a5266');
    R(c, 0, sY, w, 4, '#1a141e'); R(c, 0, sY, w, 1, '#7a7088');
    noiseWash(c, 0, sY + 4, w, h, seed + 3, 'rgba(8,4,10,0.4)', 0.62, 22, 0.7);
    ditherEll(c, w * 0.5, floorY, w * 0.3, 18, '#8a7a90', 0.4);
    // two engraved columns with capitals either side of the trophy wall, ribbed vault above
    for (const cx of [panel.x - 8, panel.x + panel.w + 4]) {
      R(c, cx, 20, 8, sY - 20, '#5a5266'); R(c, cx, 20, 2, sY - 20, '#8a8098'); R(c, cx + 6, 20, 2, sY - 20, '#2a2234');
      R(c, cx - 2, 16, 12, 5, '#6a6078'); R(c, cx - 2, 16, 12, 1, '#9a90a8'); R(c, cx - 2, sY - 6, 12, 6, '#6a6078'); R(c, cx - 2, sY - 6, 12, 1, '#9a90a8');
      for (let y = 30; y < sY - 10; y += 14) R(c, cx + 3, y, 2, 6, '#3a3446');
    }
    wi = drawWindow(c, win.x, win.y, win.w, win.h, 'ember', seed, '#6a6078', true, KEEP_WASH[tod]);
    R(c, win.x - 8, win.y + win.w / 2, 5, sY - win.y - win.w / 2, '#5a5266'); R(c, win.x + win.w + 3, win.y + win.w / 2, 5, sY - win.y - win.w / 2, '#5a5266');
    for (let y = win.y + win.w / 2; y < sY; y += 9) { R(c, win.x - 8, y, 5, 1, '#1a141e'); R(c, win.x + win.w + 3, y, 5, 1, '#1a141e'); }
    R(c, 0, 0, w, 12, '#3a3446'); R(c, 0, 0, w, 2, '#6a6078'); R(c, 0, 12, w, 2, '#1a141e');
    for (let x = 14; x < w; x += 40) { poly(c, [x, 14, x + 18, 14, x + 9, 26], '#3a3446'); poly(c, [x + 4, 14, x + 14, 14, x + 9, 22], '#2a2434'); }
  };
  const mid = (c: Ctx): void => {
    const ids = opts.trophies ?? [];
    R(c, panel.x, panel.y, panel.w, panel.h, '#2a1c14'); R(c, panel.x, panel.y, panel.w, 2, WOODL); R(c, panel.x - 1, panel.y + panel.h, panel.w + 2, 3, WOOD);
    R(c, panel.x, panel.y, 1, panel.h, WOODD); R(c, panel.x + panel.w - 1, panel.y, 1, panel.h, WOODD);
    for (let i = 0; i < 6; i++) R(c, panel.x + 2 + i * 6, panel.y + 4, 3, panel.h - 8, shade('#2a1c14', 0.9 + hash2(i, 1, seed) * 0.3));
    trophyShelf(c, panel.x + 2, panel.y + 30, panel.w - 4, ids.slice(0, 1), glows, seed);
    trophyShelf(c, panel.x + 2, panel.y + 62, panel.w - 4, ids.slice(1, 2), glows, seed);
    trophyShelf(c, panel.x + 2, panel.y + 94, panel.w - 4, ids.slice(2, 3), glows, seed);
    if (ids.length > 3) drawTrophy(c, ids[3], panel.x + panel.w - 8, panel.y + 30, glows);
    hs = hearthStone(c, hx, base, 76, hht, seed + 4, '#5a5266', true);
    const my = base - hht;
    const fams = [FAMILY_BANNERS.iron, FAMILY_BANNERS.gale, FAMILY_BANNERS.flow];
    [74, 91, 108].forEach((x, i) => banner(c, x, 18, 13, 50 - i * 4, fams[i].main, fams[i].trim, fams[i].emblem));
    banner(c, hx - 9, my - 54, 18, 44, lead.main, lead.trim, lead.emblem);
    R(c, hx - 30, my - 8, 4, 8, '#e8ddc4'); R(c, hx - 29, my - 11, 2, 3, '#ffd27a'); R(c, hx + 20, my - 12, 8, 12, '#4a4a58'); poly(c, [hx + 20, my - 12, hx + 28, my - 12, hx + 24, my - 17], '#8e2433');
    // armour: dented and mended, with a gauntlet on the stand's arm; engraved record tallies beside it
    armourStand(c, armour.x, armour.base);
    R(c, armour.x - 4, armour.base - 38, 3, 3, '#7a8aa4'); R(c, armour.x + 1, armour.base - 22, 4, 2, '#8a5c34'); dot(c, armour.x + 2, armour.base - 22, '#d8c090');
    R(c, 7, win.y + win.h + 8, 36, 24, '#16110e'); R(c, 8, win.y + win.h + 9, 34, 22, '#2a2630'); tallies(c, 11, win.y + win.h + 12, 6, '#d9b050', seed);
    mapSheet(c, 48, win.y + win.h + 9, 22, 22, seed + 2);
    rug(c, Math.round(w * 0.5), floorY - 2, 50, 14, seed, '#7a1f2c', '#e8b75a');
    wornPatch(c, Math.round(w * 0.5) - 24, floorY - 4, 6, 4, '#5a4a6a');
    boots(c, hx - 70, floorY + 10);
    firewood(c, w - 44, sY + 46, 3, seed); sack(c, w - 14, sY + 46, seed);
  };
  const near = (c: Ctx): void => {
    cot(c, cotP.x, cotP.y, cotP.w, seed);
    barrel(c, w - 30, floorY + 26, 20, 26); plant(c, Math.round(w * 0.42), floorY + 46, seed);
    deskCrate(c, Math.round(w * 0.58), floorY + 82, 30);
    // brazier
    contact(c, Math.round(w * 0.3), floorY + 74, 10);
    R(c, Math.round(w * 0.3) - 7, floorY + 56, 14, 3, '#3a3a42'); R(c, Math.round(w * 0.3) - 1, floorY + 59, 2, 14, '#2c2a2e'); R(c, Math.round(w * 0.3) - 5, floorY + 72, 10, 2, '#3a3a42');
  };
  const front = (c: Ctx): void => {
    R(c, 0, 0, 4, h, '#17111d'); R(c, w - 3, 0, 3, h, '#17111d');
    for (let i = 0; i < 4; i++) R(c, Math.round(w * 0.1) + i * 36, 0, 1, 6 + (i % 2) * 4, '#17111d');
  };
  const bx = Math.round(w * 0.3);
  const dynamics: DynamicDef[] = [
    { id: 'window', depth: 0.1, draw: (c, t) => { if (wi) animateWindow(c, wi, t); } },
    {
      id: 'fx', depth: 1, draw: (c, tt) => {
        const pp = ppOf(c), f = flicker(tt);
        pp.draw(c, hx, base - 30, 92, [1, 0.52, 0.2], 0.62 * f);
        pp.draw(c, hx - 36, floorY, 128, WARM, 0.5 * f, 0.4);
        flames(c, hx, hs.fireY - 1, 38, 54, tt, 4);
        embers(c, tt, hx, hs.fireY - 36, 24, 24, 90, 4);
        flames(c, bx, floorY + 57, 10, 12, tt, 7);
        pp.draw(c, bx, floorY + 52, 30, WARM, 0.5 * flicker(tt, 2));
        pp.draw(c, win.x + win.w / 2, win.y + win.h * 0.7, 40, [1, 0.45, 0.2], 0.3 + 0.08 * Math.sin(tt * 0.8));
        for (const gl of glows) pp.draw(c, gl.x, gl.y, gl.r, gl.rgb, 0.6 + 0.2 * Math.sin(tt * 2));
        motes(c, tt, w, h, 24, 6, (x, y) => lightStrength(sp, x, y), ['#ffd8a0', '#c89070'], 30);
      },
    },
  ];
  return { floorY, spots, spec: sp, dynamics, objects: { fire: { x: hx - 20, y: hs.fireY - 52, w: 40, h: 56 }, rack: { x: armour.x - 11, y: armour.base - 46, w: 22, h: 48 }, trophy: { x: panel.x, y: panel.y, w: panel.w, h: panel.h } }, sitX: hx - 26, statics: [{ id: 'far', depth: 0, paint: far }, { id: 'mid', depth: 0.35, paint: mid }, { id: 'near', depth: 0.6, paint: near }, { id: 'front', depth: 0.85, paint: front }] };
}
