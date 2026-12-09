import { BAND, BAND_SHADE, INK, SCARF, SCARF_SHADE, type Hair, type Skin } from '../palettes';
import { lightOf, shadeOf } from './util';
import { mix } from '../../engine/math';
import type { PaintEnv } from './env';
import { cel, ribbon } from './util';
import type { Pt } from './util';
import type { PartLayer, BodyFrame } from '../../../core/types';
import type { Pal } from '../palettes';
import { resolveStyle } from '../itemStyles';
import { parseProcId } from './items';

type Gear = 'helm' | 'hood' | 'circlet' | null;
type V = readonly [number, number, number?]; // x, y (units of R), 1 = sharp corner

const mod = (i: number, n: number): number => ((Math.round(i) % n) + n) % n;

/** Shape of the head-slot item among the equipped layers (helm, hood, circlet), or null. */
export function headGearOf(layers: readonly PartLayer[], pal: Pal): Gear {
  for (const l of layers) {
    if (l.bone !== 'head' || !l.sprite.startsWith('proc:')) continue;
    const p = parseProcId(l.sprite.slice(5));
    if (!p || p.slot !== 'head') continue;
    const sh = resolveStyle(p.itemId, 'head', pal, l.tint).shape;
    return sh === 'helm' ? 'helm' : sh === 'hood' ? 'hood' : 'circlet';
  }
  return null;
}

// --------------------------------------------------------------------------------------------- face construction

/** Closed outline through points in units of R: sharp points are vertices, the rest are curve controls. pts[0] must be sharp. */
function outline(ctx: CanvasRenderingContext2D, R: number, pts: readonly V[]): void {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * R, pts[0][1] * R);
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n], q = pts[(i + 1) % n];
    if (p[2] || i === n) ctx.lineTo(p[0] * R, p[1] * R);
    else ctx.quadraticCurveTo(p[0] * R, p[1] * R, ((p[0] + q[0]) / 2) * R, ((p[1] + q[1]) / 2) * R);
  }
  ctx.closePath();
}

const UPPER: Record<BodyFrame, V[]> = {
  // brow ridge bump, flatter forehead
  male: [[-0.2, -0.97, 1], [0.7, -0.97], [1.0, -0.7], [1.06, -0.36], [1.0, -0.1]],
  // rounder forehead, smooth brow
  female: [[-0.2, -0.97, 1], [0.74, -0.98], [0.98, -0.72], [1.0, -0.38], [0.96, -0.12]],
};
/** Nose profile points from the bridge down to the base of the nose. */
const NOSE: Record<BodyFrame, V[][]> = {
  male: [
    [[1.2, 0.3, 1], [1.0, 0.4, 1]], // straight
    [[1.26, 0.32, 1], [1.18, 0.43, 1], [1.0, 0.46, 1]], // broad, blunt
    [[1.12, 0.04], [1.22, 0.34, 1], [1.0, 0.42, 1]], // aquiline bridge
  ],
  female: [
    [[1.1, 0.26, 1], [0.98, 0.34, 1]], // button
    [[1.16, 0.3, 1], [0.99, 0.4, 1]], // fine, straight
    [[1.13, 0.2, 1], [1.08, 0.3, 1], [0.97, 0.34, 1]], // upturned
  ],
};
const LIPS: Record<BodyFrame, V[]> = { male: [[0.97, 0.52], [0.93, 0.68]], female: [[1.0, 0.52], [1.0, 0.67]] };
const JAW: Record<BodyFrame, V[][]> = {
  male: [
    [[0.86, 0.8], [0.82, 1.1, 1], [0.3, 1.12], [-0.1, 1.08], [-0.62, 0.92], [-0.95, 0.2]], // square
    [[0.9, 0.78], [0.9, 1.12, 1], [0.1, 1.16], [-0.6, 1.02], [-0.96, 0.3]], // broad, heavy
    [[0.8, 0.82], [0.64, 1.16, 1], [0.2, 1.18], [-0.3, 1.06], [-0.8, 0.8]], // long, narrower
    [[0.88, 0.78], [0.74, 1.06], [0.2, 1.12], [-0.4, 1.02], [-0.9, 0.7]], // rounded
  ],
  female: [
    [[0.84, 0.78], [0.56, 1.0], [0.32, 1.04, 1], [0.05, 0.98], [-0.5, 0.86], [-0.92, 0.5]], // heart: tapered chin
    [[0.86, 0.8], [0.66, 1.0], [0.2, 1.03], [-0.4, 0.95], [-0.9, 0.55]], // oval
    [[0.9, 0.74], [0.84, 0.98], [0.2, 1.0], [-0.5, 0.96], [-0.96, 0.4]], // round, soft cheeks
    [[0.82, 0.8], [0.5, 1.04], [0.28, 1.07, 1], [-0.1, 1.0], [-0.6, 0.86], [-0.92, 0.5]], // slender, pointed
  ],
};
const BACK: V[] = [[-0.97, -0.1], [-0.9, -0.9]];

function facePath(ctx: CanvasRenderingContext2D, R: number, f: BodyFrame, shape: number, nose: number): void {
  outline(ctx, R, [...UPPER[f], ...NOSE[f][nose], ...LIPS[f], ...JAW[f][shape], ...BACK]);
}

/** Face, cel shading, jaw shadow, ear. */
function face(e: PaintEnv, R: number): void {
  const { ctx, skin, app } = e;
  const f = app.frame, hi = e.detail > 1;
  const shape = mod(app.faceShape, 4), nose = mod(app.noseStyle, 3);
  facePath(ctx, R, f, shape, nose);
  ctx.fillStyle = skin.base;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = skin.shade;
  ctx.fillRect(-R * 1.2, -R, R * 0.36, R * 2.2);
  // jaw underside: a firm band on the male frame, a soft one on the female
  const jy = Math.round(R * (f === 'male' ? 0.98 : 0.94));
  if (f === 'male') ctx.fillRect(-R, jy, R * 2.2, 3);
  else if (hi) ctx.fillRect(-R, jy + 1, R * 2.2, 2);
  else ctx.fillRect(-R, jy + 2, R * 1.1, 2);
  if (hi) {
    // cheek / brow-ridge light on the lit side
    ctx.fillStyle = skin.light;
    ctx.fillRect(R * 0.66, -R * 0.55, 1, R * 0.25);
    ctx.fillRect(R * 0.3, -R * 0.93, R * 0.5, 0.5);
  }
  ctx.restore();
  facePath(ctx, R, f, shape, nose);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // ear: finer on the female frame
  const ew = f === 'female' ? 0.2 : 0.24;
  cel(ctx, [[-R * 0.62, R * 0.02], [-R * (0.62 - ew), -R * 0.02], [-R * (0.6 - ew), R * 0.3], [-R * 0.6, R * 0.28]], skin.base, skin.shade, null, 0.4);
}

