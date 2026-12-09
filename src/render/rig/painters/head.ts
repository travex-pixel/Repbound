import { BAND, BAND_SHADE, INK, SCARF, SCARF_SHADE } from '../palettes';
import { shadeOf } from './util';
import type { PaintEnv } from './env';
import { cel, ribbon } from './util';
import type { Pt } from './util';

/** Crown polygons in units of R: [x, y, wobbleIndex] (0 = anchor point that does not move). */
const CROWN: [number, number, number][][] = [
  // 0: messy spikes
  [[-0.98, -0.4, 0], [-0.95, -1.05, 0], [-0.78, -1.55, 1], [-0.4, -1.0, 0], [-0.12, -1.9, 2], [0.2, -1.08, 0], [0.62, -1.62, 3], [0.58, -1.0, 0], [1.14, -1.26, 4], [1.0, -0.78, 0], [1.02, -0.72, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-0.98, -0.68, 0]],
  // 1: swept back, taller, leaning away from the face
  [[-1.0, -0.4, 0], [-1.3, -0.95, 1], [-0.7, -1.05, 0], [-1.0, -1.7, 2], [-0.2, -1.1, 0], [-0.35, -1.95, 3], [0.25, -1.1, 0], [0.3, -1.7, 4], [0.7, -1.0, 0], [1.1, -1.2, 5], [1.0, -0.76, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]],
  // 2: shorter, scruffier tufts with a forward fringe
  [[-0.98, -0.4, 0], [-0.97, -1.0, 0], [-0.7, -1.4, 1], [-0.45, -1.02, 0], [-0.2, -1.55, 2], [0.1, -1.06, 0], [0.45, -1.45, 3], [0.62, -1.0, 0], [1.02, -1.18, 4], [1.04, -0.74, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-0.98, -0.68, 0]],
];

function hairBack(e: PaintEnv, R: number, style: number, wob: (k: number) => number): void {
  const { ctx, hair, gust: G } = e;
  const n = style === 2 ? 6 : 8;
  const hb: Pt[] = [[0, -R * 0.2]];
  const reach = style === 1 ? 1.0 : style === 2 ? 0.65 : 0.8;
  for (let k = 0; k <= n; k++) {
    const th = -1.0 - k * (3.0 / n), tip = k % 2 === 1;
    const r = R * (tip ? (1.62 + 0.18 * Math.sin(k * 2.3)) * reach : 1.06);
    hb.push([Math.cos(th) * r - (tip ? 1.6 * (1 + G * 1.4) : 0) + (tip ? wob(k) * 0.5 : 0), Math.sin(th) * r + (tip ? wob(k) - G * 1.2 : 0)]);
  }
  cel(ctx, hb, hair.base, hair.shade, INK, 0.5);
  if (style === 1) {
    // a short tail of hair at the nape
    ctx.save();
    ctx.translate(-R * 0.9, -R * 0.05);
    ribbon(ctx, 9, 4.5, hair.base, hair.shade, e.t + e.phase + 0.9, 2, 1.1, INK, G);
    ctx.restore();
  }
}

function face(e: PaintEnv, R: number): void {
  const { ctx, skin } = e;
  ctx.beginPath();
  ctx.moveTo(-R * 0.2, -R * 0.95);
  ctx.quadraticCurveTo(R * 0.95, -R * 0.95, R * 0.98, -R * 0.15);
  ctx.lineTo(R * 1.14, R * 0.28);
  ctx.lineTo(R * 0.98, R * 0.36);
  ctx.quadraticCurveTo(R * 1.0, R * 0.48, R * 0.85, R * 0.6);
  ctx.quadraticCurveTo(R * 0.6, R * 1.02, R * 0.1, R * 0.96);
  ctx.quadraticCurveTo(-R * 0.9, R * 0.9, -R * 0.95, -R * 0.1);
  ctx.quadraticCurveTo(-R * 0.9, -R * 0.9, -R * 0.2, -R * 0.95);
  ctx.fillStyle = skin.base;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skin.shade;
  ctx.fillRect(-R * 1.2, -R, R * 0.36, R * 2.2);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // ear
  cel(ctx, [[-R * 0.62, R * 0.02], [-R * 0.4, -R * 0.02], [-R * 0.38, R * 0.3], [-R * 0.6, R * 0.28]], skin.base, skin.shade, null, 0.4);
}

