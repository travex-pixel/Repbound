// Handcrafted prop painters shared by the sanctuary tiers. Everything varies by a seeded hash so no two
// stones, planks or weapons are identical, yet the output is deterministic.
import { contact } from './story';
import { arch, archRows, bevel, dot, ell, hash2, inArch, line, mix, poly, R, rng, shade, type Ctx } from './px';

export const INK = '#16110e';
export const WOOD = '#5a3a22';
export const WOODL = '#7d5532';
export const WOODD = '#2f1e12';
export const STEEL = '#aeb7c6';
export const GOLD = '#e8b75a';
export const EMBER = '#e2703a';
export const PARCH = '#f1e6d2';

export function stoneWall(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, base: string, bw = 15, bh = 7, warm = false): void {
  R(c, x0, y0, x1 - x0, y1 - y0, '#1a1219');
  const rr = rng(seed);
  let y = y0;
  while (y < y1) {
    const hh = Math.min(bh + ((rr() * 3) | 0) - 1, y1 - y);
    let x = x0 - ((rr() * bw) | 0);
    while (x < x1) {
      const w = Math.round(bw * (0.65 + rr() * 0.75));
      const xa = Math.max(x, x0), xb = Math.min(x + w - 1, x1);
      if (xb > xa && hh > 2) {
        const v = 0.74 + 0.4 * hash2(x, y, seed);
        let col = shade(base, v);
        const tint = hash2(x, y, seed + 9);
        if (tint < 0.2) col = mix(col, warm ? '#6a3f30' : '#34506a', 0.28);
        else if (tint > 0.9) col = mix(col, '#5a6a4a', 0.2);
        R(c, xa, y, xb - xa, hh - 1, col);
        R(c, xa, y, xb - xa, 1, shade(col, 1.22));
        R(c, xa, y + hh - 2, xb - xa, 1, shade(col, 0.78));
        if (xa === x) R(c, xa, y, 1, hh - 1, shade(col, 1.12));
        const nick = hash2(x, y, seed + 3);
        if (nick < 0.5) dot(c, xa + 2 + ((nick * 40) | 0) % Math.max(1, xb - xa - 3), y + 2 + ((nick * 9) | 0) % Math.max(1, hh - 4), shade(col, 0.66));
        if (nick > 0.88) { dot(c, xa + 3, y + 2, shade(col, 0.6)); dot(c, xa + 4, y + 3, shade(col, 0.6)); dot(c, xa + 4, y + 4, shade(col, 0.6)); }
        if (nick > 0.95) R(c, xa + 1, y + hh - 3, 3, 1, '#4f7a46');
      }
      x += w;
    }
    y += hh;
  }
}

export function timberWall(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, base: string): void {
  R(c, x0, y0, x1 - x0, y1 - y0, WOODD);
  const rr = rng(seed);
  let x = x0;
  while (x < x1) {
    const w = 9 + ((rr() * 5) | 0);
    const v = 0.78 + 0.34 * rr();
    const col = shade(base, v), xa = x, xb = Math.min(x + w - 1, x1);
    R(c, xa, y0, xb - xa, y1 - y0, col);
    R(c, xa, y0, 1, y1 - y0, shade(col, 1.18));
    R(c, xb - 1, y0, 1, y1 - y0, shade(col, 0.74));
    for (let k = 0; k < 5; k++) {
      const gx = xa + 2 + ((rr() * (w - 4)) | 0), gy = y0 + ((rr() * (y1 - y0)) | 0), gl = 6 + ((rr() * 20) | 0);
      R(c, gx, gy, 1, Math.min(gl, y1 - gy), shade(col, 0.82));
    }
    if (rr() < 0.25) { const ky = y0 + ((rr() * (y1 - y0 - 8)) | 0) + 4; ell(c, xa + w / 2, ky, 2, 3, shade(col, 0.55)); dot(c, xa + w / 2, ky, shade(col, 0.4)); }
    x += w;
  }
  for (let y = y0 + 52; y < y1 - 20; y += 58) {
    R(c, x0, y, x1 - x0, 7, shade(base, 0.7));
    R(c, x0, y, x1 - x0, 1, shade(base, 1.15));
    R(c, x0, y + 6, x1 - x0, 1, WOODD);
    for (let nx = x0 + 6; nx < x1; nx += 17 + ((hash2(nx, y, seed) * 9) | 0)) dot(c, nx, y + 3, '#241810');
  }
}

export function plankFloor(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, base: string): void {
  R(c, x0, y0, x1 - x0, y1 - y0, '#241710');
  const rr = rng(seed);
  let y = y0, row = 0;
  while (y < y1) {
    const u = (y - y0) / (y1 - y0);
    const rh = Math.max(4, Math.round(4 + u * 6));
    const hh = Math.min(rh, y1 - y);
    let x = x0 - ((rr() * 40) | 0);
    while (x < x1) {
      const len = Math.round((26 + rr() * 44) * (1 + u * 0.7));
      const xa = Math.max(x, x0), xb = Math.min(x + len - 1, x1);
      if (xb > xa) {
        const v = (0.62 + 0.5 * u) * (0.84 + 0.3 * hash2(x, row, seed));
        const col = shade(base, v);
        R(c, xa, y + 1, xb - xa, hh - 1, col);
        R(c, xa, y + 1, xb - xa, 1, shade(col, 1.2));
        for (let k = 0; k < 3; k++) {
          const gy = y + 2 + ((rr() * Math.max(1, hh - 3)) | 0), gx = xa + 1 + ((rr() * Math.max(1, xb - xa - 8)) | 0);
          R(c, gx, gy, 3 + ((rr() * 10) | 0), 1, shade(col, 0.84));
        }
        if (rr() < 0.12 && hh > 4) { ell(c, xa + 6 + rr() * (xb - xa - 12), y + hh / 2 + 0.5, 2, 1.4, shade(col, 0.55)); }
        if (xb - xa > 8) { dot(c, xa + 2, y + hh / 2 + 1, '#1b120c'); dot(c, xb - 3, y + hh / 2 + 1, '#1b120c'); }
      }
      x += len;
    }
    y += hh; row++;
  }
}