/** 1 px-thick staircase from (x0,y0) to (x1,y1), `th` rows thick; crisp at any rotation because it is all rectangles. */
function stair(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, th: number): void {
  const n = Math.max(Math.abs(x1 - x0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, th);
}

// ------------------------------------------------------------------------------------------------------ eyes

const EY = -1; // top row of the eyes, in skull space
const EX = 2; // left column of the near eye
const FX = 9; // left column of the far eye

interface EyeShape { rows: [number, number][]; lid: number; fold: boolean }
/** Near-eye silhouette rows (7 columns, 6 rows), the rows the neutral lid hides, and whether a skin fold covers the top. */
const EYES: EyeShape[] = [
  { rows: [[0, 6], [0, 6], [0, 6], [0, 6], [0, 6], [1, 5]], lid: 1, fold: false }, // round
  { rows: [[3, 6], [1, 6], [0, 6], [0, 6], [1, 6], [3, 5]], lid: 1, fold: false }, // almond: raised outer corner
  { rows: [[0, 6], [0, 6], [0, 6], [0, 6], [1, 5], [2, 4]], lid: 0, fold: true }, // hooded: lid fold, narrow slit
];

function openEyes(e: PaintEnv, lid: number): void {
  const { ctx, app } = e;
  const hi = e.detail > 1;
  const sh = EYES[mod(app.eyeShape, 3)];
  const iris = e.eye;
  const ex = EX, fx = FX;
  const top = lid; // first visible row index
  const y0 = EY + top;
  const h = 6 - top;
  const rows = sh.rows;
  ctx.save();
  ctx.beginPath();
  for (let r = top; r < 6; r++) {
    const [a, b] = rows[r];
    ctx.rect(ex + a, EY + r, b - a + 1, 1);
    if (r < 5) ctx.rect(fx + (a >= 2 ? 1 : 0), EY + r, a >= 2 ? 2 : 3, 1);
  }
  ctx.clip();
  // near eye
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex, y0, 7, h);
  ctx.fillStyle = iris; ctx.fillRect(ex + 2, y0, 5, h);
  ctx.fillStyle = shadeOf(iris, 0.45); ctx.fillRect(ex + 2, y0 + h - 2, 5, 2);
  ctx.fillStyle = '#1a1228'; ctx.fillRect(ex + 3, y0 + 1, 3, h - 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 3, y0 + 1, 2, 2);
  ctx.fillRect(ex + 6, y0 + h - 2, 1, 1);
  // far eye
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, y0, 1, h - 1);
  ctx.fillStyle = iris; ctx.fillRect(fx + 1, y0, 2, h - 1);
  ctx.fillStyle = shadeOf(iris, 0.45); ctx.fillRect(fx + 1, y0 + h - 3, 2, 2);
  ctx.fillStyle = '#1a1228'; ctx.fillRect(fx + 1, y0 + 1, 2, h - 3);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(fx + 1, y0 + 1, 1, 1);
  if (hi) {
    ctx.fillStyle = lightOf(iris, 0.35); ctx.fillRect(ex + 2, y0 + h - 3, 0.5, 2); ctx.fillRect(ex + 6.5, y0 + h - 3, 0.5, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 5.5, y0 + 1, 0.5, 0.5); ctx.fillRect(ex + 3.5, y0 + h - 2.5, 0.5, 0.5);
    ctx.fillRect(fx + 1.5, y0 + 1.5, 0.5, 0.5);
    ctx.fillStyle = e.skin.shade; ctx.fillRect(ex, y0, 7, 0.5);
  }
  ctx.restore();
  // lower lid
  if (hi) { ctx.fillStyle = e.skin.shade; ctx.fillRect(ex + 1, EY + 6, 6, 0.5); }
  if (sh.fold) {
    // skin fold over the lid: the eye reads hooded and heavy
    ctx.fillStyle = e.skin.shade; ctx.fillRect(ex - 1, EY - 1, 8, 2); ctx.fillRect(fx, EY - 1, 3, 2);
    ctx.fillStyle = INK; ctx.fillRect(ex - 1, EY + 1, 8, 1); ctx.fillRect(fx, EY + 1, 3, 1);
  }
  lidLine(e, y0);
}

/** Upper lid line over the open eye: a heavy two-row lid on the male frame, a fine lash line with a flick on the female. */
function lidLine(e: PaintEnv, y0: number): void {
  const { ctx } = e;
  const ex = EX, fx = FX, hi = e.detail > 1;
  ctx.fillStyle = INK;
  if (e.app.frame === 'male') {
    ctx.fillRect(ex - 1, y0 - 2, 9, 2); ctx.fillRect(ex + 8, y0 - 3, 1, 2);
    ctx.fillRect(fx - 1, y0 - 2, 4, 2);
    if (hi) { ctx.fillRect(ex - 1.5, y0 - 1.5, 0.5, 1); ctx.fillRect(ex - 0.5, y0 - 2.5, 1, 0.5); }
  } else {
    ctx.fillRect(ex - 1, y0 - 1, 9, 1); ctx.fillRect(ex - 2, y0 - 2, 2, 1); ctx.fillRect(ex, y0 - 2, 2, 1);
    ctx.fillRect(fx - 1, y0 - 1, 4, 1); ctx.fillRect(fx + 3, y0 - 2, 1, 1);
    if (hi) {
      ctx.fillRect(ex - 2.5, y0 - 2.5, 0.5, 0.5); ctx.fillRect(ex + 2, y0 - 1.5, 3, 0.5); ctx.fillRect(fx + 3.5, y0 - 2.5, 0.5, 1);
      ctx.fillStyle = e.skin.shade; ctx.fillRect(ex + 1, y0 - 2, 5, 0.5);
    }
  }
}

