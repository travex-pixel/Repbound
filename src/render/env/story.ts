// Environmental storytelling and surface-variation helpers: signs that a hero lives and trains here.
import { bayer, dot, ell, hash2, line, poly, R, shade, type Ctx } from './px';
const WOOD = '#5a3a22', WOODD = '#2f1e12', WOODL = '#7d5532';

/** Soft contact shadow under a prop (dark core, dithered rim). */
export function contact(c: Ctx, x: number, y: number, rx: number, ry = 2.6): void {
  ell(c, x, y, rx + 2, ry + 1, 'rgba(8,4,10,0.28)');
  ell(c, x, y, rx, ry, 'rgba(8,4,10,0.42)');
  ell(c, x, y, rx * 0.6, ry * 0.6, 'rgba(8,4,10,0.35)');
}

function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c2 = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
}
/** Low-frequency dithered wash (stains, soot, damp, wear): paints `col` where noise exceeds thresh. */
export function noiseWash(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, col: string, thresh = 0.55, scale = 16, strength = 1): void {
  c.fillStyle = col;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const n = vnoise(x / scale, y / (scale * 0.8), seed) * 0.7 + vnoise(x / (scale * 0.4), y / (scale * 0.35), seed + 5) * 0.3;
      if (n > thresh && bayer(x, y) < (n - thresh) * 3.2 * strength) c.fillRect(x, y, 1, 1);
    }
  }
}
/** Dithered elliptical patch with soft edge: worn floor, soot, dirt, light stains. */
export function ditherEll(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, density = 1): void {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d < 1 && bayer(x, y) < (1 - d) * 1.4 * density) c.fillRect(x, y, 1, 1);
    }
  }
}
/** Vertical dark gradient (soot above a hearth, ceiling dark). */
export function sootGrad(c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string, up = true): void {
  c.fillStyle = col;
  for (let y = y0; y < y1; y++) {
    const u = up ? 1 - (y - y0) / (y1 - y0) : (y - y0) / (y1 - y0);
    for (let x = x0; x < x1; x++) if (bayer(x, y) < u * u * 0.9) c.fillRect(x, y, 1, 1);
  }
}