export function flagFloor(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, base: string): void {
  R(c, x0, y0, x1 - x0, y1 - y0, '#15101a');
  const rr = rng(seed);
  let y = y0, row = 0;
  while (y < y1) {
    const u = (y - y0) / (y1 - y0);
    const hh = Math.min(Math.round(6 + u * 12), y1 - y);
    let x = x0 - ((rr() * 30) | 0);
    while (x < x1) {
      const len = Math.round((22 + rr() * 26) * (1 + u * 1.1));
      const xa = Math.max(x, x0), xb = Math.min(x + len - 1, x1);
      if (xb > xa) {
        const v = (0.7 + 0.4 * u) * (0.8 + 0.4 * hash2(x, row, seed));
        let col = shade(base, v);
        if (hash2(x, row, seed + 5) < 0.18) col = mix(col, '#4a3a4a', 0.3);
        R(c, xa, y + 1, xb - xa, hh - 1, col);
        R(c, xa, y + 1, xb - xa, 1, shade(col, 1.25));
        R(c, xa, y + hh - 1, xb - xa, 1, shade(col, 0.7));
        if (hash2(x, row, seed + 7) < 0.4) { const sx = xa + 3 + ((rr() * Math.max(1, xb - xa - 8)) | 0); R(c, sx, y + 2 + ((rr() * (hh - 4)) | 0), 2 + ((rr() * 5) | 0), 1, shade(col, 0.7)); }
        if (hash2(x, row, seed + 8) > 0.93) line(c, xa + 4, y + 2, xa + 9, y + hh - 2, shade(col, 0.55));
      }
      x += len;
    }
    y += hh; row++;
  }
}