function eyes(e: PaintEnv): void {
  const { ctx, app } = e;
  const female = app.frame === 'female';
  const sh = EYES[mod(app.eyeShape, 3)];
  const ex = EX, ey = EY, fx = FX;
  const x = e.expr;
  const hi = e.detail > 1;
  ctx.fillStyle = INK;
  const closed = e.blink || x === 'sleep';
  if (x === 'happy' && !e.blink) {
    // ^ ^ : closed, arched up
    ctx.fillRect(ex + 2, ey + 1, 3, 1); ctx.fillRect(ex, ey + 2, 2, 1); ctx.fillRect(ex + 5, ey + 2, 2, 1);
    ctx.fillRect(ex - 1, ey + 3, 1, 1); ctx.fillRect(ex + 7, ey + 3, 1, 1);
    ctx.fillRect(fx, ey + 1, 2, 1); ctx.fillRect(fx + 1, ey + 2, 1, 1); ctx.fillRect(fx + 2, ey + 2, 1, 1);
    if (female) { ctx.fillRect(ex - 2, ey + 2, 1, 1); ctx.fillRect(fx + 3, ey + 2, 1, 1); }
    if (sh.fold) ctx.fillRect(ex + 2, ey, 3, 1);
    if (hi) { ctx.fillStyle = e.skin.shade; ctx.fillRect(ex + 2, ey + 2, 3, 0.5); }
    return;
  }
  if (x === 'strain' && !e.blink) {
    // > < : squeezed shut
    for (let i = 0; i < 3; i++) { ctx.fillRect(ex + i * 2, ey + i, 3, 1); ctx.fillRect(ex + i * 2, ey + 5 - i, 3, 1); }
    ctx.fillRect(fx, ey + 1, 3, 1); ctx.fillRect(fx + 1, ey + 2, 2, 1); ctx.fillRect(fx, ey + 3, 3, 1);
    if (female) ctx.fillRect(ex - 1, ey + 5, 1, 1);
    return;
  }
  if (closed) {
    // soft closed curve (sleep, blink): lashes on the female frame, a heavier lid on the hooded eye
    const dy = sh.fold ? 0 : 0;
    ctx.fillRect(ex, ey + 3 + dy, 2, 1); ctx.fillRect(ex + 2, ey + 4 + dy, 3, 1); ctx.fillRect(ex + 5, ey + 3 + dy, 2, 1);
    ctx.fillRect(fx, ey + 3 + dy, 3, 1);
    if (female) { ctx.fillRect(ex - 1, ey + 4, 1, 1); ctx.fillRect(ex - 2, ey + 5, 1, 1); ctx.fillRect(fx + 3, ey + 4, 1, 1); }
    if (sh.fold) { ctx.fillStyle = e.skin.shade; ctx.fillRect(ex, ey + 2, 7, 1); ctx.fillRect(fx, ey + 2, 3, 1); }
    if (hi) { ctx.fillStyle = INK; ctx.fillRect(ex - 1, ey + 2.5, 1, 0.5); ctx.fillRect(ex + 7, ey + 2.5, 1, 0.5); }
    return;
  }
  // open eyes: neutral lids a touch lower; determined sits under a hard brow with a flat lid; hurt is wide and wet
  openEyes(e, x === 'neutral' ? sh.lid : 0);
  if (x === 'determined') {
    ctx.fillStyle = INK; ctx.fillRect(ex, ey, 7, 1); ctx.fillRect(fx, ey, 3, 1);
  }
  if (x === 'hurt') {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 3, ey + 4, 2, 1);
    ctx.fillStyle = '#bfe6ff'; ctx.fillRect(ex + 6, ey + 6, 1, 3); ctx.fillRect(ex + 5, ey + 7, 1, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ex + 6, ey + 6, 1, 1);
  }
}

// ------------------------------------------------------------------------------------------------------ brows

/** Brow per style: thickness, arch (rows the middle rises), lift (rows above the expression's base line), tilt (outer end rises). */
const BROWS: Record<BodyFrame, { th: number; arch: number; lift: number; tilt: number }[]> = {
  male: [
    { th: 2, arch: 0, lift: 0, tilt: 0 }, // flat, heavy
    { th: 2, arch: 0, lift: 0, tilt: 1 }, // stern: inner end drops
    { th: 2, arch: 1, lift: 0, tilt: 0 }, // rugged: a break of arch
  ],
  female: [
    { th: 1, arch: 1, lift: 1, tilt: 0 }, // soft arch
    { th: 1, arch: 2, lift: 1, tilt: 0 }, // high arch
    { th: 1, arch: 0, lift: 1, tilt: 1 }, // straight, fine, lifted outer end
  ],
};

function brows(e: PaintEnv): void {
  const { ctx, hair, app } = e;
  const b = BROWS[app.frame][mod(app.browStyle, 3)];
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
  const [a, c, d, f, g, h, i, j] = k[e.expr] ?? k.neutral;
  // lifted brows sit higher at rest; hard expressions keep their set angle. tilt drops the inner (nose-side) ends.
  const dy = e.expr === 'determined' || e.expr === 'strain' ? 0 : -b.lift;
  const [ax, ay, bx, by, cx, cy, dx, dY] = [a, c + dy, d, f + dy + b.tilt, g, h + dy + b.tilt, i, j + dy];
  const fb = (x0: number, y0: number, x1: number, y1: number): void => {
    if (b.arch) {
      const mx = Math.round((x0 + x1) / 2), my = Math.round((y0 + y1) / 2) - b.arch;
      stair(ctx, x0, y0, mx, my, b.th); stair(ctx, mx, my, x1, y1, b.th);
    } else stair(ctx, x0, y0, x1, y1, b.th);
  };
  fb(ax, ay, bx, by);
  fb(cx, cy, dx, dY);
  if (e.detail > 1) {
    ctx.fillRect(ax - 0.5, ay + 0.5, 0.5, 1); ctx.fillRect(dx + 1, dY + 0.5, 0.5, 1);
    if (b.th > 1) { ctx.fillStyle = hair.base; ctx.fillRect(ax + 1, ay, 5, 0.5); }
  }
}

// ----------------------------------------------------------------------------------------------------- mouth

const MX = 6;

function lipTone(skin: Skin): string { return mix(skin.base, '#b8404f', skin.lum < 0.3 ? 0.42 : 0.55); }

