// Allocation-free shape helpers for the body painters: a scratch polygon, profile-driven limb outlines (one table per
// frame and limb, interpolated by size) and the definition-line drawing helpers. Painters run synchronously, so the
// module-level scratch buffers are safe as long as one painter finishes with a polygon before the next one starts.
import { mix } from '../../engine/math';
import { INK, type Skin } from '../palettes';
import { farTone } from './util';

export class Poly {
  readonly xs = new Float32Array(96);
  readonly ys = new Float32Array(96);
  n = 0;
  reset(): Poly { this.n = 0; return this; }
  add(x: number, y: number): void { this.xs[this.n] = x; this.ys[this.n] = y; this.n++; }
}
/** Scratch polygon shared by the body painters. */
export const poly = new Poly();

export function pathP(ctx: CanvasRenderingContext2D, p: Poly): void {
  ctx.beginPath();
  ctx.moveTo(p.xs[0], p.ys[0]);
  for (let i = 1; i < p.n; i++) ctx.lineTo(p.xs[i], p.ys[i]);
  ctx.closePath();
}

/** cel() for a scratch polygon: base fill, a shadow cut on the left (fraction k of its width), 1 px ink outline. */
export function celP(ctx: CanvasRenderingContext2D, p: Poly, col: string, shd: string | null, ol: string | null = INK, k = 0.4): void {
  pathP(ctx, p);
  ctx.fillStyle = col;
  ctx.fill();
  if (shd) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < p.n; i++) { const x = p.xs[i], y = p.ys[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    ctx.save();
    pathP(ctx, p);
    ctx.clip();
    const xs = x0 + (x1 - x0) * k;
    ctx.fillStyle = shd;
    ctx.beginPath();
    ctx.moveTo(x0 - 1, y0 - 1); ctx.lineTo(xs + 1.5, y0 - 1); ctx.lineTo(xs - 1.5, y1 + 1); ctx.lineTo(x0 - 1, y1 + 1);
    ctx.fill();
    ctx.restore();
  }
  if (ol) {
    pathP(ctx, p);
    ctx.strokeStyle = ol;
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// ------------------------------------------------------------------------------------------------ limb profiles

/**
 * A limb outline along its length. `t` are stations (0 top .. 1 bottom); lb/lf and hb/hf are the back (-x) and front (+x)
 * half widths there as fractions of the limb's full width, at size 0 (l) and size 1 (h). The widest station sums to 1.
 */
export interface Prof {
  readonly t: readonly number[];
  readonly lb: readonly number[]; readonly lf: readonly number[];
  readonly hb: readonly number[]; readonly hf: readonly number[];
}

/** Back (-x) half width, in px, of a limb of full width w at fraction t along it. */
export function backAt(P: Prof, s: number, w: number, t: number): number { return edge(P, P.lb, P.hb, s, w, t); }
export function frontAt(P: Prof, s: number, w: number, t: number): number { return edge(P, P.lf, P.hf, s, w, t); }

function edge(P: Prof, l: readonly number[], h: readonly number[], s: number, w: number, t: number): number {
  const ts = P.t;
  const n = ts.length;
  let i = 0;
  while (i < n - 2 && t > ts[i + 1]) i++;
  const u = Math.min(1, Math.max(0, (t - ts[i]) / (ts[i + 1] - ts[i])));
  const a = l[i] + (h[i] - l[i]) * s, b = l[i + 1] + (h[i + 1] - l[i + 1]) * s;
  return (a + (b - a) * u) * w;
}

/**
 * Closed outline of the limb between fractions t0 and t1 (hanging down +y, `len` long), `pad` px wider on each side
 * (clothing). The bottom corners are chamfered like the old limb shape.
 */
export function tubeP(p: Poly, len: number, P: Prof, s: number, w: number, t0 = 0, t1 = 1, pad = 0): Poly {
  p.reset();
  const ts = P.t;
  // front edge down, then the back edge up
  p.add(frontAt(P, s, w, t0) + pad, t0 * len);
  for (let i = 0; i < ts.length; i++) if (ts[i] > t0 + 1e-6 && ts[i] < t1 - 1e-6) p.add(frontAt(P, s, w, ts[i]) + pad, ts[i] * len);
  const yb = t1 * len;
  const ff = frontAt(P, s, w, t1) + pad, bb = backAt(P, s, w, t1) + pad;
  if (t1 >= 0.999) {
    p.add(ff, yb - 0.6); p.add(ff - 0.7, yb); p.add(-bb + 0.7, yb); p.add(-bb, yb - 0.6);
  } else {
    p.add(ff, yb); p.add(-bb, yb);
  }
  for (let i = ts.length - 1; i >= 0; i--) if (ts[i] > t0 + 1e-6 && ts[i] < t1 - 1e-6) p.add(-(backAt(P, s, w, ts[i]) + pad), ts[i] * len);
  p.add(-(backAt(P, s, w, t0) + pad), t0 * len);
  return p;
}

// Male limbs: a straight tube at size 0; at size 1 a biceps peak on the front, a triceps mass behind, a forearm flare at the
// elbow, a quad sweep on the front of the thigh and a calf peak behind the shin.
export const UPPER_ARM_M: Prof = {
  t: [0, 0.14, 0.38, 0.68, 0.92, 1],
  lb: [0.5, 0.5, 0.5, 0.47, 0.45, 0.44], lf: [0.5, 0.5, 0.5, 0.47, 0.45, 0.44],
  hb: [0.44, 0.46, 0.44, 0.37, 0.32, 0.32], hf: [0.46, 0.52, 0.56, 0.44, 0.34, 0.33],
};
export const FOREARM_M: Prof = {
  t: [0, 0.18, 0.45, 0.78, 1],
  lb: [0.5, 0.5, 0.5, 0.47, 0.45], lf: [0.5, 0.5, 0.5, 0.47, 0.45],
  hb: [0.46, 0.48, 0.43, 0.36, 0.34], hf: [0.5, 0.54, 0.47, 0.38, 0.34],
};
export const THIGH_M: Prof = {
  t: [0, 0.22, 0.5, 0.8, 1],
  lb: [0.5, 0.5, 0.48, 0.45, 0.44], lf: [0.5, 0.5, 0.48, 0.45, 0.44],
  hb: [0.42, 0.44, 0.42, 0.36, 0.33], hf: [0.58, 0.56, 0.52, 0.42, 0.36],
};
export const SHIN_M: Prof = {
  t: [0, 0.18, 0.4, 0.72, 1],
  lb: [0.5, 0.5, 0.5, 0.46, 0.43], lf: [0.5, 0.5, 0.48, 0.45, 0.42],
  hb: [0.45, 0.6, 0.58, 0.4, 0.33], hf: [0.47, 0.4, 0.4, 0.33, 0.3],
};
// Female limbs: rounder, with a narrower biceps peak, a softer triceps, longer taper to the wrist, a fuller thigh-and-hip
// line with the weight on the inner and back thigh, and a higher, rounder calf.
export const UPPER_ARM_F: Prof = {
  t: [0, 0.14, 0.4, 0.7, 0.92, 1],
  lb: [0.5, 0.5, 0.5, 0.48, 0.46, 0.45], lf: [0.5, 0.5, 0.5, 0.48, 0.46, 0.45],
  hb: [0.46, 0.5, 0.48, 0.4, 0.34, 0.33], hf: [0.48, 0.52, 0.52, 0.42, 0.35, 0.34],
};
export const FOREARM_F: Prof = {
  t: [0, 0.2, 0.5, 0.8, 1],
  lb: [0.5, 0.5, 0.5, 0.47, 0.45], lf: [0.5, 0.5, 0.5, 0.47, 0.45],
  hb: [0.48, 0.5, 0.44, 0.37, 0.34], hf: [0.5, 0.52, 0.46, 0.38, 0.34],
};
export const THIGH_F: Prof = {
  t: [0, 0.24, 0.52, 0.8, 1],
  lb: [0.5, 0.5, 0.48, 0.45, 0.43], lf: [0.5, 0.5, 0.48, 0.45, 0.43],
  hb: [0.52, 0.5, 0.44, 0.37, 0.33], hf: [0.5, 0.5, 0.48, 0.41, 0.35],
};
export const SHIN_F: Prof = {
  t: [0, 0.16, 0.36, 0.7, 1],
  lb: [0.5, 0.5, 0.5, 0.46, 0.43], lf: [0.5, 0.5, 0.48, 0.45, 0.42],
  hb: [0.46, 0.58, 0.56, 0.39, 0.32], hf: [0.46, 0.42, 0.42, 0.35, 0.31],
};

// ------------------------------------------------------------------------------------------------ colours

/** Skin tones of one side of the body: fill, form shadow, definition line, highlight. */
export interface Tone { base: string; shade: string; line: string; light: string }
export interface BodyCols { near: Tone; far: Tone }
const colsMemo = new WeakMap<Skin, BodyCols>();

/** Skin colours for the body painters, computed once per skin object (the rig keeps one per look). */
export function bodyCols(skin: Skin): BodyCols {
  let c = colsMemo.get(skin);
  if (!c) {
    const line = mix(skin.shade, INK, 0.65);
    const light = mix(skin.base, '#ffffff', 0.45);
    c = {
      near: { base: skin.base, shade: skin.shade, line, light },
      far: { base: farTone(skin.base), shade: farTone(skin.shade), line: farTone(line), light: farTone(light) },
    };
    colsMemo.set(skin, c);
  }
  return c;
}

// ------------------------------------------------------------------------------------------------ definition lines

/** Visibility 0..1 of a definition element at definition d: nothing below 0.12, full from 0.62. */
export const defAlpha = (d: number): number => (d < 0.12 ? 0 : d > 0.62 ? 1 : (d - 0.12) / 0.5);

/** Stroke one line in the current bone space. The caller sets alpha and colour (ctx.save / restore around a group). */
export function seg(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
export function arc(ctx: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
}
/** Start a definition group: alpha a, colour c, line width 1 (0.7 at inspection density so it stays a fine line). */
export function pen(ctx: CanvasRenderingContext2D, c: string, a: number, detail: number): void {
  ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = detail > 1 ? 0.7 : 1; ctx.lineCap = 'butt';
}