// ---- window ---------------------------------------------------------------------------------------
export interface WindowInfo { x: number; y: number; w: number; h: number; stars: number[][]; kind: string }
export type SkyKind = 'dawn' | 'day' | 'dusk' | 'night' | 'ember';
const SKIES: Record<string, string[]> = {
  dawn: ['#5a6a9a', '#8a86b0', '#c8909a', '#f0a890', '#ffc890', '#ffe0a0', '#fff0c0'],
  day: ['#4a86d0', '#62a0dc', '#80b8e6', '#a0cdee', '#c0def2', '#d8ecf4', '#eaf4f4'],
  dusk: ['#2b1f55', '#40285f', '#6a3468', '#a4476a', '#d8605a', '#f58f4e', '#ffbd6a'],
  ember: ['#1a0d1c', '#34122a', '#5e1a2a', '#92281e', '#c8501e', '#f08a2c', '#ffc060'],
  night: ['#0b1230', '#122044', '#1c3358', '#2a4a6a'],
};
export function drawWindow(c: Ctx, x: number, y: number, w: number, h: number, kind: SkyKind, seed: number, frame = WOOD, round = true, wash?: { to: string; k: number }): WindowInfo {
  const pal = wash ? SKIES[kind].map((v) => mix(v, wash.to, wash.k)) : SKIES[kind];
  const spring = round ? y + w / 2 : y;
  arch(c, x - 3, y - 3, w + 6, y + h + 1, '#1a1018');
  arch(c, x - 2, y - 2, w + 4, y + h, shade(frame, 0.9));
  arch(c, x - 1, y - 1, w + 2, y + h, shade(frame, 0.5));
  archRows(x, y, w, y + h, (yy, a, b) => {
    const u = ((yy - y) / h) * 0.95;
    const f = u * (pal.length - 1), i = Math.min(pal.length - 1, Math.round(f));
    R(c, a, yy, b - a, 1, pal[i]);
    const fr = f - Math.floor(f);
    if (fr > 0.62 && i + 1 < pal.length) for (let xx = a + (yy & 1); xx < b; xx += 2) dot(c, xx, yy, pal[Math.min(pal.length - 1, Math.floor(f) + 1)]);
  });
  const stars: number[][] = [];
  const n = kind === 'night' ? 26 : kind === 'dusk' ? 12 : kind === 'dawn' ? 4 : 0;
  for (let i = 0; i < n; i++) {
    const sx = x + 2 + Math.floor(hash2(i, 1, seed) * (w - 4)), sy = y + 2 + Math.floor(hash2(i, 2, seed) * h * 0.4);
    if (inArch(sx, sy, x, y, w, y + h)) { stars.push([sx, sy, hash2(i, 3, seed) * 6.28]); dot(c, sx, sy, '#fff0d0'); }
  }
  const my = y + h;
  if (kind !== 'ember') {
    const L = LAND[kind];
    const mx = x + w * L.sx, mcy = y + h * L.sy;
    if (L.sun) { ell(c, mx, mcy, 9, 9, L.halo); ell(c, mx, mcy, 6.4, 6.4, L.sun); if (kind === 'night') { ell(c, mx + 2.5, mcy - 1.5, 5, 5, L.halo); } }
    R(c, x + 3, spring + 2, w * 0.35, 1, L.cloud); R(c, x + w * 0.4, spring + 6, w * 0.4, 1, L.cloud);
    if (kind === 'day') { ell(c, x + w * 0.3, spring + 12, 9, 3, '#f4f8f8'); ell(c, x + w * 0.38, spring + 10, 6, 3, '#ffffff'); ell(c, x + w * 0.75, spring + 22, 8, 2.4, '#e8f0f4'); }
    poly(c, [x, my - h * 0.28, x + w * 0.2, my - h * 0.42, x + w * 0.36, my - h * 0.32, x + w * 0.6, my - h * 0.48, x + w * 0.8, my - h * 0.3, x + w, my - h * 0.36, x + w, my, x, my], L.m1);
    poly(c, [x, my - h * 0.2, x + w * 0.28, my - h * 0.3, x + w * 0.5, my - h * 0.22, x + w * 0.76, my - h * 0.32, x + w, my - h * 0.2, x + w, my, x, my], L.m2);
    for (let i = 0; i < 6; i++) { const px = x + 1 + i * (w / 6) + hash2(i, 4, seed) * 3, ph = 7 + hash2(i, 5, seed) * 7; poly(c, [px - 3, my, px, my - ph, px + 3, my], L.tree); }
    R(c, x + w * 0.62, my - h * 0.3, 7, 8, L.tree); R(c, x + w * 0.62 - 2, my - h * 0.3 - 2, 3, 4, L.tree);
    if (L.lit) { dot(c, x + w * 0.62 + 2, my - h * 0.3 + 3, '#ffcf6a'); dot(c, x + w * 0.62 + 4, my - h * 0.3 + 5, '#ffcf6a'); }
  } else if (kind === 'ember') {
    poly(c, [x, my - h * 0.3, x + w * 0.15, my - h * 0.46, x + w * 0.22, my - h * 0.4, x + w * 0.4, my - h * 0.62, x + w * 0.52, my - h * 0.42, x + w * 0.7, my - h * 0.55, x + w * 0.85, my - h * 0.36, x + w, my - h * 0.44, x + w, my, x, my], '#2a1220');
    poly(c, [x, my - h * 0.14, x + w * 0.3, my - h * 0.24, x + w * 0.55, my - h * 0.16, x + w * 0.8, my - h * 0.26, x + w, my - h * 0.14, x + w, my, x, my], '#140a14');
    for (let i = 0; i < 5; i++) R(c, x + 3 + hash2(i, 8, seed) * (w - 8), my - h * 0.2 + hash2(i, 9, seed) * h * 0.1, 3 + i, 1, '#ff7a2a');
    R(c, x + w * 0.5, my - h * 0.62, 1, 5, '#ffb04a');
  } else {
    poly(c, [x, my - h * 0.25, x + w * 0.3, my - h * 0.36, x + w * 0.6, my - h * 0.28, x + w, my - h * 0.4, x + w, my, x, my], '#0e1830');
  }
  // mullions and sill
  R(c, x + w / 2 - 1, y + (round ? 2 : 0), 2, h - 2, shade(frame, 0.55));
  R(c, x, y + h * 0.42, w, 2, shade(frame, 0.55));
  if (!round) R(c, x - 3, y - 3, w + 6, 3, frame);
  R(c, x - 5, my, w + 10, 4, shade(frame, 1.2)); R(c, x - 5, my + 3, w + 10, 2, WOODD);
  void spring;
  return { x, y, w, h, stars, kind };
}
export function animateWindow(c: Ctx, wi: WindowInfo, t: number): void {
  for (const s of wi.stars) {
    const tw = Math.sin(t * 1.7 + s[2]);
    dot(c, s[0], s[1], tw > 0.55 ? '#fffbe8' : tw > -0.3 ? '#e8d8b8' : wi.kind === 'ember' ? '#5e1a2a' : '#6a4a6a');
  }
  const cy = wi.y + wi.h * 0.3;
  for (let k = 0; k < 2; k++) {
    const len = 10 + k * 6, cx = ((t * (1.2 + k * 0.5) + k * 40) % (wi.w + len * 2)) - len + wi.x;
    for (let i = 0; i < len; i++) {
      const px = Math.round(cx + i), py = Math.round(cy + k * 9 + Math.sin(i * 0.5) * 0.6);
      if (inArch(px, py, wi.x, wi.y, wi.w, wi.y + wi.h)) dot(c, px, py, wi.kind === 'ember' ? '#7a2a2a' : '#c0607a');
    }
  }
  if (wi.kind === 'ember') for (let i = 0; i < 4; i++) { const f = (t * 0.4 + i * 0.27) % 1; dot(c, wi.x + 4 + hash2(i, 5, 3) * (wi.w - 8), wi.y + wi.h * 0.82 - f * wi.h * 0.5, f < 0.5 ? '#ffb04a' : '#d8501c'); }
}