function mouth(e: PaintEnv, R: number): void {
  const { ctx, skin, app } = e;
  const female = app.frame === 'female';
  const st = mod(app.mouthStyle, 3);
  const mx = MX, my = Math.round(R * 0.56);
  const hi = e.detail > 1;
  const lip = lipTone(skin), line = '#6a2a2a';
  const wide = st === 2 ? 1 : 0, pin = st === 1 ? 1 : 0;
  switch (e.expr) {
    case 'happy': {
      const x0 = mx - wide + pin, w = 5 + wide * 2 - pin * 2;
      ctx.fillStyle = female ? lip : INK; ctx.fillRect(x0 - 1, my - 1, w + 2, 1);
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(x0, my, w, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, my, w, 1);
      ctx.fillStyle = '#e4707a'; ctx.fillRect(x0 + 1, my + 2, w - 2, 1);
      if (female) { ctx.fillStyle = lip; ctx.fillRect(x0, my + 3, w, 1); }
      break;
    }
    case 'strain':
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx, my, 5, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx + 1, my, 4, 1); ctx.fillRect(mx + 1, my + 2, 4, 1);
      break;
    case 'hurt':
      ctx.fillStyle = INK; ctx.fillRect(mx, my + 1, 1, 1); ctx.fillRect(mx + 1, my, 3, 1); ctx.fillRect(mx + 4, my + 1, 1, 1);
      ctx.fillStyle = '#5a1f2a'; ctx.fillRect(mx + 1, my + 1, 3, 1);
      if (female) { ctx.fillStyle = lip; ctx.fillRect(mx + 1, my + 2, 3, 1); }
      break;
    case 'sleep':
      ctx.fillStyle = female ? lip : '#6a2a2a'; ctx.fillRect(mx + 1, my, 2, 2);
      if (female) { ctx.fillStyle = '#6a2a2a'; ctx.fillRect(mx + 1, my + 1, 2, 1); }
      break;
    default: {
      const det = e.expr === 'determined';
      if (!female) {
        ctx.fillStyle = line;
        if (st === 0) {
          if (det) { ctx.fillRect(mx, my + 1, 4, 1); ctx.fillRect(mx + 4, my, 2, 1); } else ctx.fillRect(mx, my + 1, 5, 1);
          if (hi) { ctx.fillStyle = skin.shade; ctx.fillRect(mx + 1, my + 2, 3, 0.5); }
        } else if (st === 1) {
          // wide, firm, corner drawn down at the back
          ctx.fillRect(mx - 1, my + 1, 7, 1); ctx.fillRect(mx - 1, my + 2, 1, 1);
          ctx.fillStyle = skin.shade; ctx.fillRect(mx + 1, my + 2, 4, 1);
          if (det) { ctx.fillStyle = line; ctx.fillRect(mx + 6, my, 1, 1); }
        } else {
          // half smile
          ctx.fillRect(mx, my + 1, 4, 1); ctx.fillRect(mx + 4, my, 1, 1); ctx.fillRect(mx + 5, my - 1, 1, 1);
          if (!det) { ctx.fillStyle = skin.shade; ctx.fillRect(mx + 1, my + 2, 3, 1); }
        }
      } else if (st === 0) {
        // full lips: upper (cupid's bow), parting line, lower
        ctx.fillStyle = lip; ctx.fillRect(mx, my, 2, 1); ctx.fillRect(mx + 3, my, 2, 1);
        ctx.fillStyle = line; ctx.fillRect(mx, my + 1, 5, 1);
        ctx.fillStyle = det ? lip : lightOf(lip, 0.15); ctx.fillRect(mx + 1, my + 2, 4, 1);
        if (det) { ctx.fillStyle = line; ctx.fillRect(mx + 5, my, 1, 1); }
        if (hi) { ctx.fillStyle = lightOf(lip, 0.5); ctx.fillRect(mx + 2, my + 2, 1.5, 0.5); }
      } else if (st === 1) {
        // small pout
        ctx.fillStyle = lip; ctx.fillRect(mx + 1, my, 3, 1);
        ctx.fillStyle = line; ctx.fillRect(mx + 1, my + 1, 3, 1);
        ctx.fillStyle = lightOf(lip, 0.15); ctx.fillRect(mx + 1, my + 2, 3, 1);
        if (hi) { ctx.fillStyle = lightOf(lip, 0.5); ctx.fillRect(mx + 2, my + 2, 1, 0.5); }
      } else {
        // wide, gently lifted corners
        ctx.fillStyle = line; ctx.fillRect(mx - 1, my, 1, 1); ctx.fillRect(mx, my + 1, 5, 1); ctx.fillRect(mx + 5, my, 1, 1);
        ctx.fillStyle = lip; ctx.fillRect(mx + 1, my + 2, 4, 1);
        if (det) { ctx.fillStyle = line; ctx.fillRect(mx + 6, my - 1, 1, 1); }
      }
    }
  }
}

// ------------------------------------------------------------------------------------ nose, marks, facial hair

function noseDetail(e: PaintEnv, R: number): void {
  const { ctx, skin, app } = e;
  const f = app.frame, n = mod(app.noseStyle, 3);
  const tip = NOSE[f][n].find((p) => p[2]) ?? NOSE[f][n][0];
  const base = NOSE[f][n][NOSE[f][n].length - 1];
  const bx = Math.round(R * base[0]), by = Math.round(R * base[1]);
  ctx.fillStyle = skin.shade;
  ctx.fillRect(bx - (f === 'male' ? 3 : 2), by - 1, f === 'male' ? 3 : 2, 1); // under-nose shadow
  if (e.detail > 1) {
    ctx.fillRect(bx - 1.5, by - 1.5, 0.5, 0.5);
    ctx.fillStyle = lightOf(skin.base, 0.3);
    ctx.fillRect(Math.round(R * 0.74), Math.round(R * 0.05), 1.5, 0.5);
    ctx.fillRect(Math.round(R * tip[0]) - 2, Math.round(R * tip[1]) - 1, 1, 0.5);
  }
  void by;
}

/** Band along the jaw (outer = jaw outline, inner = pulled `t` of the way to the face centre); `from`..`to` index the jaw points. */
function jawBand(R: number, jaw: readonly V[], from: number, to: number, t: number): Pt[] {
  const o: Pt[] = [], n: Pt[] = [];
  for (let i = from; i <= to; i++) {
    const [x, y] = jaw[i];
    o.push([R * x, R * y]);
    n.push([R * (0.15 + (x - 0.15) * (1 - t)), R * (0.15 + (y - 0.15) * (1 - t))]);
  }
  return o.concat(n.reverse());
}