function eyes(e: PaintEnv, R: number): void {
  const { ctx } = e;
  const ex = Math.round(R * 0.27), ey = -1;
  const fx = Math.round(R * 0.82);
  const x = e.expr;
  const closed = e.blink || x === 'sleep';
  const line = (px: number, py: number, w: number): void => { ctx.fillStyle = INK; ctx.fillRect(px, py, w, 1); };
  if (x === 'happy') {
    // ^ ^ : closed, curved up
    line(ex, ey + 3, 1); line(ex + 1, ey + 2, 3); line(ex + 4, ey + 3, 1);
    line(fx, ey + 3, 1); line(fx + 1, ey + 2, 2);
    return;
  }
  if (x === 'strain') {
    // > < : squeezed shut
    line(ex - 1, ey, 3); line(ex + 1, ey + 1, 3); line(ex + 3, ey + 2, 3); line(ex + 1, ey + 3, 3); line(ex - 1, ey + 4, 3);
    line(fx, ey + 1, 3); line(fx, ey + 3, 3); line(fx + 1, ey + 2, 2);
    return;
  }
  if (x === 'hurt') {
    line(ex - 1, ey + 3, 7); line(ex + 1, ey + 4, 3);
    line(fx, ey + 3, 3);
    // tear
    ctx.fillStyle = '#bfe6ff'; ctx.fillRect(ex + 4, ey + 5, 1, 2);
    return;
  }
  if (closed) {
    line(ex, ey + 3, 6); line(ex + 4, ey + 4, 2);
    line(fx, ey + 3, 3);
    return;
  }
  const iris = e.eye;
  const half = x === 'neutral' ? 1 : 0; // neutral: lids a touch lower, softer
  // near eye 5 wide x 5 tall: white inside, iris outside, big highlight, heavy lid
  ctx.fillStyle = INK; ctx.fillRect(ex - 1, ey - 1, 7, 7);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex, ey + half, 5, 5 - half);
  ctx.fillStyle = iris; ctx.fillRect(ex + 2, ey + half, 3, 5 - half);
  ctx.fillStyle = shadeOf(iris, 0.5); ctx.fillRect(ex + 2, ey + 3, 3, 2);
  ctx.fillStyle = INK; ctx.fillRect(ex + 3, ey + 1 + half, 2, 3 - half);
  ctx.fillStyle = INK; ctx.fillRect(ex - 2, ey - 2 + half, 9, 2); ctx.fillRect(ex + 6, ey - 1, 1, 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 2, ey + 1 + half, 2, 2); ctx.fillRect(ex + 4, ey + 4, 1, 1);
  // far eye
  ctx.fillStyle = INK; ctx.fillRect(fx - 1, ey - 1, 4, 6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, ey + half, 1, 4 - half);
  ctx.fillStyle = iris; ctx.fillRect(fx + 1, ey + half, 2, 4 - half);
  ctx.fillStyle = INK; ctx.fillRect(fx + 1, ey + 1 + half, 1, 2 - half);
  ctx.fillStyle = INK; ctx.fillRect(fx - 1, ey - 2 + half, 4, 1);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + 1, ey + 1 + half, 1, 1);
}

function brows(e: PaintEnv, R: number): void {
  const { ctx, hair } = e;
  ctx.strokeStyle = hair.shade;
  ctx.lineWidth = 1.5;
  // [near start y, near end y, far y]
  const k: Record<string, [number, number, number, number]> = {
    determined: [-0.42, -0.26, -0.3, -0.22],
    neutral: [-0.34, -0.3, -0.3, -0.26],
    happy: [-0.46, -0.5, -0.5, -0.46],
    strain: [-0.3, -0.06, -0.14, -0.04],
    hurt: [-0.18, -0.42, -0.4, -0.3],
    sleep: [-0.34, -0.3, -0.3, -0.26],
  };
  const [a, b, c, d] = k[e.expr] ?? k.neutral;
  ctx.beginPath(); ctx.moveTo(R * 0.1, R * a); ctx.lineTo(R * 0.7, R * b); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(R * 0.8, R * c); ctx.lineTo(R * 1.0, R * d); ctx.stroke();
}

function mouth(e: PaintEnv, R: number): void {
  const { ctx } = e;
  const mx = Math.round(R * 0.5), my = Math.round(R * 0.66);
  switch (e.expr) {
    case 'happy':
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx, my, 5, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx, my, 5, 1);
      ctx.fillStyle = '#e4707a'; ctx.fillRect(mx + 1, my + 2, 3, 1);
      break;
    case 'strain':
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx, my, 5, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx + 1, my, 4, 1); ctx.fillRect(mx + 1, my + 2, 4, 1);
      break;
    case 'hurt':
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx + 1, my, 3, 3);
      ctx.fillStyle = '#e4707a'; ctx.fillRect(mx + 2, my + 2, 2, 1);
      break;
    case 'sleep':
      ctx.fillStyle = '#6a2a2a'; ctx.fillRect(mx + 1, my + 1, 2, 2);
      break;
    case 'neutral':
      ctx.strokeStyle = '#6a2a2a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(R * 0.5, R * 0.66); ctx.lineTo(R * 0.76, R * 0.66); ctx.stroke();
      break;
    default: // determined: set mouth with a faint smirk at the front
      ctx.strokeStyle = '#6a2a2a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(R * 0.46, R * 0.64); ctx.lineTo(R * 0.7, R * 0.64); ctx.lineTo(R * 0.82, R * 0.52); ctx.stroke();
  }
}