// ---- fire -----------------------------------------------------------------------------------------
const LAND: Record<string, { sx: number; sy: number; sun: string; halo: string; cloud: string; m1: string; m2: string; tree: string; lit: boolean }> = {
  dawn: { sx: 0.3, sy: 0.62, sun: '#fff0b0', halo: '#ffc890', cloud: '#f0a8a0', m1: '#7a6a96', m2: '#52487a', tree: '#2a2a48', lit: true },
  day: { sx: 0.72, sy: 0.22, sun: '#fffbe0', halo: '#e8f2d0', cloud: '#ffffff', m1: '#6a90b0', m2: '#3e6a58', tree: '#244a34', lit: false },
  dusk: { sx: 0.7, sy: 0.58, sun: '#ffd98a', halo: '#e8935a', cloud: '#dc7078', m1: '#59386a', m2: '#34244e', tree: '#150f24', lit: true },
  night: { sx: 0.68, sy: 0.3, sun: '#eae4cc', halo: '#2b3a66', cloud: '#2a3c68', m1: '#1c2a4c', m2: '#121c38', tree: '#0a1020', lit: true },
};
const FLAME = [['#b8231c', 1], ['#f0641e', 0.8], ['#ffb42e', 0.58], ['#fff0a0', 0.32]] as const;
export function flames(c: Ctx, cx: number, by: number, w: number, h: number, t: number, seed = 0): void {
  const n = Math.max(3, Math.round(w / 6));
  for (const [col, k] of FLAME) {
    for (let i = 0; i < n; i++) {
      const mid = 1 - Math.abs(i - (n - 1) / 2) / n;
      const bx = cx + (i - (n - 1) / 2) * (w / n);
      const hh = h * k * (0.5 + 0.5 * mid) * (0.72 + 0.28 * Math.sin(t * 9 + i * 1.9 + seed) + 0.12 * Math.sin(t * 19 + i * 3.1 + seed));
      const sw = Math.sin(t * 5 + i * 1.3 + seed) * 2.2 * k;
      const ww = (w / n) * 0.95 * k + 1;
      poly(c, [bx - ww, by, bx - ww * 0.85, by - hh * 0.45, bx + sw, by - hh, bx + ww * 0.85, by - hh * 0.45, bx + ww, by], col);
    }
  }
}
export function embers(c: Ctx, t: number, cx: number, cy: number, n: number, spread: number, rise: number, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const sp = 0.18 + hash2(i, 1, seed) * 0.3;
    const ph = (t * sp + hash2(i, 2, seed)) % 1;
    const x = cx + (hash2(i, 3, seed) - 0.5) * spread + Math.sin(t * 2.2 + i * 1.7) * 3 * ph;
    const y = cy - ph * rise * (0.6 + 0.6 * hash2(i, 4, seed));
    dot(c, x, y, ph < 0.3 ? '#fff0a0' : ph < 0.65 ? '#ffa030' : '#d8501c');
  }
}

// ---- props ----------------------------------------------------------------------------------------
export function drawLantern(c: Ctx, x: number, y: number, hang = 9): void {
  R(c, x, y - hang, 1, hang, '#2c2a2e');
  R(c, x - 3, y, 7, 2, '#b57a30'); R(c, x - 3, y + 2, 7, 9, '#2a1a14');
  R(c, x - 2, y + 3, 5, 7, '#7a4a1c'); R(c, x - 3, y + 11, 7, 2, '#b57a30'); R(c, x - 1, y - 2, 3, 2, '#b57a30');
}
export function lanternGlow(c: Ctx, x: number, y: number, t: number): void {
  const f = 0.8 + 0.2 * Math.sin(t * 9 + x);
  R(c, x - 2, y + 3, 5, 7, f > 0.88 ? '#fff0b0' : '#ffd27a');
  R(c, x, y + 3, 1, 7, '#c8742a');
}

export function banner(c: Ctx, x: number, y: number, w: number, h: number, main: string, trim: string, emblem: 'hammer' | 'wing' | 'lotus' | 'flame' | 'none' = 'hammer'): void {
  R(c, x - 3, y - 3, w + 6, 3, '#b57a30'); R(c, x - 3, y - 3, w + 6, 1, '#e0a850');
  dot(c, x - 4, y - 2, '#b57a30'); dot(c, x + w + 3, y - 2, '#b57a30');
  const cut = Math.round(w * 0.5);
  bevel(c, [x, y, x + w, y, x + w, y + h, x + w / 2, y + h - cut * 0.55, x, y + h], main, shade(main, 1.25), shade(main, 0.62), '#1a0f12');
  R(c, x + 2, y + 2, w - 4, 1, trim); R(c, x + 2, y + 3, 1, h - cut, shade(main, 1.2));
  R(c, x + w - 3, y + 3, 1, h - cut - 2, shade(main, 0.6));
  const cx = Math.round(x + w / 2), ey = y + Math.round(h * 0.35);
  if (emblem === 'hammer') { R(c, cx - 1, ey - 2, 2, 12, trim); R(c, cx - 4, ey - 3, 8, 5, trim); R(c, cx - 3, ey - 2, 6, 1, shade(trim, 1.3)); }
  else if (emblem === 'wing') { poly(c, [cx - 5, ey + 6, cx - 3, ey, cx + 1, ey - 3, cx + 5, ey - 2, cx + 1, ey + 1, cx + 4, ey + 3, cx, ey + 4, cx + 2, ey + 8], trim); }
  else if (emblem === 'lotus') { for (const d of [-4, 0, 4]) poly(c, [cx + d - 2, ey + 7, cx + d, ey - 1 - (d === 0 ? 3 : 0), cx + d + 2, ey + 7], trim); R(c, cx - 5, ey + 7, 10, 1, shade(trim, 0.8)); }
  else if (emblem === 'flame') { poly(c, [cx - 4, ey + 8, cx - 3, ey + 1, cx, ey - 5, cx + 1, ey, cx + 4, ey + 2, cx + 3, ey + 8], trim); }
}