/** Hair-coloured facial hair, male frame only. Painted before the mouth, so the mouth stays open through it. */
function facialHair(e: PaintEnv, R: number): void {
  const { ctx, hair, skin, app } = e;
  if (app.frame !== 'male') return;
  const k = mod(app.facialHair, 4);
  if (k === 0) return;
  const f = app.frame, shape = mod(app.faceShape, 4), jaw = JAW[f][shape];
  const hi = e.detail > 1;
  ctx.save();
  facePath(ctx, R, f, shape, mod(app.noseStyle, 3));
  ctx.clip();
  const last = jaw.length - 1;
  if (k === 1) {
    // stubble: a dithered shadow along the jaw, chin and upper lip
    const band = jawBand(R, jaw, 1, last, 0.42);
    ctx.beginPath();
    band.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.save(); ctx.clip();
    ctx.fillStyle = mix(skin.base, hair.base, skin.lum < 0.3 ? 0.4 : 0.6);
    for (let y = 4; y <= 13; y++) for (let x = -11; x <= 12; x++) if ((x + y) % 2 === 0) ctx.fillRect(x, y, 1, 1);
    ctx.restore();
    ctx.fillStyle = mix(skin.base, hair.base, 0.55);
    for (let x = 5; x <= 10; x++) if (x % 2 === 0) ctx.fillRect(x, 5, 1, 1);
    if (hi) { ctx.fillStyle = hair.shade; for (let x = -2; x <= 11; x += 3) ctx.fillRect(x + 0.5, 10.5, 0.5, 0.5); }
  } else if (k === 2) {
    // short beard: jaw band round the chin, plus a moustache
    cel(ctx, jawBand(R, jaw, 1, last, 0.3), hair.base, hair.shade, null, 0.3);
    cel(ctx, [[-R * 0.7, -R * 0.05], [-R * 0.5, -R * 0.02], [-R * 0.3, R * 0.42], [-R * 0.9, R * 0.5]], hair.base, hair.shade, null, 0.3);
    cel(ctx, [[R * 0.4, R * 0.4], [R * 1.12, R * 0.38], [R * 1.12, R * 0.5], [R * 0.9, R * 0.54], [R * 0.5, R * 0.52]], hair.base, hair.shade, null, 0.3);
    ctx.fillStyle = hair.light; ctx.fillRect(Math.round(R * 0.6), Math.round(R * 0.95), 3, 1);
  } else {
    // moustache and goatee
    cel(ctx, [[R * 0.3, R * 0.4], [R * 1.12, R * 0.38], [R * 1.12, R * 0.5], [R * 0.9, R * 0.58], [R * 0.5, R * 0.56], [R * 0.3, R * 0.62]], hair.base, hair.shade, null, 0.3);
    cel(ctx, jawBand(R, jaw, 1, Math.min(2, last), 0.34), hair.base, hair.shade, null, 0.3);
    if (hi) { ctx.fillStyle = hair.light; ctx.fillRect(Math.round(R * 0.7), Math.round(R * 0.4), 2, 0.5); }
  }
  ctx.restore();
  // the face outline is half covered: restore it
  facePath(ctx, R, f, shape, mod(app.noseStyle, 3));
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
}

function dotOn(skin: Skin): string { return skin.lum < 0.3 ? mix(skin.base, '#d8a070', 0.4) : mix(skin.base, '#8a4a2a', 0.5); }

function marks(e: PaintEnv, R: number): void {
  const { ctx, skin, app } = e;
  const k = mod(app.mark, 5);
  const hi = e.detail > 1;
  if (k === 0) {
    // the cheek plaster (house default)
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
  } else if (k === 2) {
    ctx.fillStyle = dotOn(skin);
    for (const [x, y] of [[3, 5], [5, 4], [7, 5], [2, 6], [6, 6], [4, 6], [9, 4], [8, 6]]) ctx.fillRect(x, y, 1, 1);
    if (hi) for (const [x, y] of [[4.5, 4.5], [1.5, 5], [7.5, 6.5]]) ctx.fillRect(x, y, 0.5, 0.5);
  } else if (k === 3) {
    // a small scar across the near cheek
    ctx.fillStyle = skin.shade; ctx.fillRect(1, 5, 1, 1); ctx.fillRect(2, 6, 1, 1); ctx.fillRect(3, 7, 1, 1); ctx.fillRect(4, 8, 1, 1);
    ctx.fillStyle = mix(skin.base, '#f4e0d8', 0.55); ctx.fillRect(2, 5, 1, 1); ctx.fillRect(3, 6, 1, 1); ctx.fillRect(4, 7, 1, 1);
    if (hi) { ctx.fillStyle = '#ffffff'; ctx.fillRect(3, 6.5, 0.5, 0.5); }
  } else if (k === 4) {
    ctx.fillStyle = skin.lum < 0.3 ? '#1a0c08' : '#3a2418'; ctx.fillRect(4, 7, 1, 1);
  }
}

// ------------------------------------------------------------------------------------------------------ hair

interface HC {
  e: PaintEnv; ctx: CanvasRenderingContext2D; R: number; G: number; gear: Gear; hair: Hair; skin: Skin;
  wob: (k: number) => number; w: (k: number) => number;
  /** polygon in R units: [x, y, wobbleIndex] */
  poly: (pts: readonly (readonly [number, number, number?])[], k?: number) => void;
  stubble: string;
}

/** Smaller crown shell: spike tips above 1.0 R are pulled down to 55% (the original crown rule). */
const squash = (c: [number, number, number][]): [number, number, number][] => c.map(([x, y, k]) => [x, y < -1.0 ? -1.0 + (y + 1.0) * 0.55 : y, k]);

const bandOff = (h: HC): boolean => h.gear === 'helm' || h.gear === 'hood';

/** Hair mass hugging the back of the skull with wind-lifted tips. */
function backMass(h: HC, n: number, reach: number): void {
  const { ctx, R, G, wob, hair } = h;
  const hb: Pt[] = [[0, -R * 0.2]];
  for (let k = 0; k <= n; k++) {
    const th = -1.0 - k * (3.0 / n), tip = k % 2 === 1;
    const r = R * (tip ? (1.34 + 0.1 * Math.sin(k * 2.3)) * reach : 1.04);
    hb.push([Math.cos(th) * r - (tip ? 1.6 * (1 + G * 1.4) : 0) + (tip ? wob(k) * 0.5 : 0), Math.sin(th) * r + (tip ? wob(k) - G * 1.2 : 0)]);
  }
  cel(ctx, hb, hair.base, hair.shade, INK, 0.5);
}