/** Chalk (or carved) tally marks: groups of four strokes struck through. */
export function tallies(c: Ctx, x: number, y: number, groups: number, col = '#d8d0bc', seed = 0): void {
  for (let g = 0; g < groups; g++) {
    const gx = x + (g % 3) * 11, gy = y + Math.floor(g / 3) * 9;
    for (let i = 0; i < 4; i++) R(c, gx + i * 2, gy + (hash2(g, i, seed) > 0.7 ? 1 : 0), 1, 6, shade(col, 0.8 + hash2(i, g, seed + 1) * 0.3));
    line(c, gx - 1, gy + 5, gx + 8, gy + 1, col);
  }
}
/** Pair of worn boots with a patch and scuffs; toes face right. */
export function boots(c: Ctx, x: number, y: number): void {
  contact(c, x + 1, y + 1, 11);
  for (const [dx, tilt] of [[0, 0], [10, 1]] as const) {
    const bx = x - 8 + dx;
    poly(c, [bx, y - 11 + tilt, bx + 5, y - 11 + tilt, bx + 6, y - 4, bx + 13, y - 3, bx + 13, y + 1, bx - 1, y + 1], '#16110e');
    poly(c, [bx + 1, y - 10 + tilt, bx + 4, y - 10 + tilt, bx + 5, y - 3, bx + 12, y - 2, bx + 12, y, bx, y], '#6a4426');
    R(c, bx + 1, y - 10 + tilt, 3, 1, '#8a5c34'); R(c, bx, y, 13, 1, '#2a1a10');
    R(c, bx + 2, y - 7, 2, 2, '#9a7a4a'); dot(c, bx + 2, y - 7, '#3a2616'); dot(c, bx + 3, y - 6, '#3a2616');
    dot(c, bx + 8, y - 2, '#4a2e1a'); dot(c, bx + 10, y - 1, '#8a5c34');
  }
}
/** Pinned letter with a wax seal, slightly crooked. */
export function letter(c: Ctx, x: number, y: number, seal = '#b43a3a'): void {
  poly(c, [x, y + 1, x + 11, y, x + 12, y + 14, x + 1, y + 15], '#16110e');
  poly(c, [x + 1, y + 1, x + 10, y + 1, x + 11, y + 13, x + 2, y + 14], '#f1e6d2');
  for (let i = 0; i < 4; i++) R(c, x + 2, y + 3 + i * 2, 7 - (i % 2) * 2, 1, '#8a7a5a');
  ell(c, x + 6, y + 12, 2, 1.6, seal); dot(c, x + 6, y + 6, '#c0a070'); dot(c, x + 6, y - 1, '#a0a0a8');
}
/** Hung map with a dotted route and a mark. */
export function mapSheet(c: Ctx, x: number, y: number, w: number, h: number, seed: number): void {
  R(c, x - 1, y - 1, w + 2, h + 2, '#16110e'); R(c, x, y, w, h, '#d8c498'); R(c, x, y, w, 1, '#ead8ae');
  for (let i = 0; i < w * h * 0.04; i++) dot(c, x + 1 + hash2(i, 1, seed) * (w - 2), y + 1 + hash2(i, 2, seed) * (h - 2), '#b8a478');
  for (let i = 0; i < 4; i++) poly(c, [x + 2 + i * (w / 4), y + h - 3, x + 5 + i * (w / 4), y + h - 8 - hash2(i, 3, seed) * 4, x + 8 + i * (w / 4), y + h - 3], '#8a7a5a');
  for (let i = 0; i < 9; i++) dot(c, x + 3 + (i * (w - 8)) / 9, y + 4 + Math.sin(i * 0.9 + seed) * 3 + i * (h / 14), '#8e2433');
  R(c, x + w - 6, y + 3, 3, 1, '#8e2433'); R(c, x + w - 5, y + 2, 1, 3, '#8e2433');
  dot(c, x + 2, y + 1, '#b57a30'); dot(c, x + w - 3, y + 1, '#b57a30');
}
/** Drying line with a scarf and a patched tunic; sway animates the cloth. */
export function clothesLine(c: Ctx, x0: number, y0: number, x1: number, y1: number, t: number): void {
  const n = 18;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 4;
    line(c, px, py, x, y, '#6a5a40'); px = x; py = y;
  }
  const at = (u: number): [number, number] => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 4];
  const [sx, sy] = at(0.3), sw = Math.sin(t * 1.6) * 1.5;
  poly(c, [sx - 3, sy, sx + 3, sy, sx + 3 + sw, sy + 14, sx + 4 + sw * 1.3, sy + 20, sx - 2 + sw, sy + 18, sx - 3 + sw * 0.6, sy + 10], '#8e1f1f');
  R(c, sx - 3, sy, 7, 2, '#c0392b'); R(c, sx - 1 + sw * 0.5, sy + 8, 3, 3, '#6a4a3a'); dot(c, sx - 1 + sw * 0.5, sy + 8, '#d8c090');
  const [tx, ty] = at(0.66), tw = Math.sin(t * 1.3 + 1) * 1.2;
  poly(c, [tx - 7, ty, tx + 7, ty, tx + 9 + tw, ty + 5, tx + 6, ty + 6, tx + 6 + tw, ty + 18, tx - 6 + tw, ty + 18, tx - 6, ty + 6, tx - 9 + tw, ty + 5], '#b9a176');
  R(c, tx - 7, ty, 14, 1, '#d8c498'); R(c, tx - 2 + tw * 0.4, ty + 7, 5, 5, '#6a5a8a'); R(c, tx - 2 + tw * 0.4, ty + 7, 5, 1, '#8a7aaa'); dot(c, tx - 2 + tw * 0.4, ty + 9, '#2a1a30');
  dot(c, tx + 2 + tw * 0.4, ty + 9, '#2a1a30'); R(c, tx - 5, ty + 15, 10, 1, '#8a7a5a');
  for (const [cx, cy] of [at(0.3), at(0.66)]) { R(c, cx - 1, cy - 1, 2, 3, WOODL); }
}
/** Crate table with a book, quill and candle. */
export function deskCrate(c: Ctx, x: number, y: number, w = 26): void {
  contact(c, x + w / 2, y + 1, w / 2 + 3);
  R(c, x, y - 14, w, 14, WOODD); R(c, x + 1, y - 13, w - 2, 12, WOOD);
  R(c, x + 1, y - 13, w - 2, 1, WOODL); R(c, x + 1, y - 7, w - 2, 1, WOODD); R(c, x + w / 2, y - 13, 1, 12, WOODD);
  R(c, x - 1, y - 16, w + 2, 3, WOODL); R(c, x - 1, y - 16, w + 2, 1, shade(WOODL, 1.2));
  R(c, x + 3, y - 20, 11, 4, '#7a2a2a'); R(c, x + 3, y - 20, 11, 1, '#a04a4a'); R(c, x + 4, y - 19, 9, 2, '#e8dcc0');
  line(c, x + 15, y - 17, x + 21, y - 24, '#d8d0c0'); dot(c, x + 21, y - 25, '#b43a3a');
  R(c, x + w - 8, y - 21, 4, 5, '#e8ddc4'); dot(c, x + w - 7, y - 22, '#ffd27a');
}
/** Hung bundle of practice swords (wood, bound). */
export function practiceBlades(c: Ctx, x: number, y: number, n = 4): void {
  for (let i = 0; i < n; i++) {
    const bx = x + i * 5;
    R(c, bx, y, 3, 28, '#16110e'); R(c, bx + 1, y + 1, 1, 26, shade('#b8945a', 0.8 + hash2(i, 1, 4) * 0.4)); R(c, bx - 1, y + 20, 5, 2, '#5a3a22'); R(c, bx + 1, y + 22, 1, 6, '#3a2616');
  }
}
export function wornPatch(c: Ctx, x: number, y: number, w: number, h: number, col: string): void {
  R(c, x, y, w, h, col); R(c, x, y, w, 1, shade(col, 1.2));
  for (let i = 0; i < w; i += 2) { dot(c, x + i, y, '#2a1a10'); dot(c, x + i, y + h - 1, '#2a1a10'); }
}
export function tin(c: Ctx, x: number, y: number): void {
  R(c, x, y - 4, 4, 4, '#16110e'); R(c, x + 1, y - 3, 2, 3, '#aeb7c6'); dot(c, x + 1, y - 3, '#e4e9f2'); dot(c, x + 4, y - 3, '#aeb7c6');
}