export interface RackInfo { slots: number }
export function weaponRack(c: Ctx, x: number, y: number, w: number, h: number, seed: number): void {
  const rr = rng(seed);
  R(c, x, y + 3, 3, h - 3, WOODD); R(c, x + w - 3, y + 3, 3, h - 3, WOODD);
  const n = Math.max(2, Math.floor((w - 6) / 11));
  for (let i = 0; i < n; i++) {
    const wx = x + 6 + i * ((w - 12) / Math.max(1, n - 1)), kind = Math.floor(rr() * 5), top = y + 6 + Math.floor(rr() * 6);
    if (kind === 0) { R(c, wx - 1, top, 3, h * 0.55, '#c3cbd8'); R(c, wx - 1, top, 1, h * 0.55, '#f0f4fa'); poly(c, [wx - 1, top, wx + 0.5, top - 5, wx + 2, top], '#c3cbd8'); R(c, wx - 4, top + h * 0.55, 9, 2, '#dd9f48'); R(c, wx - 1, top + h * 0.55 + 2, 3, 8, '#5a2e1c'); dot(c, wx, top + h * 0.55 + 10, '#dd9f48'); }
    else if (kind === 1) { R(c, wx, top + 4, 2, h - 12, WOODL); poly(c, [wx + 2, top + 4, wx + 10, top + 1, wx + 10, top + 15, wx + 2, top + 12], '#aeb7c6'); poly(c, [wx + 2, top + 4, wx + 10, top + 1, wx + 10, top + 4, wx + 2, top + 7], '#e4e9f2'); R(c, wx - 1, top + 2, 4, 3, '#7b8498'); }
    else if (kind === 2) { R(c, wx, top - 4, 2, h - 6, '#6a4528'); poly(c, [wx - 2, top - 4, wx + 1, top - 12, wx + 4, top - 4], '#c3cbd8'); R(c, wx - 1, top - 4, 4, 1, '#dd9f48'); }
    else if (kind === 3) { R(c, wx, top + 2, 2, h - 10, '#6a4528'); R(c, wx - 3, top - 2, 8, 7, '#7b8498'); R(c, wx - 3, top - 2, 8, 1, '#c0c7d4'); dot(c, wx - 3, top + 1, '#4a5266'); dot(c, wx + 4, top + 1, '#4a5266'); }
    else { c.fillStyle = '#6a4528'; for (let k = 0; k < h - 12; k++) c.fillRect(wx + Math.round(Math.sin(k / (h - 12) * 3.14) * 4), top + k, 1, 1); line(c, wx, top, wx, top + h - 12, '#d8c090'); }
  }
  for (const ry of [y + h * 0.42, y + h - 5]) { R(c, x - 2, ry, w + 4, 4, WOOD); R(c, x - 2, ry, w + 4, 1, WOODL); R(c, x - 2, ry + 3, w + 4, 1, WOODD); }
}

export function dummy(c: Ctx, x: number, base: number, scale = 1): void {
  const s = scale;
  contact(c, x, base + 1, 14 * s);
  R(c, x - 11 * s, base - 3, 22 * s, 5, '#3a2416'); R(c, x - 11 * s, base - 3, 22 * s, 1, WOODL);
  R(c, x - 3, base - 46 * s, 6, 44 * s, '#8a5a30'); R(c, x - 3, base - 46 * s, 2, 44 * s, '#a8733f'); R(c, x + 1, base - 46 * s, 2, 44 * s, '#6a4524');
  const ay = base - 36 * s;
  R(c, x - 12 * s, ay, 24 * s, 4, '#8a5a30'); R(c, x - 12 * s, ay, 24 * s, 1, '#a8733f');
  for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) R(c, x + sg * (12 + i * 0.8) * s - 1, ay - 2 + i * 2, 2, 2, '#d6b25a');
  ell(c, x, base - 27 * s, 7.5 * s, 10 * s, '#4a3018'); ell(c, x, base - 27 * s, 6.6 * s, 9 * s, '#8a5a30');
  for (const [r, col] of [[5.4, '#e8dcc0'], [4, '#b43a3a'], [2.6, '#e8dcc0'], [1.3, '#b43a3a']] as const) ell(c, x, base - 27 * s, r * s, r * 1.3 * s, col);
  ell(c, x, base - 50 * s, 5.6 * s, 5.6 * s, '#9a7a44'); ell(c, x + 1, base - 51 * s, 3 * s, 3 * s, '#d8b97a');
  R(c, x - 3, base - 51 * s, 2, 1, '#3a2416'); R(c, x + 1, base - 51 * s, 2, 1, '#3a2416'); R(c, x - 5 * s, base - 47 * s, 10 * s, 2, '#6a2a2a');
  R(c, x - 8 * s, base - 22 * s, 2, 1, '#3a2416'); R(c, x + 5 * s, base - 30 * s, 3, 1, '#3a2416');
  dot(c, x + 6, base - 34 * s, '#d6b25a'); dot(c, x - 7, base - 20 * s, '#d6b25a');
}

export function rug(c: Ctx, cx: number, cy: number, rx: number, ry: number, seed: number, col = '#a53a3c', trim = '#dca64a'): void {
  const x0 = cx - rx, x1 = cx + rx, sk = rx * 0.12;
  poly(c, [x0 + sk, cy - ry, x1 - sk, cy - ry, x1, cy + ry, x0, cy + ry], shade(col, 0.55));
  poly(c, [x0 + sk + 2, cy - ry + 2, x1 - sk - 2, cy - ry + 2, x1 - 2, cy + ry - 2, x0 + 2, cy + ry - 2], col);
  poly(c, [x0 + sk + 6, cy - ry + 5, x1 - sk - 6, cy - ry + 5, x1 - 6, cy + ry - 5, x0 + 6, cy + ry - 5], shade(col, 0.72));
  const n = Math.round(rx / 7);
  for (let i = 0; i < n; i++) {
    const dx = x0 + rx * 0.22 + (i * rx * 1.56) / n, wob = hash2(i, 1, seed) > 0.8 ? 1 : 0;
    poly(c, [dx, cy, dx + 3, cy - 3 - wob, dx + 6, cy, dx + 3, cy + 3 + wob], trim);
    dot(c, dx + 3, cy, shade(col, 0.6));
  }
  for (let x = x0 + sk; x < x1 - sk; x += 3) { dot(c, x, cy - ry - 1, '#d8c090'); }
  for (let x = x0; x < x1; x += 3) { dot(c, x, cy + ry + 1, '#d8c090'); }
  for (let i = 0; i < 14; i++) dot(c, x0 + 6 + hash2(i, 2, seed) * (rx * 2 - 12), cy - ry + 3 + hash2(i, 3, seed) * (ry * 2 - 6), shade(col, 0.84));
}