/** A tight shell round the back of the skull, no tips (shaved or tied-back hair). */
function backShell(h: HC, col: string, shd: string | null): void {
  const { ctx, R } = h;
  const hb: Pt[] = [[0, -R * 0.2]];
  for (let k = 0; k <= 8; k++) { const th = -1.0 - k * (3.0 / 8); hb.push([Math.cos(th) * R * 1.05, Math.sin(th) * R * 1.05]); }
  cel(ctx, hb, col, shd, INK, 0.5);
}

function tie(h: HC, x: number, y: number, col = BAND_SHADE): void {
  const { ctx, R } = h;
  ctx.fillStyle = INK; ctx.fillRect(Math.round(R * x) - 1, Math.round(R * y) - 2, 4, 5);
  ctx.fillStyle = col; ctx.fillRect(Math.round(R * x), Math.round(R * y) - 1, 2, 3);
}

/** Braid hanging from (x,y) in R units: staggered chunks that sway and lengthen in wind. */
function braid(h: HC, x: number, y: number, segs: number, seed: number): void {
  const { ctx, R, e, hair, G } = h;
  const ph = e.t + e.phase + seed;
  let px = R * x, py = R * y;
  for (let i = 0; i < segs; i++) {
    const u = i / segs;
    const sway = Math.sin(ph * 4 - u * 4) * 1.1 * u - G * 1.6 * u;
    const cx = px + sway - u * 0.8, cy = py + 2.6 + G * 0.3;
    const wd = 2.4 - u * 0.9;
    cel(ctx, [[cx - wd, cy - 2.4], [cx + wd, cy - 2.2], [cx + wd * 0.8 + (i % 2 ? 0.6 : -0.3), cy + 0.6], [cx - wd * 0.8, cy + 0.8]], i % 2 ? hair.base : mix(hair.base, hair.shade, 0.55), hair.shade, INK, 0.3);
    px = cx; py = cy;
  }
  ctx.fillStyle = INK; ctx.fillRect(Math.round(px) - 1, Math.round(py), 3, 1);
  ctx.fillStyle = BAND_SHADE; ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 1);
}

function knot(h: HC, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  const { ctx, R, hair, G } = h;
  const p: Pt[] = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; p.push([R * cx + Math.cos(a) * R * rx + h.wob(seed) * 0.15 - G * 0.4, R * cy + Math.sin(a) * R * ry - G * 0.5]); }
  cel(ctx, p, hair.base, hair.shade, INK, 0.4);
  ctx.fillStyle = hair.light; ctx.fillRect(Math.round(R * cx) + 1, Math.round(R * (cy - ry)) + 1, 2, 1);
}

interface HairStyle {
  back: (h: HC) => void;
  /** crown shell, painted before the headband */
  crown: (h: HC) => void;
  /** locks over the band and face, after the headband */
  fringe: (h: HC) => void;
  /** painted over everything but a hood (hair that hangs clear of any head item) */
  front?: (h: HC) => void;
}

const CAP: [number, number, number][] = [[-1.0, -0.4, 0], [-1.03, -0.95, 0], [-0.8, -1.2, 1], [-0.2, -1.28, 2], [0.5, -1.2, 3], [1.0, -0.98, 0], [1.05, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]];

const glints = (h: HC): void => {
  const { ctx, R, hair } = h;
  ctx.fillStyle = hair.light;
  ctx.fillRect(Math.round(R * 0.02), Math.round(-R * 1.0), 3, 1);
  ctx.fillRect(Math.round(R * 0.5), Math.round(-R * 1.0), 2, 1);
};
const sideburn = (h: HC): void => h.poly([[-0.62, -0.6], [-0.54, -0.1, 7], [-0.34, -0.55]], 0.4);
const cropBangs = (h: HC): void => { h.poly([[-0.02, -0.92], [0.12, -0.6, 5], [0.34, -0.9]], 0.4); h.poly([[0.5, -0.92], [0.78, -0.64, 6], [0.94, -0.86]], 0.4); sideburn(h); };

/** Stubble-toned shaved patch over the temple and behind the ear (undercut, shaved sides). */
function shavedSide(h: HC): void {
  const { ctx, R } = h;
  ctx.fillStyle = h.stubble;
  ctx.beginPath();
  ctx.moveTo(-R * 1.0, -R * 0.62); ctx.lineTo(-R * 0.42, -R * 0.62); ctx.lineTo(-R * 0.4, R * 0.0); ctx.lineTo(-R * 0.62, R * 0.0); ctx.lineTo(-R * 0.98, -R * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = h.hair.shade; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-R * 0.42, -R * 0.62); ctx.lineTo(-R * 0.4, R * 0.0); ctx.stroke();
}

