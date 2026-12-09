import { BAND, BAND_SHADE, INK, SCARF, SCARF_SHADE } from '../palettes';
import { lightOf, shadeOf } from './util';
import { mix } from '../../engine/math';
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

// Smaller hair mass: spike tips above 1.0 R are pulled down to 55% so the crown is a cap, not a hat.
for (const c of CROWN) for (const p of c) if (p[1] < -1.0) p[1] = -1.0 + (p[1] + 1.0) * 0.55;

function hairBack(e: PaintEnv, R: number, style: number, wob: (k: number) => number): void {
  const { ctx, hair, gust: G } = e;
  const n = style === 2 ? 6 : 8;
  const hb: Pt[] = [[0, -R * 0.2]];
  const reach = style === 1 ? 1.0 : style === 2 ? 0.65 : 0.8;
  for (let k = 0; k <= n; k++) {
    const th = -1.0 - k * (3.0 / n), tip = k % 2 === 1;
    const r = R * (tip ? (1.34 + 0.1 * Math.sin(k * 2.3)) * reach : 1.04);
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

/** 1 px-thick staircase from (x0,y0) to (x1,y1), `th` rows thick; crisp at any rotation because it is all rectangles. */
function stair(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, th: number): void {
  const n = Math.max(Math.abs(x1 - x0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, th);
}

const EY = -1; // top row of the eyes, in skull space
const EX = 2; // left column of the near eye

/** Open eye: big iris, heavy lid, two highlights. Near eye 7 x 6, far eye 3 x 5 (three-quarter view). */
function openEyes(e: PaintEnv, lid: number): void {
  const { ctx } = e;
  const iris = e.eye, hi = e.detail > 1;
  const ex = EX, ey = EY + lid;
  const h = 6 - lid;
  // near eye
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex, ey, 7, h);
  ctx.fillStyle = iris; ctx.fillRect(ex + 2, ey, 5, h);
  ctx.fillStyle = shadeOf(iris, 0.45); ctx.fillRect(ex + 2, ey + h - 2, 5, 2);
  ctx.fillStyle = '#1a1228'; ctx.fillRect(ex + 3, ey + 1, 3, h - 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 3, ey + 1, 2, 2);
  ctx.fillRect(ex + 6, ey + h - 2, 1, 1);
  ctx.fillStyle = INK; ctx.fillRect(ex - 1, ey - 2, 9, 2); ctx.fillRect(ex + 8, ey - 3, 1, 2);
  // far eye
  const fx = 9;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, ey + 0, 1, h - 1);
  ctx.fillStyle = iris; ctx.fillRect(fx + 1, ey, 2, h - 1);
  ctx.fillStyle = shadeOf(iris, 0.45); ctx.fillRect(fx + 1, ey + h - 3, 2, 2);
  ctx.fillStyle = '#1a1228'; ctx.fillRect(fx + 1, ey + 1, 2, h - 3);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + 1, ey + 1, 1, 1);
  ctx.fillStyle = INK; ctx.fillRect(fx - 1, ey - 2, 4, 2);
  if (hi) {
    // half-pixel detail: lower lid, iris light ring, catch-lights, lash tips
    ctx.fillStyle = e.skin.shade; ctx.fillRect(ex + 1, ey + h, 6, 0.5);
    ctx.fillStyle = lightOf(iris, 0.35); ctx.fillRect(ex + 2, ey + h - 3, 0.5, 2); ctx.fillRect(ex + 6.5, ey + h - 3, 0.5, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 5.5, ey + 1, 0.5, 0.5); ctx.fillRect(ex + 3.5, ey + h - 2.5, 0.5, 0.5);
    ctx.fillStyle = INK; ctx.fillRect(ex - 1.5, ey - 1.5, 0.5, 1); ctx.fillRect(ex + 8.5, ey - 3.5, 0.5, 1); ctx.fillRect(ex - 0.5, ey - 2.5, 1, 0.5);
    ctx.fillStyle = e.skin.shade; ctx.fillRect(ex, ey, 7, 0.5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + 1.5, ey + 1.5, 0.5, 0.5);
  }
}

