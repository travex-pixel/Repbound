// Pixel-art drawing helpers for the environment and boss painters.
// Everything is crisp: shapes are filled by scanline with fillRect, never anti-aliased paths.
export type Ctx = CanvasRenderingContext2D;
export type RGB = [number, number, number];

/** Ordered 4x4 Bayer thresholds in (0,1). */
export const BAYER4: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number): number => BAYER4[((y & 3) << 2) | (x & 3)];

/** Deterministic integer-coordinate hash in [0,1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** mulberry32 seeded generator. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---- colour -------------------------------------------------------------------------------------
const parsed = new Map<string, RGB>();
export function parse(hex: string): RGB {
  let v = parsed.get(hex);
  if (!v) {
    v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    parsed.set(hex, v);
  }
  return v;
}
const h2 = (n: number): string => {
  const v = n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
  return (v < 16 ? '0' : '') + v.toString(16);
};
export const toHex = (c: RGB): string => '#' + h2(c[0]) + h2(c[1]) + h2(c[2]);

const shadeCache = new Map<string, string>();
/** Multiply a colour by f (f < 1 darkens, > 1 brightens, clamped). Quantised to 1/40 for caching. */
export function shade(hex: string, f: number): string {
  const q = Math.round(f * 40);
  const k = hex + q;
  let v = shadeCache.get(k);
  if (!v) {
    const c = parse(hex);
    const g = q / 40;
    v = toHex([c[0] * g, c[1] * g, c[2] * g]);
    shadeCache.set(k, v);
  }
  return v;
}
const mixCache = new Map<string, string>();
export function mix(a: string, b: string, t: number): string {
  const q = Math.round(t * 32);
  const k = a + b + q;
  let v = mixCache.get(k);
  if (!v) {
    const p = parse(a), s = parse(b), u = q / 32;
    v = toHex([p[0] + (s[0] - p[0]) * u, p[1] + (s[1] - p[1]) * u, p[2] + (s[2] - p[2]) * u]);
    mixCache.set(k, v);
  }
  return v;
}
/** Snap each channel to `steps` levels. */
export function quantise(hex: string, steps: number): string {
  const c = parse(hex);
  const q = (v: number) => (Math.round((v / 255) * (steps - 1)) / (steps - 1)) * 255;
  return toHex([q(c[0]), q(c[1]), q(c[2])]);
}