const MALE: HairStyle[] = [
  // 0 short messy crop (the original crown)
  {
    back: (h) => backMass(h, 8, 0.8),
    crown: (h) => { h.poly(squash([[-0.98, -0.4, 0], [-0.95, -1.05, 0], [-0.78, -1.55, 1], [-0.4, -1.0, 0], [-0.12, -1.9, 2], [0.2, -1.08, 0], [0.62, -1.62, 3], [0.58, -1.0, 0], [1.14, -1.26, 4], [1.0, -0.78, 0], [1.02, -0.72, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-0.98, -0.68, 0]])); glints(h); },
    fringe: cropBangs,
  },
  // 1 swept back, with a short tail at the nape
  {
    back: (h) => {
      backMass(h, 8, 1.0);
      const { ctx, R, e, hair, G } = h;
      ctx.save(); ctx.translate(-R * 0.9, -R * 0.05);
      ribbon(ctx, 9, 4.5, hair.base, hair.shade, e.t + e.phase + 0.9, 2, 1.1, INK, G);
      ctx.restore();
    },
    crown: (h) => { h.poly(squash([[-1.0, -0.4, 0], [-1.3, -0.95, 1], [-0.7, -1.05, 0], [-1.0, -1.7, 2], [-0.2, -1.1, 0], [-0.35, -1.95, 3], [0.25, -1.1, 0], [0.3, -1.7, 4], [0.7, -1.0, 0], [1.1, -1.2, 5], [1.0, -0.76, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]])); glints(h); },
    fringe: cropBangs,
  },
  // 2 undercut: long swept-back top, shaved sides and nape
  {
    back: (h) => backShell(h, h.stubble, null),
    crown: (h) => { h.poly([[-1.0, -0.62, 0], [-1.1, -1.05, 1], [-0.85, -1.45, 2], [-0.4, -1.28, 0], [-0.3, -1.66, 3], [0.2, -1.3, 0], [0.38, -1.72, 4], [0.75, -1.25, 0], [1.12, -1.2, 5], [1.04, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-0.7, -0.68, 0]]); glints(h); },
    fringe: (h) => { shavedSide(h); h.poly([[0.3, -0.92], [0.62, -0.58, 5], [0.96, -0.9]], 0.4); },
  },
  // 3 top knot: tight cap, knot with a tie
  {
    back: (h) => backShell(h, h.hair.base, h.hair.shade),
    crown: (h) => {
      h.poly([[-1.0, -0.5, 0], [-1.03, -0.95, 0], [-0.7, -1.12, 1], [-0.1, -1.15, 2], [0.5, -1.12, 3], [1.04, -0.92, 0], [1.02, -0.76, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]);
      if (!bandOff(h)) { knot(h, -0.3, -1.5, 0.4, 0.36, 3); tie(h, -0.3, -1.16); }
    },
    fringe: sideburn,
  },
  // 4 shoulder-length, tied at the nape, side-parted fringe
  {
    back: (h) => {
      backMass(h, 8, 0.7);
      h.poly([[-0.85, -0.1, 0], [-1.3, 0.1, 0], [-1.65, 0.9, 1], [-1.5, 1.8, 2], [-1.15, 1.6, 3], [-0.98, 0.8, 0], [-0.7, 0.1, 0]], 0.5);
      tie(h, -0.92, 0.0, SCARF_SHADE);
    },
    crown: (h) => { h.poly([[-1.0, -0.4, 0], [-1.02, -1.0, 0], [-0.8, -1.3, 1], [-0.3, -1.22, 2], [0.2, -1.32, 3], [0.8, -1.16, 4], [1.04, -0.9, 0], [1.02, -0.74, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]); glints(h); },
    fringe: (h) => { h.poly([[-0.1, -0.94], [0.2, -0.5, 5], [0.62, -0.62, 6], [0.98, -0.9]], 0.4); sideburn(h); },
  },
  // 5 shaved sides, central ridge, braid at the back
  {
    back: (h) => { backShell(h, h.stubble, null); braid(h, -1.18, -0.2, 6, 0.2); },
    crown: (h) => { h.poly([[-0.8, -0.7, 0], [-0.86, -1.0, 1], [-0.5, -1.38, 2], [0.1, -1.46, 3], [0.6, -1.3, 4], [0.9, -1.0, 0], [0.9, -0.8, 0], [0.3, -0.86, 0], [-0.3, -0.76, 0]]); glints(h); },
    fringe: shavedSide,
  },
];

const FEMALE: HairStyle[] = [
  // 0 high ponytail, side-swept fringe
  {
    back: (h) => {
      backShell(h, h.hair.base, h.hair.shade);
      const dy = bandOff(h) ? 0.5 : 0;
      // the tail rises from the crown, arcs back and falls; its tip lifts in wind
      h.poly([[-0.7, -1.0 + dy, 0], [-1.15, -1.5 + dy, 0], [-1.8, -1.5 + dy, 1], [-2.25, -0.95 + dy, 2], [-2.4, -0.1 + dy, 3], [-2.05, 0.55 + dy, 4], [-1.88, -0.3 + dy, 0], [-1.6, -0.9 + dy, 0], [-1.15, -0.95 + dy, 0]], 0.5);
      if (h.hair.light) {
        h.ctx.fillStyle = h.hair.light;
        h.ctx.fillRect(Math.round(h.R * -1.6), Math.round(h.R * (-1.3 + dy)), 3, 1);
      }
    },
    crown: (h) => { h.poly(CAP); glints(h); if (!bandOff(h)) tie(h, -0.92, -0.95, SCARF_SHADE); },
    fringe: (h) => h.poly([[-0.1, -0.94], [0.4, -0.5, 5], [0.78, -0.62, 6], [1.02, -0.88]], 0.4),
  },
  // 1 side braid over the shoulder
  {
    back: (h) => backShell(h, h.hair.base, h.hair.shade),
    front: (h) => braid(h, -0.66, 0.3, 6, 0.6), // over the shoulder: drawn last, so it also hangs below a helm
    crown: (h) => { h.poly([[-1.02, -0.4, 0], [-1.05, -0.95, 0], [-0.8, -1.16, 1], [-0.2, -1.22, 2], [0.5, -1.14, 3], [1.0, -0.96, 0], [1.05, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]); glints(h); },
    fringe: (h) => { h.poly([[0.0, -0.94], [0.2, -0.52, 5], [0.62, -0.9]], 0.4); h.poly([[0.55, -0.92], [0.9, -0.56, 6], [1.02, -0.84]], 0.4); h.poly([[-0.64, -0.62], [-0.56, -0.05, 7], [-0.38, -0.5]], 0.4); },
  },
  // 2 bob
  {
    back: (h) => {
      const { ctx, R, G, wob, hair } = h;
      const hb: Pt[] = [[-R * 0.3, -R * 0.2]];
      for (let k = 0; k <= 8; k++) {
        const th = -1.0 - k * (3.0 / 8);
        const r = R * (k >= 5 ? 1.3 : 1.12);
        hb.push([Math.cos(th) * r - (k >= 5 ? G * 1.4 : 0), Math.sin(th) * r + (k >= 5 ? wob(k) * 0.3 - G * 0.8 : 0)]);
      }
      hb.push([-R * 0.7, R * 0.84], [-R * 0.2, R * 0.7]);
      cel(ctx, hb, hair.base, hair.shade, INK, 0.5);
    },
    crown: (h) => { h.poly([[-1.02, -0.4, 0], [-1.08, -0.95, 0], [-0.85, -1.24, 1], [-0.2, -1.3, 2], [0.5, -1.22, 3], [1.02, -0.98, 0], [1.05, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]); glints(h); },
    fringe: (h) => { h.poly([[0.1, -0.94], [0.5, -0.52, 5], [0.84, -0.6, 6], [1.02, -0.88]], 0.4); h.poly([[-0.84, -0.62], [-0.4, -0.58], [-0.34, 0.1], [-0.5, 0.62, 7], [-0.86, 0.7]], 0.5); },
  },
  // 3 long loose hair
  {
    back: (h) => {
      const { ctx, R, G, wob, hair, e } = h;
      const hb: Pt[] = [[-R * 0.2, -R * 0.2]];
      for (let k = 0; k <= 8; k++) {
        const th = -1.0 - k * (3.0 / 8);
        hb.push([Math.cos(th) * R * 1.12, Math.sin(th) * R * 1.12]);
      }
      const hem = R * 2.1;
      hb.push([-R * 1.12, R * 0.7], [-R * 1.22 - G * 2.5, hem * 0.7 + wob(2) * 0.3], [-R * 1.0 - G * 3, hem + wob(3) * 0.5 - G * 1.5], [-R * 0.6 - G * 2, hem * 0.9 + Math.sin(e.t * 3 + e.phase) * 0.8], [-R * 0.3, R * 0.9]);
      cel(ctx, hb, hair.base, hair.shade, INK, 0.5);
    },
    crown: (h) => { h.poly([[-1.04, -0.4, 0], [-1.08, -0.98, 0], [-0.84, -1.24, 1], [-0.2, -1.3, 2], [0.5, -1.2, 3], [1.02, -0.98, 0], [1.05, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]); glints(h); },
    fringe: (h) => { h.poly([[-0.05, -0.94], [0.1, -0.5, 5], [0.48, -0.9]], 0.4); h.poly([[0.46, -0.92], [0.78, -0.5, 6], [1.0, -0.84]], 0.4); h.poly([[-0.8, -0.62], [-0.4, -0.58], [-0.38, 0.3], [-0.52, 0.9, 7], [-0.84, 0.4]], 0.5); },
  },
  // 4 bun
  {
    back: (h) => backShell(h, h.hair.base, h.hair.shade),
    crown: (h) => {
      h.poly([[-1.02, -0.4, 0], [-1.04, -0.95, 0], [-0.8, -1.15, 1], [-0.2, -1.2, 2], [0.5, -1.14, 3], [1.0, -0.96, 0], [1.05, -0.78, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]]); glints(h);
      if (!bandOff(h)) { knot(h, -0.5, -1.48, 0.42, 0.4, 4); tie(h, -0.5, -1.12, SCARF_SHADE); }
    },
    fringe: (h) => { h.poly([[0.0, -0.94], [0.3, -0.54, 5], [0.7, -0.9]], 0.4); h.poly([[-0.64, -0.62], [-0.56, -0.05, 7], [-0.38, -0.5]], 0.4); },
  },
  // 5 pixie: short feathered crop, tapered sideburns, nape wisps
  {
    back: (h) => backMass(h, 6, 0.5),
    crown: (h) => { h.poly(squash([[-1.0, -0.4, 0], [-1.0, -1.05, 0], [-0.8, -1.5, 1], [-0.45, -1.06, 0], [-0.2, -1.66, 2], [0.15, -1.08, 0], [0.55, -1.5, 3], [0.8, -1.04, 0], [1.1, -1.12, 4], [1.04, -0.76, 0], [0.4, -0.86, 0], [-0.3, -0.76, 0], [-1.0, -0.68, 0]])); glints(h); },
    fringe: (h) => { h.poly([[-0.05, -0.92], [0.3, -0.5, 5], [0.5, -0.9]], 0.4); h.poly([[0.46, -0.92], [0.86, -0.56, 6], [1.04, -0.86]], 0.4); h.poly([[-0.62, -0.6], [-0.48, 0.18, 7], [-0.34, -0.5]], 0.4); },
  },
];

export const HAIRSTYLE_COUNT = { male: MALE.length, female: FEMALE.length };

/**
 * The head. Bone origin is the neck base; the skull centre is R-1 above it. Two constructions (male, female) chosen
 * by app.frame; face features, marks, facial hair and the hairstyle come from app. The off-white headband stays on
 * every hero. Nothing here depends on morphology or stage, so the face is the same person at every stage.
 */
export function paintHead(e: PaintEnv): void {
  const { ctx, dims, hair, gust: G, t, phase, skin, app } = e;
  const R = dims.R;
  const frame = app.frame;
  const style = (frame === 'female' ? FEMALE : MALE)[mod(app.hairStyle, 6)];
  const gear: Gear = e.headGear ?? null;
  const wob = (k: number): number => Math.sin(t * 3.2 + k * 1.7 + phase) * 1.1;
  ctx.translate(0.5, -2);
  ctx.translate(0, -R + 1);
  const fl = -e.fy * 1.4;
  const w = (k: number): number => (k === 0 ? 0 : wob(k) * 0.6 - G * 1.2 + fl);
  const h: HC = {
    e, ctx, R, G, gear, hair, skin, wob, w,
    stubble: mix(skin.base, hair.base, 0.6),
    poly: (pts, k = 0.45) => cel(ctx, pts.map(([x, y, kk]) => [R * x + (kk ? w(kk) * 0.5 : 0), R * y + (kk ? w(kk) : 0)] as Pt), hair.base, hair.shade, INK, k),
  };

  if (gear !== 'hood') style.back(h);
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

  // cheek blush
  ctx.fillStyle = skin.blush;
  ctx.fillRect(Math.round(R * 0.66), Math.round(R * 0.46), frame === 'female' ? 4 : 3, 2);
  marks(e, R);
  eyes(e);
  brows(e);
  noseDetail(e, R);
  facialHair(e, R);
  mouth(e, R);

  // hair front: the crown shell (not under a helm or hood), then the headband, then the locks over it
  if (gear !== 'helm' && gear !== 'hood') style.crown(h);
  cel(ctx, [[-R * 1.02, -R * 0.7], [-R * 0.3, -R * 0.82], [R * 0.55, -R * 0.9], [R * 1.04, -R * 0.84], [R * 1.04, -R * 0.62], [R * 0.55, -R * 0.68], [-R * 0.3, -R * 0.58], [-R * 1.02, -R * 0.46]], BAND, BAND_SHADE, INK, 0.5);
  ctx.fillStyle = BAND_SHADE;
  ctx.fillRect(Math.round(-R * 0.95), Math.round(-R * 0.66), 2, 3);
  if (gear !== 'helm' && gear !== 'hood') style.fringe(h);
  if (gear !== 'hood') style.front?.(h);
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