function eyes(e: PaintEnv): void {
  const { ctx } = e;
  const ex = EX, ey = EY, fx = 9;
  const x = e.expr;
  const hi = e.detail > 1;
  ctx.fillStyle = INK;
  const closed = e.blink || x === 'sleep';
  if (x === 'happy' && !e.blink) {
    // ^ ^ : closed, arched up
    ctx.fillRect(ex + 2, ey + 1, 3, 1); ctx.fillRect(ex, ey + 2, 2, 1); ctx.fillRect(ex + 5, ey + 2, 2, 1);
    ctx.fillRect(ex - 1, ey + 3, 1, 1); ctx.fillRect(ex + 7, ey + 3, 1, 1);
    ctx.fillRect(fx, ey + 1, 2, 1); ctx.fillRect(fx + 1, ey + 2, 1, 1); ctx.fillRect(fx + 2, ey + 2, 1, 1);
    if (hi) { ctx.fillStyle = e.skin.shade; ctx.fillRect(ex + 2, ey + 2, 3, 0.5); }
    return;
  }
  if (x === 'strain' && !e.blink) {
    // > < : squeezed shut
    for (let i = 0; i < 3; i++) { ctx.fillRect(ex + i * 2, ey + i, 3, 1); ctx.fillRect(ex + i * 2, ey + 5 - i, 3, 1); }
    ctx.fillRect(fx, ey + 1, 3, 1); ctx.fillRect(fx + 1, ey + 2, 2, 1); ctx.fillRect(fx, ey + 3, 3, 1);
    return;
  }
  if (closed) {
    // soft closed curve (sleep, blink)
    ctx.fillRect(ex, ey + 3, 2, 1); ctx.fillRect(ex + 2, ey + 4, 3, 1); ctx.fillRect(ex + 5, ey + 3, 2, 1);
    ctx.fillRect(fx, ey + 3, 3, 1);
    if (hi) { ctx.fillRect(ex - 1, ey + 2.5, 1, 0.5); ctx.fillRect(ex + 7, ey + 2.5, 1, 0.5); }
    return;
  }
  // open eyes: neutral lids a touch lower; hurt is wide and wet; determined sits a little lower under a hard brow
  openEyes(e, x === 'neutral' ? 1 : x === 'determined' ? 0 : 0);
  if (x === 'determined') {
    // a flat lid across the top of the eye: sharp, focused
    ctx.fillStyle = INK; ctx.fillRect(ex, ey, 7, 1); ctx.fillRect(fx, ey, 3, 1);
  }
  if (x === 'hurt') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 3, ey + 4, 2, 1);
    ctx.fillStyle = '#bfe6ff'; ctx.fillRect(ex + 6, ey + 6, 1, 3); ctx.fillRect(ex + 5, ey + 7, 1, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 6, ey + 6, 1, 1);
  }
}

function brows(e: PaintEnv): void {
  const { ctx, hair } = e;
  ctx.fillStyle = hair.shade;
  // near brow x0,y0 (back) -> x1,y1 (nose side); far brow x0,y0 -> x1,y1. Rows are skull space; eyes start at -1.
  const k: Record<string, [number, number, number, number, number, number, number, number]> = {
    neutral: [1, -5, 8, -5, 9, -5, 12, -5],
    determined: [1, -7, 8, -4, 9, -4, 12, -6],
    happy: [1, -5, 8, -6, 9, -7, 12, -6],
    strain: [1, -7, 8, -3, 9, -4, 12, -6],
    hurt: [1, -3, 8, -6, 9, -6, 12, -4],
    sleep: [1, -4, 8, -4, 9, -4, 12, -4],
  };
  const [a, b, c, d, f, g, h, i] = k[e.expr] ?? k.neutral;
  stair(ctx, a, b, c, d, 2);
  stair(ctx, f, g, h, i, 2);
  if (e.detail > 1) {
    // taper: half-pixel tips so the brow ends in a point instead of a block
    ctx.fillRect(a - 0.5, b + 0.5, 0.5, 1); ctx.fillRect(h + 1, i + 0.5, 0.5, 1);
    ctx.fillStyle = hair.base; ctx.fillRect(a + 1, b, 5, 0.5);
  }
}

function mouth(e: PaintEnv, R: number): void {
  const { ctx } = e;
  const mx = Math.round(R * 0.5), my = Math.round(R * 0.7);
  const hi = e.detail > 1;
  switch (e.expr) {
    case 'happy':
      ctx.fillStyle = INK; ctx.fillRect(mx - 1, my - 1, 7, 1);
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx, my, 5, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx, my, 5, 1);
      ctx.fillStyle = '#e4707a'; ctx.fillRect(mx + 1, my + 2, 3, 1);
      break;
    case 'strain':
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx, my, 5, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx + 1, my, 4, 1); ctx.fillRect(mx + 1, my + 2, 4, 1);
      break;
    case 'hurt':
      // wobbly frown
      ctx.fillStyle = INK; ctx.fillRect(mx, my + 1, 1, 1); ctx.fillRect(mx + 1, my, 3, 1); ctx.fillRect(mx + 4, my + 1, 1, 1);
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx + 1, my + 1, 3, 1);
      break;
    case 'sleep':
      ctx.fillStyle = '#6a2a2a'; ctx.fillRect(mx + 1, my, 2, 2);
      break;
    case 'neutral':
      ctx.fillStyle = '#6a2a2a'; ctx.fillRect(mx, my + 1, 5, 1);
      if (hi) { ctx.fillStyle = e.skin.shade; ctx.fillRect(mx + 1, my + 2, 3, 0.5); }
      break;
    default: // determined: set mouth with a faint smirk at the front
      ctx.fillStyle = '#6a2a2a'; ctx.fillRect(mx, my + 1, 4, 1); ctx.fillRect(mx + 4, my, 2, 1);
      if (hi) { ctx.fillStyle = e.skin.shade; ctx.fillRect(mx + 5, my + 1, 1, 0.5); }
  }
}

