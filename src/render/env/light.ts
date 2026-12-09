// Quantised, ordered-dither light model (prototype B's, made reusable and testable without a canvas).
// Light is a field: ambient tint + additive pools, scaled by a vignette. The static part is baked once
// into a multiply layer; flickering pools are painted additively each frame at small cost.
import { bayer, clamp, makeLayer, type Ctx, type Layer, type RGB } from './px';

export interface Light {
  x: number;
  y: number;
  r: number;
  /** linear colour, 0..1 per channel */
  color: RGB;
  i: number;
  /** vertical radius stretch (floors want squashed pools: < 1) */
  sy?: number;
}
export interface LightSpec {
  ambient: RGB;
  lights: Light[];
  /** 0..1, how much the corners darken */
  vignette: number;
  /** quantisation levels per channel */
  steps: number;
}

function poolK(l: Light, x: number, y: number): number {
  const dx = x - l.x, dy = (y - l.y) / (l.sy ?? 1);
  const d2 = dx * dx + dy * dy;
  if (d2 >= l.r * l.r) return 0;
  const k = 1 - Math.sqrt(d2) / l.r;
  return k * k * l.i;
}
/** Total light per channel (ambient + pools) times vignette; may exceed 1. */
export function lightRGB(spec: LightSpec, w: number, h: number, x: number, y: number, out: RGB = [0, 0, 0]): RGB {
  let r = spec.ambient[0], g = spec.ambient[1], b = spec.ambient[2];
  for (const l of spec.lights) {
    const k = poolK(l, x, y);
    if (k > 0) { r += l.color[0] * k; g += l.color[1] * k; b += l.color[2] * k; }
  }
  const vx = (x / w - 0.5) * 2, vy = (y / h - 0.5) * 2;
  const v = 1 - spec.vignette * 0.5 * (vx * vx + vy * vy);
  out[0] = r * v; out[1] = g * v; out[2] = b * v;
  return out;
}
/** Warm-light strength at a point, 0..1 (pools only, no ambient): used to rim-light the hero. */
export function lightStrength(spec: LightSpec, x: number, y: number): number {
  let s = 0;
  for (const l of spec.lights) {
    const k = poolK(l, x, y);
    if (k > 0) s += k * (0.3 * l.color[0] + 0.5 * l.color[1] + 0.2 * l.color[2]);
  }
  return clamp(s, 0, 1);
}
export const quantLevel = (v: number, steps: number, threshold: number): number =>
  Math.min(1, Math.floor(clamp(v, 0, 1) * (steps - 1) + threshold) / (steps - 1));

/** Bake the multiply layer: RGBA bytes, channel = dithered quantised light (clamped to 1). Pure and deterministic. */
export function bakeMultiply(spec: LightSpec, w: number, h: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  const t: RGB = [0, 0, 0];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      lightRGB(spec, w, h, x + 1, y + 1, t);
      for (let j = 0; j < 2 && y + j < h; j++) {
        for (let i = 0; i < 2 && x + i < w; i++) {
          const th = bayer(x + i, y + j), o = ((y + j) * w + x + i) * 4;
          data[o] = quantLevel(t[0], spec.steps, th) * 255;
          data[o + 1] = quantLevel(t[1], spec.steps, th) * 255;
          data[o + 2] = quantLevel(t[2], spec.steps, th) * 255;
          data[o + 3] = 255;
        }
      }
    }
  }
  return data;
}
/** Multiply layer as a canvas (null in node). */
export function bakeMultiplyLayer(spec: LightSpec, w: number, h: number): Layer | null {
  const layer = makeLayer(w, h);
  if (!layer) return null;
  const img = layer.ctx.createImageData(w, h);
  img.data.set(bakeMultiply(spec, w, h));
  layer.ctx.putImageData(img, 0, 0);
  return layer;
}

/**
 * Paints small additive, dithered, quantised pools (flickering fire, rune glow). Each pool bitmap is baked
 * once per (radius, stretch, colour, dither phase) at full strength; flicker scales its alpha, so a frame
 * costs a few drawImage calls instead of a per-pixel loop.
 */
export class PoolPainter {
  private cache = new Map<string, Layer | null>();
  draw(ctx: Ctx, x: number, y: number, r: number, color: RGB, intensity: number, sy = 1, steps = 6, gain = 0.55): void {
    r = Math.round(r);
    const w = r * 2 + 1, h = Math.ceil(r * 2 * sy) + 1;
    const ox = Math.round(x - r), oy = Math.round(y - r * sy);
    const key = `${r}|${sy}|${color.join(',')}|${steps}|${gain}|${ox & 3}|${oy & 3}`;
    let L = this.cache.get(key);
    if (L === undefined) {
      L = makeLayer(w, h);
      if (L) {
        const img = L.ctx.createImageData(w, h);
        const d = img.data;
        for (let j = 0; j < h; j++) {
          for (let i = 0; i < w; i++) {
            const dx = (i - r) / r, dy = (j - r * sy) / (r * sy), dd = dx * dx + dy * dy, o = (j * w + i) * 4;
            // Colour at full value, strength in alpha; 0 outside the pool. Drawn with 'lighter' this adds
            // colour·strength on an opaque canvas (Canvas2D) and, on the transparent Pixi live layer, leaves a
            // premultiplied glow that brightens the scene instead of a black box (review cycle 1, P1-3).
            if (dd >= 1) continue;
            const lv = quantLevel((1 - Math.sqrt(dd)) ** 2 * 1.4, steps, bayer(ox + i, oy + j)) * gain * 255;
            if (lv <= 0) continue;
            d[o] = color[0] * 255; d[o + 1] = color[1] * 255; d[o + 2] = color[2] * 255; d[o + 3] = lv;
          }
        }
        L.ctx.putImageData(img, 0, 0);
      }
      this.cache.set(key, L);
    }
    if (!L) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(intensity / 1.4, 0, 1);
    ctx.drawImage(L.canvas, ox, oy);
    ctx.restore();
  }
}

/** Fire flicker multiplier, deterministic in t. */
export const flicker = (t: number, phase = 0): number =>
  0.9 + 0.1 * Math.sin(t * 11 + phase) + 0.06 * Math.sin(t * 23 + phase * 2 + 1) + 0.03 * Math.sin(t * 37 + phase * 3);
