import { INK } from '../palettes';
import { mix } from '../../engine/math';

export type Pt = readonly [number, number];

export function path(ctx: CanvasRenderingContext2D, p: readonly Pt[]): void {
  ctx.beginPath();
  for (let i = 0; i < p.length; i++) {
    if (i) ctx.lineTo(p[i][0], p[i][1]);
    else ctx.moveTo(p[i][0], p[i][1]);
  }
  ctx.closePath();
}

/** Cel-shaded polygon: base fill, one shadow tone cut on the left (fraction k of its width), 1 px ink outline. */
export function cel(ctx: CanvasRenderingContext2D, p: readonly Pt[], col: string, shd: string | null, ol: string | null = INK, k = 0.4): void {
  path(ctx, p);
  ctx.fillStyle = col;
  ctx.fill();
  if (shd) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    ctx.save();
    path(ctx, p);
    ctx.clip();
    const xs = x0 + (x1 - x0) * k;
    ctx.fillStyle = shd;
    ctx.beginPath();
    ctx.moveTo(x0 - 1, y0 - 1); ctx.lineTo(xs + 1.5, y0 - 1); ctx.lineTo(xs - 1.5, y1 + 1); ctx.lineTo(x0 - 1, y1 + 1);
    ctx.fill();
    ctx.restore();
  }
  if (ol) {
    path(ctx, p);
    ctx.strokeStyle = ol;
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** A limb segment hanging down +y from the joint. */
export function limb(ctx: CanvasRenderingContext2D, len: number, w0: number, w1: number, col: string, shd: string | null, bulge = 0, ol: string | null = INK): void {
  const wm = (w0 + w1) / 2 + bulge;
  cel(ctx, [[-w0 / 2, 0], [-wm / 2, len * 0.42], [-w1 / 2, len - 0.6], [-w1 / 2 + 0.7, len], [w1 / 2 - 0.7, len], [w1 / 2, len - 0.6], [wm / 2, len * 0.42], [w0 / 2, 0]], col, shd, ol);
}

/** A band across a limb between fractions ya..yb of its length, width interpolated w0..w1. */
export function band(ctx: CanvasRenderingContext2D, len: number, w0: number, w1: number, ya: number, yb: number, col: string, shd: string | null, ol: string | null = INK): void {
  const w = (y: number): number => w0 + (w1 - w0) * y;
  const a = ya * len, b = yb * len;
  cel(ctx, [[-w(ya) / 2 - 0.5, a], [-w(yb) / 2 - 0.5, b], [w(yb) / 2 + 0.5, b], [w(ya) / 2 + 0.5, a]], col, shd, ol);
}

export function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, shd: string | null, ol: string | null = INK, n = 7): void {
  const p: Pt[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  cel(ctx, p, col, shd, ol);
}

/** Follow-through lift for the ribbons being painted right now (set per paint by the rig; avoids threading a parameter). */
export const flutter = { lift: 0 };

/**
 * Flowing ribbon from the origin toward -x. Returns the lower edge points. `gust` lengthens and straightens it.
 */
export function ribbon(ctx: CanvasRenderingContext2D, len: number, w: number, col: string, shd: string | null, t: number, amp: number, droop = 0, ol: string | null = INK, gust = 0, seg = 8): Pt[] {
  len *= 1 + gust * 0.3;
  amp *= 1 - gust * 0.5;
  const top: Pt[] = [], bot: Pt[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, x = -u * len, y = Math.sin(t * 5 - u * 5) * amp * u + (droop - flutter.lift) * u * u * len * 0.4, ww = (w * (1 - u * 0.65)) / 2;
    top.push([x, y - ww]); bot.push([x, y + ww]);
  }
  cel(ctx, top.concat(bot.slice().reverse()), col, shd, ol, 0);
  return bot;
}

/** Darken for the far (back) side of the body. */
export const farTone = (c: string): string => mix(c, '#1b1030', 0.26);
export const shadeOf = (c: string, k = 0.28): string => mix(c, '#1b1030', k);
export const lightOf = (c: string, k = 0.3): string => mix(c, '#ffffff', k);