/**
 * The head. Bone origin is the neck base; the skull centre is R-1 above it. Identity: dark messy hair (kept to a
 * small crown so the face carries the head), off-white headband with tails, big highlighted eyes, a firm brow and a
 * small cheek plaster. Nothing here depends on morphology or stage (except the halo drawn by the outfit layer), so
 * the face is the same person at every stage.
 */
export function paintHead(e: PaintEnv): void {
  const { ctx, dims, hair, gust: G, t, phase, skin } = e;
  const R = dims.R;
  const style = ((Math.round(e.appearance.hairStyle) % 3) + 3) % 3;
  const wob = (k: number): number => Math.sin(t * 3.2 + k * 1.7 + phase) * 1.1;
  ctx.translate(0.5, -2);
  ctx.translate(0, -R + 1);

  hairBack(e, R, style, wob);
  // headband tails (behind head): short, hanging, follow-through on motion
  ctx.save();
  ctx.translate(-R * 0.95, -R * 0.45);
  ribbon(ctx, 7 + R * 0.25, 3, BAND, BAND_SHADE, t + phase, 2.2, 1.7, INK, G);
  ctx.restore();
  ctx.save();
  ctx.translate(-R * 0.9, -R * 0.4);
  ribbon(ctx, 6, 2.4, BAND, BAND_SHADE, t + phase + 1.7, 1.8, 2.4, INK, G * 0.6);
  ctx.restore();

  face(e, R);

  // cheek blush and plaster
  ctx.fillStyle = skin.blush;
  ctx.fillRect(Math.round(R * 0.66), Math.round(R * 0.46), 3, 2);
  ctx.save();
  ctx.translate(R * 0.3, R * 0.6);
  ctx.rotate(-0.4);
  ctx.fillStyle = mix(skin.base, '#f6e6c6', 0.7);
  ctx.fillRect(-2, -1, 4, 2);
  ctx.fillStyle = skin.shade;
  ctx.fillRect(-2, -1, 4, 0.5); ctx.fillRect(-2, 0.5, 4, 0.5);
  ctx.fillStyle = '#c9a373';
  ctx.fillRect(-0.5, -0.5, 1, 1);
  ctx.restore();

  eyes(e);
  brows(e);
  mouth(e, R);
  if (e.detail > 1) {
    ctx.fillStyle = skin.shade; ctx.fillRect(Math.round(R * 1.04) - 0.5, Math.round(R * 0.34), 1, 0.5); // nostril
    ctx.fillStyle = lightOf(skin.base, 0.3); ctx.fillRect(Math.round(R * 0.74), Math.round(R * 0.05), 1.5, 0.5); // nose-bridge highlight
  }

  // hair front: a smaller crown
  const fl = -e.fy * 1.4;
  const w = (k: number): number => (k === 0 ? 0 : wob(k) * 0.6 - G * 1.2 + fl);
  const crown: Pt[] = CROWN[style].map(([x, y, k]) => [R * x + (k ? w(k) * 0.5 : 0), R * y + (k ? w(k) : 0)]);
  cel(ctx, crown, hair.base, hair.shade, INK, 0.45);
  ctx.fillStyle = hair.light;
  ctx.fillRect(Math.round(R * 0.02), Math.round(-R * 1.0), 3, 1);
  ctx.fillRect(Math.round(R * 0.5), Math.round(-R * 1.0), 2, 1);
  // headband (sits high so the brow and eyes have the face to themselves)
  cel(ctx, [[-R * 1.02, -R * 0.7], [-R * 0.3, -R * 0.82], [R * 0.55, -R * 0.9], [R * 1.04, -R * 0.84], [R * 1.04, -R * 0.62], [R * 0.55, -R * 0.68], [-R * 0.3, -R * 0.58], [-R * 1.02, -R * 0.46]], BAND, BAND_SHADE, INK, 0.5);
  ctx.fillStyle = BAND_SHADE;
  ctx.fillRect(Math.round(-R * 0.95), Math.round(-R * 0.66), 2, 3);
  // short bangs over the band (kept above the brows)
  cel(ctx, [[-R * 0.02, -R * 0.92], [R * 0.12 + w(5) * 0.3, -R * 0.6], [R * 0.34, -R * 0.9]], hair.base, hair.shade, INK, 0.4);
  cel(ctx, [[R * 0.5, -R * 0.92], [R * 0.78 + w(6) * 0.3, -R * 0.64], [R * 0.94, -R * 0.86]], hair.base, hair.shade, INK, 0.4);
  // sideburn over the ear
  cel(ctx, [[-R * 0.62, -R * 0.6], [-R * 0.54, -R * 0.1 + w(7) * 0.3], [-R * 0.34, -R * 0.55]], hair.base, hair.shade, INK, 0.4);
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
