// The Proving Ring: a torchlit ruin at the edge of the Emberwilds (variant 'ring'), and the boss lair
// of cracked forge ruins with lava seams (variant 'wilds'). Warm torch vs cool rune, a readable floor band
// for telegraphs, no crowd.
import { flicker, lightStrength, PoolPainter, type Light, type LightSpec } from './light';
import { archRows, bayer, dot, ell, hash2, line, poly, R, rng, shade, vgrad, type Ctx, type RGB } from './px';
import { embers, flagFloor, flames, stoneWall } from './props';
import { assemble, type DynamicDef, type EnvScene, type Spot, type StaticDef } from './scene';
import { contact, ditherEll, noiseWash, sootGrad } from './story';

export type ArenaVariant = 'ring' | 'wilds';
export interface ArenaOpts { variant?: ArenaVariant }
export interface Arena extends EnvScene {
  readonly variant: ArenaVariant;
  readonly spots: Record<'left' | 'right' | 'centre', Spot>;
  /** the telegraph lane: y range of the readable floor band the fighters stand in */
  readonly floorBand: { y0: number; y1: number };
  /** Warm (torch) and cool (rune) light reaching a character at x, for rim lighting: each 0..1. */
  characterLight(x: number): { warm: number; cool: number };
  /** Soft contact shadow for a character standing at (x, floorY) with half-width rx. */
  contactShadow(ctx: Ctx, x: number, rx: number): void;
}

const WARM: RGB = [1, 0.58, 0.24];
const COOL: RGB = [0.3, 0.9, 0.85];
const pools = new WeakMap<object, PoolPainter>();
function ppOf(c: Ctx): PoolPainter {
  let p = pools.get(c);
  if (!p) { p = new PoolPainter(); pools.set(c, p); }
  return p;
}

function jag(c: Ctx, w: number, baseY: number, amp: number, seed: number, col: string, hi: string, lava?: string): void {
  const rr = rng(seed);
  const pts: number[] = [0, baseY];
  let y = baseY - amp * 0.5;
  for (let x = 0; x <= w + 10; x += 6) {
    y += (rr() - 0.5) * amp * 1.2;
    y = Math.max(baseY - amp, Math.min(baseY - amp * 0.2, y));
    pts.push(x, y);
  }
  pts.push(w, baseY);
  poly(c, pts, col);
  for (let i = 2; i < pts.length - 2; i += 2) {
    if (pts[i + 1] < baseY - amp * 0.7) R(c, pts[i] - 1, pts[i + 1], 3, 1, hi);
    if (lava && rr() < 0.28) { const x = pts[i], yy = pts[i + 1] + 4 + rr() * 8; R(c, x, yy, 2 + ((rr() * 4) | 0), 1, lava); dot(c, x + 1, yy + 1, lava); }
  }
}

// A suspended round bell stands at the back of the Proving Ring. Keep the yoke and
// clapper separate in silhouette so the bell reads at native pixel resolution.
function roundBell(c: Ctx, x: number, y: number): void {
  contact(c, x, y + 1, 12, 2);
  R(c, x - 10, y - 25, 3, 25, '#352931');
  R(c, x - 10, y - 25, 1, 24, '#957354');
  R(c, x - 10, y - 26, 19, 3, '#74513f');
  R(c, x - 10, y - 26, 19, 1, '#af8a65');
  R(c, x + 1, y - 23, 2, 4, '#45414a');
  R(c, x + 1, y - 9, 2, 3, '#c79966');
  poly(c, [x - 2, y - 19, x + 5, y - 19, x + 6, y - 14,
    x + 9, y - 11, x + 9, y - 9, x - 6, y - 9, x - 6, y - 11,
    x - 3, y - 14], '#8c6549');
  R(c, x - 2, y - 18, 2, 5, '#c39765');
  R(c, x - 6, y - 11, 15, 1, '#d0a472');
  R(c, x - 13, y - 2, 11, 3, '#48404a');
  R(c, x - 13, y - 2, 10, 1, '#85786e');
}