export function cot(c: Ctx, x: number, y: number, w: number, seed: number): void {
  // x,y = top-left of the frame; side view, head at left
  const h = 22;
  contact(c, x + w / 2, y + h, w / 2 + 5, 3);
  R(c, x, y + 8, 4, h - 8, WOODD); R(c, x + w - 4, y + 8, 4, h - 8, WOODD);
  R(c, x + 4, y + 16, w - 8, 3, shade(WOOD, 0.7));
  R(c, x - 1, y + 10, w + 2, 6, WOOD); R(c, x - 1, y + 10, w + 2, 1, WOODL); R(c, x - 1, y + 15, w + 2, 1, WOODD);
  R(c, x - 3, y, 3, h - 4, WOOD); R(c, x - 3, y, 3, 1, WOODL);
  R(c, x, y + 5, w, 6, '#c9b070'); R(c, x, y + 5, w, 1, '#e0cc90');
  for (let i = 0; i < 12; i++) R(c, x + 2 + hash2(i, 1, seed) * (w - 6), y + 6 + hash2(i, 2, seed) * 4, 3, 1, '#a08a50');
  poly(c, [x + w * 0.28, y + 3, x + w, y + 5, x + w, y + 12, x + w * 0.3, y + 12], '#8e2433');
  R(c, x + w * 0.28, y + 3, w * 0.72, 1, '#b64656'); R(c, x + w * 0.5, y + 5, 2, 7, '#d9a64a'); R(c, x + w * 0.54, y + 5, 1, 7, '#6c1a28');
  ell(c, x + 7, y + 3, 7, 3.4, '#e8dcc0'); ell(c, x + 7, y + 2.4, 6, 2, '#f6eedc');
}

export function plant(c: Ctx, x: number, y: number, seed: number): void {
  contact(c, x + 5.5, y + 9, 9);
  R(c, x, y, 11, 9, '#8a4a2c'); R(c, x, y, 11, 2, '#b0683c'); R(c, x + 1, y + 8, 9, 1, '#5a2e1a');
  for (let i = 0; i < 7; i++) ell(c, x + 5.5 + (i - 3) * 2.4, y - 5 - hash2(i, 1, seed) * 7 + Math.abs(i - 3) * 0.9, 2, 5, i % 2 ? '#4f9a50' : '#37783f');
}
export function barrel(c: Ctx, x: number, y: number, w: number, h: number): void {
  contact(c, x + w / 2, y + h, w / 2 + 3);
  R(c, x, y, w, h, WOOD);
  for (let i = 1; i < w; i += 3) R(c, x + i, y, 1, h, shade(WOOD, i % 2 ? 0.85 : 1.1));
  R(c, x, y, w, 2, '#3a3a40'); R(c, x, y + h - 3, w, 2, '#3a3a40'); R(c, x, y + h / 2 - 1, w, 2, '#3a3a40');
  ell(c, x + w / 2, y, w / 2, 2.2, shade(WOODL, 1.1)); ell(c, x + w / 2, y, w / 2 - 2, 1.2, shade(WOOD, 0.8));
}
export function stool(c: Ctx, x: number, y: number): void {
  contact(c, x, y + 11, 8);
  R(c, x - 6, y, 12, 3, WOODL); R(c, x - 6, y, 12, 1, shade(WOODL, 1.2)); R(c, x - 5, y + 3, 2, 8, WOODD); R(c, x + 3, y + 3, 2, 8, WOODD);
}

// ---- hearth stonework -----------------------------------------------------------------------------
export interface HearthShape { fireX: number; fireY: number; openW: number; openTop: number; baseY: number }
/** Chimney breast with an arched opening. cx = centre x, base = hearth floor y. */
export function hearthStone(c: Ctx, cx: number, base: number, wd: number, ht: number, seed: number, tone: string, big = false): HearthShape {
  const x0 = Math.round(cx - wd / 2), top = base - ht;
  stoneWall(c, x0, 0, x0 + wd, top + 4, seed + 1, shade(tone, 0.92), 10, 6);
  stoneWall(c, x0 - 6, top + 4, x0 + wd + 6, base, seed, tone, big ? 12 : 10, 6);
  R(c, x0 - 6, top + 4, 3, base - top - 4, 'rgba(0,0,0,0.3)');
  const my = top;
  R(c, x0 - 10, my, wd + 20, 7, WOOD); R(c, x0 - 10, my, wd + 20, 2, WOODL); R(c, x0 - 10, my + 7, wd + 20, 2, WOODD);
  for (let x = x0 - 8; x < x0 + wd + 8; x += 9) dot(c, x, my + 3, '#3a2414');
  const ow = Math.round(wd * (big ? 0.7 : 0.62)), ox = Math.round(cx - ow / 2), otop = my + 24;
  arch(c, ox - 3, otop - 3, ow + 6, base - 1, '#76646c');
  arch(c, ox - 1, otop - 1, ow + 2, base - 1, '#a0909a');
  arch(c, ox, otop, ow, base - 1, '#100608');
  ell(c, cx, base - 14, ow * 0.34, 16, '#2a1216');
  R(c, ox - 6, base - 4, ow + 12, 5, '#7a6a72'); R(c, ox - 6, base - 4, ow + 12, 1, '#b0a0aa');
  // logs and andirons
  R(c, ox + 3, base - 9, ow - 6, 4, '#3a2214'); R(c, ox + 3, base - 9, ow - 6, 1, '#5a3620');
  for (let i = 0; i < 2; i++) { R(c, ox + 5 + i * (ow - 18), base - 12 - i, 8, 4, '#4a2c18'); dot(c, ox + 6 + i * (ow - 18), base - 12 - i, '#8a5a30'); }
  R(c, ox + 1, base - 13, 2, 9, '#1c1a20'); R(c, ox + ow - 3, base - 13, 2, 9, '#1c1a20'); dot(c, ox + 1, base - 14, '#5a5a66'); dot(c, ox + ow - 2, base - 14, '#5a5a66');
  return { fireX: cx, fireY: base - 8, openW: ow, openTop: otop, baseY: base };
}