// ---- primitives ---------------------------------------------------------------------------------
export function R(c: Ctx, x: number, y: number, w: number, h: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function dot(c: Ctx, x: number, y: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), 1, 1);
}
/** Spans of a polygon per pixel row: returns {y0, rows}, rows[i] = [x0,x1,x0,x1,...] (x1 exclusive). */
export function spans(pts: number[]): { y0: number; rows: number[][] } {
  let minY = Infinity, maxY = -Infinity;
  for (let i = 1; i < pts.length; i += 2) {
    if (pts[i] < minY) minY = pts[i];
    if (pts[i] > maxY) maxY = pts[i];
  }
  const y0 = Math.ceil(minY - 0.5), y1 = Math.ceil(maxY - 0.5);
  const rows: number[][] = [];
  const n = pts.length / 2;
  for (let y = y0; y < y1; y++) {
    const sy = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ay = pts[i * 2 + 1], by = pts[j * 2 + 1];
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
        const ax = pts[i * 2], bx = pts[j * 2];
        xs.push(ax + ((sy - ay) * (bx - ax)) / (by - ay));
      }
    }
    xs.sort((p, q) => p - q);
    const row: number[] = [];
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.round(xs[k]), b = Math.round(xs[k + 1]);
      if (b > a) row.push(a, b);
    }
    rows.push(row);
  }
  return { y0, rows };
}
export function poly(c: Ctx, pts: number[], col: string): void {
  const s = spans(pts);
  c.fillStyle = col;
  for (let i = 0; i < s.rows.length; i++) {
    const r = s.rows[i];
    for (let k = 0; k < r.length; k += 2) c.fillRect(r[k], s.y0 + i, r[k + 1] - r[k], 1);
  }
}
export function ell(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string): void {
  c.fillStyle = col;
  const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
  for (let y = y0; y < y1; y++) {
    const u = (y + 0.5 - cy) / ry;
    if (u <= -1 || u >= 1) continue;
    const dx = rx * Math.sqrt(1 - u * u);
    const a = Math.round(cx - dx), b = Math.round(cx + dx);
    if (b > a) c.fillRect(a, y, b - a, 1);
  }
}
/** Arch: rectangle with a semicircular (elliptical) top. top = y of the crown, bottom = y of the sill. */
export function archRows(x: number, top: number, w: number, bottom: number, fn: (y: number, x0: number, x1: number) => void): void {
  const r = w / 2;
  for (let y = Math.round(top); y < Math.round(bottom); y++) {
    let hw = r;
    const d = top + r - (y + 0.5);
    if (d > 0) hw = Math.sqrt(Math.max(0, r * r - d * d));
    const a = Math.round(x + r - hw), b = Math.round(x + r + hw);
    if (b > a) fn(y, a, b);
  }
}
export function arch(c: Ctx, x: number, top: number, w: number, bottom: number, col: string): void {
  c.fillStyle = col;
  archRows(x, top, w, bottom, (y, a, b) => c.fillRect(a, y, b - a, 1));
}
export const inArch = (px: number, py: number, x: number, top: number, w: number, bottom: number): boolean => {
  if (py < top || py >= bottom || px < x || px >= x + w) return false;
  const r = w / 2, d = top + r - py;
  if (d <= 0) return true;
  return Math.abs(px + 0.5 - (x + r)) <= Math.sqrt(Math.max(0, r * r - d * d));
};
export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string): void {
  c.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (let n = 0; n < 4000; n++) {
    c.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
/** Vertical gradient through a palette using Bayer dither. */
export function vgrad(c: Ctx, x: number, y: number, w: number, h: number, pal: string[]): void {
  const n = pal.length - 1;
  for (let j = 0; j < h; j++) {
    const f = (j / Math.max(1, h - 1)) * n;
    const i = Math.min(n - 1, Math.floor(f)), fr = f - i;
    let runStart = 0, runCol = '';
    for (let i2 = 0; i2 <= w; i2++) {
      const col = i2 < w ? (bayer(x + i2, y + j) < fr ? pal[i + 1] : pal[i]) : '';
      if (col !== runCol) {
        if (runCol) { c.fillStyle = runCol; c.fillRect(x + runStart, y + j, i2 - runStart, 1); }
        runStart = i2; runCol = col;
      }
    }
  }
}

/** Bevelled, ink-outlined polygon: 1 px ink ring, highlight on the top-left edge, shadow bottom-right. */
export function bevel(c: Ctx, pts: number[], fill: string, hi: string, lo: string, ink: string | null = '#16110e'): void {
  const s = spans(pts);
  const n = s.rows.length;
  if (ink) {
    c.fillStyle = ink;
    for (let i = -1; i <= n; i++) {
      const y = s.y0 + i;
      for (const j of [i - 1, i, i + 1]) {
        if (j < 0 || j >= n) continue;
        const r = s.rows[j];
        for (let k = 0; k < r.length; k += 2) {
          if (j === i) c.fillRect(r[k] - 1, y, r[k + 1] - r[k] + 2, 1);
          else c.fillRect(r[k], y, r[k + 1] - r[k], 1);
        }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const r = s.rows[i], y = s.y0 + i;
    for (let k = 0; k < r.length; k += 2) {
      const a = r[k], b = r[k + 1], w = b - a;
      const top = i === 0 || !coversRow(s.rows[i - 1], a, b), bot = i === n - 1 || !coversRow(s.rows[i + 1], a, b);
      c.fillStyle = top ? hi : bot ? lo : fill;
      c.fillRect(a, y, w, 1);
      if (!top && !bot) {
        if (w > 2) { c.fillStyle = hi; c.fillRect(a, y, 1, 1); c.fillStyle = lo; c.fillRect(b - 1, y, 1, 1); }
      } else if (w > 2) { c.fillStyle = top ? fill : lo; c.fillRect(top ? b - 1 : a, y, 1, 1); }
    }
  }
}
function coversRow(row: number[], a: number, b: number): boolean {
  for (let k = 0; k < row.length; k += 2) if (row[k] <= a + 1 && row[k + 1] >= b - 1) return true;
  return false;
}
/** Transform a flat point list: rotate by rot around (0,0), scale, then translate. */
export function xf(pts: number[], ox: number, oy: number, rot = 0, sx = 1, sy = 1): number[] {
  const co = Math.cos(rot), si = Math.sin(rot);
  const out = new Array<number>(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] * sx, y = pts[i + 1] * sy;
    out[i] = ox + x * co - y * si;
    out[i + 1] = oy + x * si + y * co;
  }
  return out;
}
export interface Layer { canvas: HTMLCanvasElement; ctx: Ctx }
/** Offscreen layer when a DOM exists; null in node (tests), where painters draw straight to the target. */
export function makeLayer(w: number, h: number): Layer | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}