export function createArena(w: number, h: number, opts: ArenaOpts = {}): Arena {
  const variant: ArenaVariant = opts.variant ?? 'ring';
  const wilds = variant === 'wilds';
  const sY = Math.round(h * 0.5);
  const floorY = Math.round(h * 0.72);
  const band = { y0: floorY - 9, y1: floorY + 10 };
  const spots = {
    left: { x: Math.round(w * 0.2), y: floorY },
    right: { x: Math.round(w * 0.68), y: floorY },
    centre: { x: Math.round(w * 0.5), y: floorY },
  };
  const seed = wilds ? 77 : 55;
  const tx = [Math.round(w * 0.07), Math.round(w * 0.93)];
  const ty = sY - 54;
  const ringC = { x: Math.round(w * 0.5), y: floorY + 6, rx: Math.round(w * 0.4), ry: 24 };
  // lava seams for the lair: deterministic polylines across the floor
  const seams: number[][] = [];
  if (wilds) {
    const rr = rng(9);
    for (let s = 0; s < 6; s++) {
      let x = rr() * w, y = sY + 8 + rr() * 20;
      const pts = [x, y];
      for (let k = 0; k < 8; k++) { x += (rr() - 0.4) * 22; y += 8 + rr() * 16; pts.push(x, y); }
      seams.push(pts);
    }
  }
  const lights: Light[] = [
    { x: tx[0], y: ty, r: 120, color: WARM, i: 1.2 },
    { x: tx[1], y: ty, r: 120, color: WARM, i: 1.2 },
    { x: tx[0] + 24, y: floorY, r: 140, color: WARM, i: 1.25, sy: 0.45 },
    { x: tx[1] - 24, y: floorY, r: 140, color: WARM, i: 1.25, sy: 0.45 },
    { x: w * 0.5, y: floorY, r: w * 0.6, color: [0.9, 0.7, 0.55], i: 0.45, sy: 0.3 },
    { x: ringC.x, y: floorY + 6, r: 100, color: COOL, i: 0.6, sy: 0.3 },
    { x: spots.right.x, y: floorY - 50, r: 70, color: COOL, i: 0.55 },
  ];
  if (wilds) for (const s of seams) lights.push({ x: s[0] + (s[s.length - 2] - s[0]) * 0.5, y: s[s.length - 1] - 14, r: 60, color: [1, 0.45, 0.15], i: 0.8, sy: 0.5 });
  const spec: LightSpec = { ambient: wilds ? [0.5, 0.42, 0.5] : [0.52, 0.5, 0.62], lights, vignette: 0.42, steps: 6 };

  const far = (c: Ctx): void => {
    const sky = wilds ? ['#0a0610', '#240a1c', '#5a1620', '#a8301c', '#f06a20', '#ffb04a'] : ['#070a18', '#101a34', '#2a2a48', '#5a3a4a', '#b0583a', '#f08a40'];
    vgrad(c, 0, 0, w, sY + 6, sky);
    for (let i = 0; i < 34; i++) dot(c, hash2(i, 1, seed) * w, hash2(i, 2, seed) * sY * 0.45, hash2(i, 3, seed) < 0.2 ? '#ffffff' : '#8a96c0');
    // a bruised ember moon and layered ash clouds lit from below fill the upper sky
    const mxp = w * 0.28, myp = sY - 168;
    ditherEll(c, mxp, myp, 34, 34, wilds ? '#a83a20' : '#8a4a5a', 0.7);
    ell(c, mxp, myp, 17, 17, wilds ? '#7a2018' : '#5a3a4e'); ell(c, mxp - 2, myp - 1, 14, 14, wilds ? '#a83a22' : '#80506a'); dot(c, mxp + 4, myp + 3, '#4a2030'); dot(c, mxp - 5, myp - 4, '#4a2030');
    for (let i = 0; i < 6; i++) { const cy0 = sY - 140 + i * 19, len = 40 + hash2(i, 1, seed) * 50, cx0 = hash2(i, 2, seed) * w; ditherEll(c, cx0, cy0, len, 5, wilds ? '#3a1018' : '#2a2038', 0.8); ditherEll(c, cx0, cy0 + 4, len * 0.8, 3, wilds ? '#a84a2a' : '#a8664a', 0.5); }
    ditherEll(c, w * 0.5, sY - 8, w * 0.7, 30, '#ff9a4a', 0.55);
    jag(c, w, sY + 4, wilds ? 80 : 60, seed + 1, wilds ? '#3a1218' : '#2a2a44', wilds ? '#c85a3a' : '#7a82a8', '#ff8a2a');
    R(c, 0, sY - 22, w, 30, wilds ? '#8a2a1c' : '#7a4a5a');
    ditherEll(c, w * 0.5, sY - 10, w * 0.6, 14, '#ffb060', 0.5);
    jag(c, w, sY + 8, wilds ? 46 : 34, seed + 2, wilds ? '#26080f' : '#1a1a30', wilds ? '#8a3a2a' : '#4a5078', '#ff7a1a');
    // distant forge stacks smoking at the horizon
    for (const [fx, fh] of [[0.3, 34], [0.62, 46], [0.78, 28]]) { const x = w * fx; R(c, x, sY - fh, 6, fh + 6, wilds ? '#1a060c' : '#14142a'); R(c, x - 1, sY - fh, 8, 2, wilds ? '#3a1218' : '#2a2a44'); dot(c, x + 2, sY - fh + 8, '#ff8a2a'); }
    // floor base
    if (wilds) {
      R(c, 0, sY + 4, w, h - sY, '#1a0e14');
      flagFloor(c, 0, sY + 4, w, h, seed + 3, '#4a3438');
    } else flagFloor(c, 0, sY + 4, w, h, seed + 3, '#6a6058');
    R(c, 0, sY + 3, w, 2, wilds ? '#2a1218' : '#1a1e2a');
    noiseWash(c, 0, sY + 6, w, h, seed + 4, 'rgba(6,6,12,0.4)', 0.6, 22, 0.7);
    for (let i = 0; i < 12; i++) { const x = hash2(i, 1, 5) * w, y = sY + 30 + hash2(i, 2, 5) * (h - sY - 40); line(c, x, y, x + 8 + hash2(i, 3, 5) * 14, y + 3 + hash2(i, 4, 5) * 8, 'rgba(8,6,12,0.7)'); }
  };
  const floor = (c: Ctx): void => {
    // readable telegraph lane: lighter flags with edge rails and measure ticks
    for (let y = band.y0; y < band.y1; y++) for (let x = Math.round(w * 0.04); x < w * 0.96; x++) if (bayer(x, y) < 0.34) { c.fillStyle = wilds ? 'rgba(255,190,140,0.18)' : 'rgba(255,235,210,0.3)'; c.fillRect(x, y, 1, 1); }
    R(c, Math.round(w * 0.04), band.y0, Math.round(w * 0.92), 1, wilds ? '#8a5a4a' : '#8a96b0'); R(c, Math.round(w * 0.04), band.y1, Math.round(w * 0.92), 1, '#16121c');
    for (let x = Math.round(w * 0.06); x < w * 0.95; x += 12) { R(c, x, band.y0 + 1, 1, 2, wilds ? '#b07a5a' : '#aab6d0'); R(c, x, band.y1 - 2, 1, 2, '#2a2430'); }
    // engraved rune ring (dark grooves; glow is added in fx)
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * 6.2832;
      const x = ringC.x + Math.cos(a) * ringC.rx, y = ringC.y + Math.sin(a) * ringC.ry;
      R(c, x, y, 2, 2, '#12101a'); R(c, x, y + 2, 2, 1, '#2a4a58');
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, x = ringC.x + Math.cos(a) * ringC.rx, y = ringC.y + Math.sin(a) * ringC.ry; R(c, x - 1, y - 2, 3, 4, '#12101a'); dot(c, x, y, '#2a3a4a'); }
    if (wilds) {
      for (const s of seams) for (let k = 0; k + 3 < s.length; k += 2) line(c, s[k], s[k + 1], s[k + 2], s[k + 3], '#5a1a10');
    }
    // fallen stone and rubble at the edges, with contact shadows
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, x = side < 0 ? 4 + hash2(i, 1, seed) * w * 0.14 : w - 4 - hash2(i, 1, seed) * w * 0.14, y = floorY + 26 + hash2(i, 2, seed) * (h - floorY - 40), r = 3 + hash2(i, 3, seed) * 6;
      contact(c, x, y + r * 0.5, r + 1, 2);
      poly(c, [x - r, y, x - r * 0.5, y - r * 0.8, x + r * 0.6, y - r * 0.9, x + r, y - 1, x + r * 0.7, y + r * 0.4, x - r * 0.8, y + r * 0.4], '#16121c');
      poly(c, [x - r + 1, y, x - r * 0.4, y - r * 0.7, x + r * 0.5, y - r * 0.8, x + r - 1, y - 1, x + r * 0.6, y + r * 0.3, x - r * 0.7, y + r * 0.3], shade(wilds ? '#5a4448' : '#5a6070', 0.7 + hash2(i, 4, seed) * 0.5));
      R(c, x - r * 0.4, y - r * 0.7, r, 1, shade(wilds ? '#8a6a68' : '#9aa4bc', 0.9));
    }
  };
  const mid = (c: Ctx): void => {
    const top = sY - 128;
    // ruined curtain wall with a broken crown and a great arch
    stoneWall(c, 0, top, w, sY + 4, seed, wilds ? '#4a3438' : '#4a5262', 15, 7, wilds);
    noiseWash(c, 0, top, w, sY, seed, 'rgba(4,4,10,0.5)', 0.52, 18, 1);
    sootGrad(c, 0, top, w, top + 70, 'rgba(4,2,8,0.5)', true);
    const ax = Math.round(w * 0.2), aw = Math.round(w * 0.6), at = sY - 104;
    archRows(ax, at, aw, sY + 4, (y, a, b) => c.clearRect(a, y, b - a, 1));
    for (let x = 0; x < w; x++) { const cut = Math.floor(hash2(x >> 2, 3, seed) * 26 + (Math.abs(x - w / 2) > w * 0.3 ? 0 : 44) * (hash2(x >> 3, 4, seed) > 0.6 ? 1 : 0.2)); c.clearRect(x, top - 2, 1, cut + 2); }
    // arch ring stones
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / 16), rr = aw / 2, cx = ax + rr, cy = at + rr;
      const x = cx + Math.cos(a) * (rr + 4), y = cy + Math.sin(a) * (rr + 4);
      if (i % 5 === 3) continue;
      R(c, x - 3, y - 3, 7, 7, '#16121c'); R(c, x - 2, y - 2, 5, 5, shade(wilds ? '#6a4a48' : '#6a7488', 0.8 + hash2(i, 1, seed) * 0.4)); R(c, x - 2, y - 2, 5, 1, wilds ? '#9a7a74' : '#9aa6c0');
    }
    for (const x of [ax - 7, ax + aw + 1]) { R(c, x, at + aw / 2, 7, sY - at - aw / 2 + 4, '#5a6274'); R(c, x, at + aw / 2, 2, sY - at - aw / 2 + 4, '#8a94ac'); for (let y = at + aw / 2; y < sY; y += 9) R(c, x, y, 7, 1, '#16121c'); }
    // pillars with iron sconces
    for (let i = 0; i < 2; i++) {
      const px = i ? w - 20 : 4;
      const pt = sY - 150;
      R(c, px, pt, 16, sY - pt + 8, '#16121c'); R(c, px + 1, pt, 14, sY - pt + 8, wilds ? '#5a4448' : '#5a6478'); R(c, px + (i ? 1 : 12), pt, 3, sY - pt + 8, i ? '#9aa4bc' : '#2a2e3c'); R(c, px + (i ? 12 : 1), pt, 3, sY - pt + 8, i ? '#2a2e3c' : '#aab4cc');
      for (let y = pt + 6; y < sY; y += 10) R(c, px + 1, y, 14, 1, '#1e2030');
      R(c, px - 2, pt - 4, 20, 5, '#6a7488'); R(c, px - 2, pt - 4, 20, 1, '#aab4cc'); R(c, px - 2, sY - 4, 20, 6, '#6a7488'); R(c, px - 2, sY - 4, 20, 1, '#aab4cc');
      poly(c, [px + 2, pt - 4, px + 8, pt - 12, px + 14, pt - 4], '#16121c');
      // lintel stub reaching toward the arch
      R(c, i ? px - 26 : px + 16, pt - 2, 26, 6, '#16121c'); R(c, i ? px - 25 : px + 17, pt - 1, 24, 4, '#5a6274'); R(c, i ? px - 25 : px + 17, pt - 1, 24, 1, '#9aa4bc');
      // carved rune strip (dim; glows in fx)
      for (let y = sY - 140; y < sY - 6; y += 8) { R(c, px + 6, y, 3, 1, '#1a3a44'); R(c, px + 7, y + 1, 1, 3, '#1a3a44'); }
      const sx = tx[i], sy = ty;
      R(c, sx - 4, sy + 6, 9, 2, '#3a3a44'); R(c, sx - 3, sy + 8, 7, 3, '#2c2a2e'); R(c, sx - 1, sy + 11, 3, 8, '#3a3a44'); R(c, sx - 5, sy + 4, 11, 2, '#6a6a78');
    }
    if (!wilds) roundBell(c, Math.round(w * 0.38), sY + 10);
    // hanging chains and a tattered banner
    for (const cx of [Math.round(w * 0.3), Math.round(w * 0.74)]) for (let y = top + 28; y < top + 70; y += 3) R(c, cx + ((y >> 2) & 1), y, 2, 2, '#3a3a46');
    poly(c, [w * 0.44, top + 20, w * 0.44 + 16, top + 20, w * 0.44 + 16, top + 70, w * 0.44 + 9, top + 62, w * 0.44 + 6, top + 76, w * 0.44, top + 60], wilds ? '#5a1a1a' : '#3a2a3a');
    R(c, w * 0.44, top + 20, 16, 2, '#b57a30');
    if (wilds) {
      // the colossal broken anvil the guardian was forged on, seen through the arch
      const x = w * 0.5, y = sY - 8;
      poly(c, [x - 40, y, x - 34, y - 24, x - 52, y - 30, x - 26, y - 44, x + 40, y - 44, x + 46, y - 30, x + 30, y - 26, x + 26, y], '#1a0a10');
      R(c, x - 26, y - 44, 66, 2, '#8a3a2a'); R(c, x - 6, y - 40, 2, 20, '#ff7a1a'); R(c, x + 12, y - 36, 2, 14, '#ff7a1a');
    }
  };
  const front = (c: Ctx): void => {
    // foreground broken pillars and dark rubble framing the stage
    poly(c, [0, h, 0, floorY + 70, 10, floorY + 56, 22, floorY + 66, 34, h], '#07050c');
    poly(c, [w, h, w, floorY + 78, w - 12, floorY + 60, w - 26, floorY + 72, w - 36, h], '#07050c');
    R(c, 0, 0, 3, h, '#07050c'); R(c, w - 3, 0, 3, h, '#07050c');
    for (let i = 0; i < 5; i++) { const x = hash2(i, 1, 8) * w, l = 8 + hash2(i, 2, 8) * 22; R(c, x, 0, 1, l, '#07050c'); R(c, x - 1, l, 3, 2, '#07050c'); }
    R(c, 0, h - 5, 18, 5, '#2a2234'); R(c, w - 20, h - 7, 20, 7, '#2a2234');
  };
  const dynamics: DynamicDef[] = [
    {
      id: 'fx', depth: 1, draw: (c, t) => {
        const pp = ppOf(c);
        for (let i = 0; i < 2; i++) {
          const f = flicker(t, i * 2.1);
          pp.draw(c, tx[i], ty + 2, 58, WARM, 0.55 * f);
          flames(c, tx[i], ty + 7, 9, 18, t, i * 3);
          embers(c, t, tx[i], ty - 8, 8, 12, 60, i + 3);
        }
        // rune glow: ring pulses cool; floor lights bleed on the lane
        const pulse = 0.55 + 0.45 * Math.sin(t * 1.6);
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 120; i++) {
          const a = (i / 120) * 6.2832, x = ringC.x + Math.cos(a) * ringC.rx, y = ringC.y + Math.sin(a) * ringC.ry;
          const k = 0.35 + 0.65 * Math.max(0, Math.sin(a * 3 - t * 1.4));
          c.fillStyle = `rgba(60,${Math.round(190 * k)},${Math.round(180 * k)},${(0.5 * k).toFixed(2)})`;
          c.fillRect(Math.round(x), Math.round(y), 2, 1);
        }
        for (let i = 0; i < 2; i++) for (let y = sY - 140; y < sY - 6; y += 8) { const k = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + y * 0.2 + i)); c.fillStyle = `rgba(82,245,230,${(0.7 * k).toFixed(2)})`; c.fillRect((i ? w - 20 : 4) + 6, y, 3, 1); c.fillRect((i ? w - 20 : 4) + 7, y + 1, 1, 3); }
        c.restore();
        pp.draw(c, ringC.x, ringC.y, 80, COOL, 0.35 * pulse, 0.3);
        pp.draw(c, spots.right.x, floorY - 4, 52, COOL, 0.3 * pulse, 0.3);
        if (wilds) for (const s of seams) {
          c.save(); c.globalCompositeOperation = 'lighter';
          for (let k = 0; k + 3 < s.length; k += 2) { const hot = 0.6 + 0.4 * Math.sin(t * 1.3 + k + s[0]); line(c, s[k], s[k + 1], s[k + 2], s[k + 3], `rgb(${Math.round(255 * hot)},${Math.round(110 * hot)},20)`); line(c, s[k] + 1, s[k + 1], s[k + 2] + 1, s[k + 3], `rgb(${Math.round(200 * hot)},${Math.round(70 * hot)},10)`); }
          c.restore();
        }
        // low mist drifting through the stage, kept faint below the telegraph lane
        c.save();
        for (let k = 0; k < 5; k++) {
          const my = sY + 4 + k * ((h - sY) / 6), mx = ((k * 70 + t * (3 + k)) % (w + 120)) - 60;
          ell(c, mx, my, 54, 4 + (k % 2), `rgba(${wilds ? '200,120,90' : '150,170,200'},${k > 2 ? 0.05 : 0.08})`);
        }
        c.restore();
        for (let i = 0; i < 16; i++) { const ph = (t * 0.1 + hash2(i, 1, 6)) % 1; dot(c, hash2(i, 2, 6) * w + Math.sin(t + i) * 4, floorY + 20 - ph * (floorY + 20), ph < 0.4 ? '#ffb04a' : '#c8501c'); }
      },
    },
  ];
  const statics: StaticDef[] = [
    { id: 'far', depth: 0, paint: far }, { id: 'floor', depth: 0.25, paint: floor }, { id: 'mid', depth: 0.4, paint: mid }, { id: 'front', depth: 0.85, paint: front },
  ];
  const env = assemble(w, h, spec, statics, dynamics);
  return {
    w, h, variant, floorY, spots, floorBand: band,
    layers: env.layers, drawStatic: env.drawStatic, drawBack: env.drawBack, drawFront: env.drawFront,
    lightAt: (x, y) => lightStrength(spec, x, y),
    characterLight(x) {
      const k = (px: number, r: number): number => Math.max(0, 1 - Math.abs(x - px) / r) ** 1.5;
      return { warm: Math.min(1, k(tx[0], w * 0.9) + k(tx[1], w * 0.9) * 0.6), cool: Math.min(1, 0.35 + k(spots.right.x, w * 0.5) * 0.7) };
    },
    contactShadow(ctx, x, rx) { contact(ctx, x, floorY + 1, rx, 3.4); },
  };
}