// ---- trophies and shelves -------------------------------------------------------------------------
export interface TrophyGlow { x: number; y: number; rgb: [number, number, number]; r: number }
export function drawTrophy(c: Ctx, id: string, x: number, y: number, glows: TrophyGlow[]): void {
  if (id === 'anvilheart-core') {
    R(c, x - 5, y - 3, 10, 3, '#4a4256'); R(c, x - 5, y - 3, 10, 1, '#6a6078'); R(c, x - 3, y - 4, 6, 1, '#2a2438');
    poly(c, [x, y - 15, x + 5, y - 9, x, y - 4, x - 5, y - 9], '#2d8e9a'); poly(c, [x, y - 13, x + 3, y - 9, x, y - 6, x - 3, y - 9], '#7af0e8'); dot(c, x, y - 9, '#ffffff'); dot(c, x + 1, y - 10, '#ffb860');
    glows.push({ x, y: y - 9, rgb: [0.3, 0.95, 0.9], r: 16 });
  } else if (id === 'anvilbreaker') {
    R(c, x - 1, y - 18, 2, 16, '#5a3a22'); R(c, x - 1, y - 18, 1, 16, '#7d5532');
    poly(c, [x - 7, y - 21, x + 7, y - 21, x + 6, y - 14, x - 6, y - 14], '#4a5160'); R(c, x - 7, y - 21, 14, 1, '#8a94a8'); R(c, x - 6, y - 15, 12, 1, '#2a2f3a');
    R(c, x - 2, y - 19, 4, 1, '#ff9a3a'); dot(c, x, y - 17, '#ffe08a'); R(c, x - 2, y - 3, 4, 1, '#b57a30');
    glows.push({ x, y: y - 18, rgb: [1, 0.55, 0.2], r: 10 });
  } else if (id === 'keepbanner') {
    R(c, x - 6, y - 19, 12, 1, '#b57a30');
    poly(c, [x - 5, y - 18, x + 5, y - 18, x + 5, y - 5, x, y - 8, x - 5, y - 5], '#8e2433'); R(c, x - 4, y - 17, 8, 1, '#e8b75a'); R(c, x - 1, y - 14, 2, 4, '#e8b75a'); dot(c, x, y - 15, '#fff0b0');
  } else {
    R(c, x - 3, y - 3, 6, 3, '#8a6a30'); R(c, x - 4, y - 9, 8, 6, '#c8a050'); R(c, x - 4, y - 9, 8, 1, '#f0d890'); R(c, x - 2, y - 8, 2, 3, '#f0d890');
  }
}
/** Shelf with slots; returns slot positions (x, y of item base). */
export function trophyShelf(c: Ctx, x: number, y: number, w: number, ids: string[], glows: TrophyGlow[], seed: number): { x: number; y: number }[] {
  R(c, x, y, w, 4, WOOD); R(c, x, y, w, 1, WOODL); R(c, x, y + 4, w, 1, WOODD);
  for (const bx of [x + 3, x + w - 6]) { poly(c, [bx, y + 4, bx + 3, y + 4, bx + 3, y + 9, bx, y + 5], WOODD); }
  const n = Math.max(3, Math.floor(w / 18));
  const slots: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) slots.push({ x: Math.round(x + (w * (i + 0.5)) / n), y });
  ids.slice(0, n).forEach((id, i) => drawTrophy(c, id, slots[i].x, slots[i].y, glows));
  void seed;
  return slots;
}