/**
 * The head. Bone origin is the neck base; the skull centre is R-1 above it. Identity: messy spiky hair, off-white
 * headband with tails, determined eyes with a highlight, cheek plaster. Nothing here depends on morphology or stage
 * (except the halo drawn by the outfit layer), so the face is the same person at every stage.
 */
export function paintHead(e: PaintEnv): void {
  const { ctx, dims, hair, gust: G, t, phase, skin } = e;
  const R = dims.R;
  const style = ((Math.round(e.appearance.hairStyle) % 3) + 3) % 3;
  const wob = (k: number): number => Math.sin(t * 3.2 + k * 1.7 + phase) * 1.1;
  ctx.translate(0.5, -2);
  ctx.translate(0, -R + 1);

  hairBack(e, R, style, wob);
  // headband tails (behind head, flutter)
  ctx.save();
  ctx.translate(-R * 0.95, -R * 0.4);
  ribbon(ctx, 9 + R * 0.3, 3.4, BAND, BAND_SHADE, t + phase, 2.6, 0.6, INK, G);
  ctx.restore();
  ctx.save();
  ctx.translate(-R * 0.9, -R * 0.35);
  ribbon(ctx, 7, 2.8, BAND, BAND_SHADE, t + phase + 1.7, 2, 1.6, INK, G * 0.6);
  ctx.restore();

  face(e, R);

  // cheek blush + plaster
  ctx.fillStyle = skin.blush;
  ctx.fillRect(Math.round(R * 0.62), Math.round(R * 0.4), 3, 2);
  ctx.save();
  ctx.translate(R * 0.22, R * 0.64);
  ctx.rotate(-0.35);
  ctx.fillStyle = '#f6e6c6';
  ctx.fillRect(-2.5, -1.5, 5, 3);
  ctx.strokeStyle = '#a9835a';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(-2.5, -1.5, 5, 3);
  ctx.fillStyle = '#d9b88a';
  ctx.fillRect(-0.5, -1.5, 1, 3);
  ctx.restore();

  eyes(e, R);
  brows(e, R);
  mouth(e, R);

  // hair front: crown
  const w = (k: number): number => (k === 0 ? 0 : wob(k) * 0.6 - G * 1.2);
  const crown: Pt[] = CROWN[style].map(([x, y, k]) => [R * x + (k ? w(k) * 0.5 : 0), R * y + (k ? w(k) : 0)]);
  cel(ctx, crown, hair.base, hair.shade, INK, 0.45);
  ctx.fillStyle = hair.light;
  ctx.fillRect(Math.round(R * 0.02), Math.round(-R * 1.0), 3, 1);
  ctx.fillRect(Math.round(R * 0.5), Math.round(-R * 1.0), 2, 1);
  // headband
  cel(ctx, [[-R * 1.02, -R * 0.62], [-R * 0.3, -R * 0.72], [R * 0.55, -R * 0.8], [R * 1.04, -R * 0.74], [R * 1.04, -R * 0.5], [R * 0.55, -R * 0.56], [-R * 0.3, -R * 0.48], [-R * 1.02, -R * 0.4]], BAND, BAND_SHADE, INK, 0.5);
  ctx.fillStyle = BAND_SHADE;
  ctx.fillRect(Math.round(-R * 0.95), Math.round(-R * 0.6), 2, 3);
  // bangs over the band
  cel(ctx, [[-R * 0.02, -R * 0.84], [R * 0.12 + w(5) * 0.3, -R * 0.42], [R * 0.34, -R * 0.8]], hair.base, hair.shade, INK, 0.4);
  cel(ctx, [[R * 0.5, -R * 0.82], [R * 0.8 + w(6) * 0.3, -R * 0.45], [R * 0.94, -R * 0.76]], hair.base, hair.shade, INK, 0.4);
  cel(ctx, [[-R * 0.62, -R * 0.6], [-R * 0.58, R * 0.3 + w(7) * 0.3], [-R * 0.3, -R * 0.55]], hair.base, hair.shade, INK, 0.4);
}

/** Red scarf wrap in the chest bone (the fluttering tail is painted in the cape bone). */
export function paintScarfWrap(e: PaintEnv): void {
  const { ctx, dims: d } = e;
  cel(ctx, [[-d.sw * 0.55, -3.2], [d.sw * 0.5, -3.4], [d.sw * 0.66, 1.6], [-d.sw * 0.45, 2.4]], SCARF, SCARF_SHADE);
  cel(ctx, [[d.sw * 0.1, 1.8], [d.sw * 0.5, 2], [d.sw * 0.3, 8.5]], SCARF, SCARF_SHADE);
}

/** Scarf tail, cape bone: origin at the nape. */
export function paintScarfTail(e: PaintEnv): void {
  const { ctx, t, phase, gust, dims } = e;
  ctx.save();
  ctx.translate(0, -1.5);
  ribbon(ctx, 15 + dims.sw * 0.6, 5.2, SCARF, SCARF_SHADE, t + phase, 2.6, 0.5, INK, gust);
  ctx.restore();
}