export function armourStand(c: Ctx, x: number, base: number): void {
  contact(c, x, base + 1, 13);
  const s = '#5a6578', sh = '#2f3647', hl = '#8793ad', br = '#dd9f48';
  R(c, x - 9, base - 2, 18, 3, WOODD); R(c, x - 9, base - 2, 18, 1, WOOD);
  R(c, x - 1, base - 44, 3, 42, WOOD);
  poly(c, [x - 8, base - 44, x + 8, base - 44, x + 7, base - 29, x + 3, base - 24, x - 3, base - 24, x - 7, base - 29], '#16110e');
  bevel(c, [x - 7, base - 43, x + 7, base - 43, x + 6, base - 30, x + 2, base - 25, x - 2, base - 25, x - 6, base - 30], s, hl, sh);
  R(c, x - 1, base - 41, 2, 14, shade(s, 0.7)); R(c, x - 6, base - 38, 12, 1, br);
  bevel(c, [x - 13, base - 45, x - 5, base - 46, x - 5, base - 38, x - 11, base - 36], shade(s, 1.1), hl, sh);
  bevel(c, [x + 5, base - 46, x + 13, base - 45, x + 11, base - 36, x + 5, base - 38], shade(s, 0.9), hl, sh);
  R(c, x - 12, base - 45, 7, 1, br); R(c, x + 5, base - 46, 7, 1, br);
  bevel(c, [x - 5, base - 25, x + 5, base - 25, x + 7, base - 15, x - 7, base - 15], '#3d4658', hl, sh);
  R(c, x - 7, base - 25, 14, 1, br); R(c, x - 5, base - 19, 10, 1, shade(s, 0.7));
  bevel(c, [x - 5, base - 56, x + 5, base - 56, x + 6, base - 47, x + 3, base - 44, x - 3, base - 44, x - 6, base - 47], s, hl, sh);
  R(c, x - 4, base - 51, 8, 2, '#0b0810'); R(c, x - 3, base - 51, 6, 1, '#ff7a2a'); R(c, x - 1, base - 56, 2, 6, '#8e2433');
  poly(c, [x - 1, base - 58, x + 2, base - 62, x + 5, base - 56, x + 2, base - 57], '#c0392b');
}
export function ringMat(c: Ctx, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  // Compressed ellipses put the mat in the same floor plane as the hero's shadow.
  ell(c, cx, cy + 2, rx + 1, ry, '#302325');
  ell(c, cx, cy, rx, ry, '#623b36');
  ell(c, cx, cy - 1, rx - 2, ry - 1, '#a67149');
  ell(c, cx, cy - 1, rx - 6, ry - 3, '#603a38');
  ell(c, cx, cy - 1, rx - 8, ry - 4, '#78504b');

  // Broken parallel wefts and yarn binding give the cloth a grain at 2×.
  for (let row = -ry + 6; row < ry - 5; row += 3) {
    const span = (rx - 11) * Math.sqrt(1 - (row / (ry - 4)) ** 2);
    for (let x = -span; x < span - 4; x += 7) {
      const stitch = hash2(x, row, seed);
      R(c, cx + x, cy + row - 1, stitch > 0.65 ? 4 : 2, 1, '#876255');
    }
  }
  for (let i = 0; i < 36; i++) {
    const angle = i * Math.PI / 18;
    const x = cx + Math.cos(angle) * (rx - 4);
    const y = cy - 1 + Math.sin(angle) * (ry - 2);
    line(c, x - 1, y + 1, x + 1, y, '#d2a66c');
  }

  // A pair of woven stance marks face each other across the sparring circle.
  for (const side of [-1, 1]) {
    const heel = cx + side * rx * 0.53;
    const toe = heel - side * 8;
    poly(c, [heel, cy - 4, toe, cy - 1, heel, cy + 2,
      heel + side * 4, cy + 2, toe + side * 5, cy - 1, heel + side * 4, cy - 4], '#d2a66c');
    line(c, heel + side * 6, cy - 3, heel + side * 9, cy - 3, '#b98761');
    line(c, heel + side * 6, cy + 1, heel + side * 9, cy + 1, '#b98761');
  }
  poly(c, [cx, cy - 4, cx + 8, cy - 1, cx, cy + 2, cx - 8, cy - 1], '#c39569');
  poly(c, [cx, cy - 2, cx + 3, cy - 1, cx, cy, cx - 3, cy - 1], '#603a38');
}

export function firewood(c: Ctx, x: number, y: number, rows = 3, seed = 0): void {
  contact(c, x + 14, y, 20, 3);
  // end-on stacked logs: x,y = bottom-left
  for (let r = 0; r < rows; r++) {
    const n = rows - r + 2;
    for (let i = 0; i < n; i++) {
      const lx = x + 4 + i * 8 + r * 4, ly = y - 3 - r * 6, v = hash2(i, r, seed);
      ell(c, lx, ly, 4.4, 3.4, '#241810');
      ell(c, lx, ly, 3.6, 2.8, shade('#6a4426', 0.8 + v * 0.5));
      ell(c, lx, ly, 2, 1.5, shade('#b8945a', 0.8 + v * 0.4)); dot(c, lx, ly, '#7a5a30');
    }
  }
}
export function sack(c: Ctx, x: number, y: number, seed = 0): void {
  contact(c, x, y, 9);
  poly(c, [x - 7, y, x - 8, y - 8, x - 4, y - 14, x - 2, y - 16, x + 2, y - 16, x + 4, y - 14, x + 8, y - 8, x + 7, y], '#16110e');
  poly(c, [x - 6, y - 1, x - 7, y - 8, x - 3, y - 13, x + 3, y - 13, x + 7, y - 8, x + 6, y - 1], '#a89060');
  poly(c, [x + 1, y - 1, x + 6, y - 1, x + 7, y - 8, x + 3, y - 13, x + 2, y - 10], '#8a7448');
  R(c, x - 3, y - 14, 7, 2, '#5a4a30'); R(c, x - 4, y - 13, 9, 1, '#d8c090'); dot(c, x - 3 + (hash2(1, 1, seed) * 4 | 0), y - 6, '#7a6840');
}
export function bucket(c: Ctx, x: number, y: number): void {
  contact(c, x, y, 7);
  R(c, x - 5, y - 9, 11, 9, '#16110e'); R(c, x - 4, y - 8, 9, 8, WOOD); R(c, x - 4, y - 8, 9, 1, WOODL);
  for (let i = -3; i < 5; i += 3) R(c, x + i, y - 8, 1, 8, WOODD);
  R(c, x - 4, y - 6, 9, 1, '#3a3a42'); R(c, x - 4, y - 2, 9, 1, '#3a3a42'); R(c, x - 3, y - 9, 7, 1, '#4a8aa8');
}
