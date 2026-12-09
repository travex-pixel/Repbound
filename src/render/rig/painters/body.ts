// The hero's body: torso, pelvis, arms, legs, hands and feet, built per frame (male and female are separate
// constructions with their own outlines, tapers and proportions) and shaped per muscle group from env.phys / env.dims.
// Definition (env.phys.definition) is drawn as cel-shade lines and highlights on top of the form; size changes the form.
import { INK } from '../palettes';
import type { PaintEnv } from './env';
import {
  FOREARM_F, FOREARM_M, SHIN_F, SHIN_M, THIGH_F, THIGH_M, UPPER_ARM_F, UPPER_ARM_M,
  arc, backAt, bodyCols, celP, defAlpha, frontAt, pathP, pen, poly, seg, tubeP, type Poly, type Prof, type Tone,
} from './shape';
import { blob } from './util';

const arm = (e: PaintEnv, fore: boolean): Prof => (e.dims.frame === 'female' ? (fore ? FOREARM_F : UPPER_ARM_F) : fore ? FOREARM_M : UPPER_ARM_M);
const legProf = (e: PaintEnv, shin: boolean): Prof => (e.dims.frame === 'female' ? (shin ? SHIN_F : THIGH_F) : shin ? SHIN_M : THIGH_M);

const farOf = (e: PaintEnv): Tone => bodyCols(e.skin).far;
const side = (e: PaintEnv, front: boolean): Tone => (front ? bodyCols(e.skin).near : bodyCols(e.skin).far);

// ------------------------------------------------------------------------------------------------ torso

// Torso stations (chest bone: origin at the neck base, +y toward the waist, +x the front): y, back half width, front half width.
const TY = new Float32Array(7);
const TB = new Float32Array(7);
const TF = new Float32Array(7);

/** Fill the torso edge stations for the env's frame. Male and female are separate constructions. */
export function torsoEdges(e: PaintEnv): void {
  const d = e.dims;
  const sw = d.sw, w = d.waist, T = d.torso, pec = d.pec, lat = d.lat;
  TY[0] = -0.6; TY[1] = 0.9; TY[2] = 0.2 * T; TY[3] = 0.38 * T; TY[4] = 0.58 * T; TY[5] = 0.8 * T; TY[6] = T;
  if (d.frame === 'female') {
    // narrow shoulders, a rounded bust, the waist drawn in above the hip, a flatter back with a lighter lat flare
    TF[0] = sw * 0.34; TF[1] = sw * 0.92; TF[2] = sw * 0.88 + pec * 0.5 + d.bust * 0.55; TF[3] = sw * 0.8 + pec * 0.8 + d.bust;
    TF[4] = w + (sw * 0.8 - w) * 0.25 + d.bust * 0.25; TF[5] = w * 0.92; TF[6] = w * 0.98 + 0.3;
    TB[0] = sw * 0.34; TB[1] = sw * 0.92; TB[2] = sw * 0.9 + lat * 0.6; TB[3] = sw * 0.84 + lat * 0.9;
    TB[4] = w + (sw * 0.84 - w) * 0.3 + lat * 0.4; TB[5] = w * 0.95 + lat * 0.1; TB[6] = w + 0.3;
  } else {
    // broad shoulders, a squared chest with a pec shelf, lats flaring from the armpit, a straight waist
    TF[0] = sw * 0.32; TF[1] = sw * 0.94; TF[2] = sw * 0.9 + pec * 0.55; TF[3] = sw * 0.86 + pec;
    TF[4] = w + (sw * 0.86 - w) * 0.45 + pec * 0.1; TF[5] = w + 0.5 + (sw * 0.86 - w) * 0.1; TF[6] = w + 0.4;
    TB[0] = sw * 0.32; TB[1] = sw * 0.94; TB[2] = sw * 0.92 + lat * 0.7; TB[3] = sw * 0.9 + lat;
    TB[4] = w + (sw * 0.9 - w) * 0.5 + lat * 0.55; TB[5] = w + 0.5 + lat * 0.2; TB[6] = w + 0.2;
  }
}

function at(v: Float32Array, y: number): number {
  if (y <= TY[0]) return v[0];
  for (let i = 0; i < 6; i++) if (y <= TY[i + 1]) return v[i] + (v[i + 1] - v[i]) * ((y - TY[i]) / (TY[i + 1] - TY[i]));
  return v[6];
}

/** The torso outline between y0 and y1 (chest bone), `pad` px wider on each side (clothing). */
export function torsoPoly(p: Poly, e: PaintEnv, pad: number, y0: number, y1: number): Poly {
  torsoEdges(e);
  p.reset();
  p.add(at(TF, y0) + pad, y0);
  for (let i = 0; i < 7; i++) if (TY[i] > y0 + 1e-6 && TY[i] < y1 - 1e-6) p.add(TF[i] + pad, TY[i]);
  p.add(at(TF, y1) + pad, y1);
  p.add(-(at(TB, y1) + pad), y1);
  for (let i = 6; i >= 0; i--) if (TY[i] > y0 + 1e-6 && TY[i] < y1 - 1e-6) p.add(-(TB[i] + pad), TY[i]);
  p.add(-(at(TB, y0) + pad), y0);
  return p;
}
export const torsoFront = (y: number): number => at(TF, y);
export const torsoBack = (y: number): number => at(TB, y);

/** Skin torso with neck. Chest bone: origin at the neck base, +y toward the waist. `def` draws the definition lines. */
export function paintTorsoSkin(e: PaintEnv, def = true): void {
  const { ctx, dims: d, skin } = e;
  const c = bodyCols(skin).near;
  const sw = d.sw;
  if (d.frame === 'female') {
    poly.reset(); poly.add(-sw * 0.45, -3.4); poly.add(1.5, -3.4); poly.add(1.9, 1.4); poly.add(-1.9, 1.4);
  } else {
    poly.reset(); poly.add(-sw * 0.5, -3.4); poly.add(1.8, -3.4); poly.add(2.2, 1.4); poly.add(-2.2, 1.4);
  }
  celP(ctx, poly, c.base, c.shade, INK, 0.5);
  torsoPoly(poly, e, 0, -0.6, d.torso);
  celP(ctx, poly, c.base, c.shade, INK, 0.38);
  if (def) paintTorsoDefinition(e, 1, c);
}

/**
 * Pec lines, abdominal blocks and lat edge in the chest bone. `k` scales visibility (1 on skin, about 0.4 on fitted
 * cloth). Each group's own definition decides its lines: chest (pecs), core (abs and obliques), back (lat edge).
 */
export function paintTorsoDefinition(e: PaintEnv, k: number, c: Tone = bodyCols(e.skin).near, fromY = 0): void {
  const { ctx, dims: d, phys, detail } = e;
  const female = d.frame === 'female';
  const T = d.torso;
  torsoEdges(e);
  const cx = d.sw * (female ? 0.14 : 0.1);
  const y3 = TY[3];
  const ac = defAlpha(phys.definition.chest) * k, aa = defAlpha(phys.definition.core) * k, al = defAlpha(phys.definition.back) * k;
  ctx.save();
  if (ac > 0 && fromY < y3 + 1) {
    // lower pec edge and the sternum; the female frame keeps the line soft under the bust
    pen(ctx, c.line, ac * (female ? 0.7 : 1), detail);
    arc(ctx, TF[3] - 0.5, y3 - 0.2, cx + (TF[3] - cx) * 0.5, y3 + 1.5 + d.pec * 0.25, cx + 0.4, y3 + 0.9);
    pen(ctx, farOf(e).line, ac * 0.7 * (female ? 0.7 : 1), detail);
    arc(ctx, cx - 0.4, y3 + 0.9, cx - (cx + TB[3]) * 0.4, y3 + 1.3, -TB[3] * 0.7, y3 - 0.1);
    if (ac > 0.45 && !female) { pen(ctx, c.line, ac * 0.8, detail); seg(ctx, cx, 2.2, cx, y3 + 0.7); }
    if (ac > 0.4) { pen(ctx, c.light, ac * 0.7, detail); seg(ctx, TF[2] - 1.8, TY[2] + 0.3, TF[2] - 0.3, TY[2] + 1.3); }
  }
  if (aa > 0) {
    // abdominal blocks: centre line and three rows
    const y0 = y3 + 1.9, hw = d.waist * (female ? 0.5 : 0.58);
    pen(ctx, c.line, aa * (female ? 0.8 : 1), detail);
    seg(ctx, cx, y0, cx, T - 0.2);
    for (let r = 0; r < 3; r++) {
      const yy = y0 + (T - y0) * (0.26 + 0.31 * r);
      if (yy > fromY) seg(ctx, cx - hw, yy, cx + hw, yy);
    }
    if (detail > 1) {
      pen(ctx, c.line, aa * 0.7, detail);
      arc(ctx, -hw - 1.2, y0 + 0.5, -hw - 0.4, (y0 + T) / 2, -hw - 1.4, T - 0.6);
      arc(ctx, hw + 1.4, y0 + 0.5, hw + 0.6, (y0 + T) / 2, hw + 1.4, T - 0.6);
      pen(ctx, c.light, aa * 0.6, detail);
      seg(ctx, cx + 0.6, y0 + 0.8, cx + hw - 0.4, y0 + 0.8);
      seg(ctx, cx + 0.6, y0 + (T - y0) * 0.31 + 0.8, cx + hw - 0.4, y0 + (T - y0) * 0.31 + 0.8);
    }
  }
  if (al > 0) {
    // lat edge: a line just inside the back edge, from the armpit to the waist
    pen(ctx, farOf(e).line, al, detail);
    arc(ctx, -TB[3] + 1.2, y3 + 0.2, -TB[4] + 1.6 - d.lat * 0.25, (TY[4] + y3) / 2, -TB[5] + 1.1, TY[5]);
    if (detail > 1) { pen(ctx, farOf(e).light, al * 0.7, detail); seg(ctx, -TB[3] + 2.6, y3 - 0.8, -TB[3] + 3.4, y3 + 1); }
  }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ pelvis

/** Hip block outline (pelvis bone: origin at the waist, +y down), `pad` px larger (clothing). Male and female are separate. */
export function pelvisPoly(p: Poly, e: PaintEnv, pad: number): Poly {
  const d = e.dims;
  const w = d.waist, h = d.hip, gl = d.glute;
  p.reset();
  if (d.frame === 'female') {
    // wide hips, a rounded high glute behind, the thigh line flowing out of the hip
    p.add(w + 0.5 + pad, -1.5 - pad); p.add(h * 0.96 + pad, 0.2); p.add(h + pad, 1.7); p.add(h * 0.86 + pad * 0.5, 3.4 + pad * 0.5);
    p.add(-(h * 0.8 + gl * 0.85 + pad * 0.5), 3.5 + pad * 0.5); p.add(-(h + gl + pad), 2.0); p.add(-(h * 0.94 + gl * 0.55 + pad), 0.3);
    p.add(-(w + 0.5 + pad), -1.5 - pad);
  } else {
    // narrow hips on a straight waist, a flat glute
    p.add(w + 0.6 + pad, -1.5 - pad); p.add(h * 0.94 + pad, 1.0); p.add(h * 0.9 + pad, 3.2 + pad * 0.5);
    p.add(-(h * 0.86 + gl * 0.7 + pad * 0.5), 3.4 + pad * 0.5); p.add(-(h + gl * 0.9 + pad), 2.0); p.add(-(h * 0.95 + gl * 0.4 + pad), 0.6);
    p.add(-(w + 0.6 + pad), -1.5 - pad);
  }
  return p;
}

/** Hip block in the pelvis bone, in the given cloth (trousers, shorts). */
export function paintPelvis(e: PaintEnv, cloth: string, shade: string): void {
  celP(e.ctx, pelvisPoly(poly, e, 0.2), cloth, shade);
}

// ------------------------------------------------------------------------------------------------ arms

/** Deltoid cap in the upper-arm bone: a rounded mass on the shoulder, outlined so the separation from the pec reads. */
export function paintDeltCap(e: PaintEnv, col: string, shd: string, line: string, lineA: number, pad = 0): void {
  const { ctx, dims: d } = e;
  const r = d.delt + pad, cy = d.delt * 0.28;
  poly.reset();
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.62 + (i / 8) * Math.PI * 1.24;
    poly.add(0.3 + Math.sin(a) * r, cy - Math.cos(a) * r * 0.78 + r * 0.55);
  }
  celP(ctx, poly, col, shd, null, 0.35);
  if (lineA > 0) {
    ctx.save();
    pen(ctx, line, lineA, e.detail);
    pathP(ctx, poly);
    ctx.stroke();
    ctx.restore();
  }
}

export function paintArmSkin(e: PaintEnv, part: 'upper' | 'fore', front: boolean): void {
  const { ctx, dims: d, phys, detail } = e;
  const c = side(e, front);
  const fore = part === 'fore';
  const P = arm(e, fore);
  const L = fore ? d.foreL : d.upperL;
  const s = fore ? d.s.forearms : d.s.arms;
  const w = fore ? d.fw : d.aw;
  celP(ctx, tubeP(poly, L, P, s, w), c.base, c.shade);
  if (!fore) {
    const dd = defAlpha(phys.definition.shoulders);
    paintDeltCap(e, c.base, c.shade, c.line, 0.3 + 0.7 * dd);
    const da = defAlpha(phys.definition.arms);
    if (da > 0) {
      ctx.save();
      const ff = frontAt(P, s, w, 0.4), bb = backAt(P, s, w, 0.4);
      // biceps peak: a highlight on the crown and a crease under it; triceps: the long head's edge behind
      pen(ctx, c.light, da, detail);
      seg(ctx, ff - 1.1, L * 0.26, ff - 0.9, L * 0.42);
      pen(ctx, c.line, da, detail);
      arc(ctx, ff - 0.2, L * 0.56, ff - 1.6, L * 0.6, frontAt(P, s, w, 0.72) - 1.1, L * 0.68);
      seg(ctx, -bb + 1.1, L * 0.24, -backAt(P, s, w, 0.62) + 0.9, L * 0.62);
      if (detail > 1) { pen(ctx, c.light, da * 0.7, detail); seg(ctx, -bb + 1.9, L * 0.3, -bb + 2.1, L * 0.45); seg(ctx, ff - 2.3, L * 0.34, ff - 2.1, L * 0.5); }
      ctx.restore();
    }
  } else {
    const da = defAlpha(phys.definition.forearms);
    if (da > 0) {
      ctx.save();
      // the line between the flexor and extensor masses, and a highlight on the brachioradialis
      pen(ctx, c.line, da, detail);
      seg(ctx, 0.1, L * 0.16, -0.4, L * 0.74);
      pen(ctx, c.light, da * 0.9, detail);
      seg(ctx, frontAt(P, s, w, 0.2) - 1, L * 0.14, frontAt(P, s, w, 0.45) - 0.9, L * 0.4);
      if (detail > 1) { pen(ctx, c.line, da * 0.7, detail); seg(ctx, -backAt(P, s, w, 0.3) + 1, L * 0.2, -backAt(P, s, w, 0.7) + 0.8, L * 0.8); }
      ctx.restore();
    }
  }
}

export function paintHandSkin(e: PaintEnv, front: boolean): void {
  const { ctx, dims: d } = e;
  const c = side(e, front);
  blob(ctx, 0, d.handR * 0.6, d.handR, c.base, c.shade, INK, 6);
}

// ------------------------------------------------------------------------------------------------ legs

/**
 * A leg part in skin, or in cloth when `pants` is given (trousers, shorts): thigh tube with the quad sweep, shin tube with the
 * calf peak. Definition lines on skin; subtle on cloth.
 */
export function paintLegSkin(e: PaintEnv, part: 'thigh' | 'shin', front: boolean, pants: string | null, pantsShade: string | null): void {
  const { ctx, dims: d } = e;
  const c = side(e, front);
  const shin = part === 'shin';
  const P = legProf(e, shin);
  const L = shin ? d.shinL : d.thighL;
  const s = shin ? d.s.calves : d.s.thighs;
  const w = shin ? d.cw : d.tw;
  const cloth = pants !== null && !shin;
  celP(ctx, tubeP(poly, L, P, s, w), cloth ? (front ? pants : c.shade) : c.base, cloth ? pantsShade : c.shade);
  paintLegDefinition(e, shin, cloth ? 0.4 : 1, cloth ? pantsShade ?? c.line : c.line, c.light, front);
}

/** Quad sweep and teardrop on the thigh, calf peak and crease on the shin, in the leg bone. */
export function paintLegDefinition(e: PaintEnv, shin: boolean, k: number, line: string, light: string, front: boolean, fromT = 0): void {
  const { ctx, dims: d, phys, detail } = e;
  const P = legProf(e, shin);
  const L = shin ? d.shinL : d.thighL;
  const s = shin ? d.s.calves : d.s.thighs;
  const w = shin ? d.cw : d.tw;
  const a = defAlpha(shin ? phys.definition.calves : phys.definition.thighs) * k * (front ? 1 : 0.8);
  if (a <= 0) return;
  ctx.save();
  if (!shin) {
    const t0 = Math.max(0.08, fromT);
    const ff = frontAt(P, s, w, 0.3);
    // quad sweep: the outer quad's edge curving down the front of the thigh to the knee
    pen(ctx, line, a, detail);
    arc(ctx, frontAt(P, s, w, t0) - 0.6, L * t0, ff - 1.7, L * (t0 + 0.3), frontAt(P, s, w, 0.88) - 0.5, L * 0.9);
    pen(ctx, light, a * 0.9, detail);
    seg(ctx, ff - 1.3, L * Math.max(0.32, fromT + 0.04), ff - 1.1, L * Math.max(0.46, fromT + 0.18));
    if (detail > 1) {
      pen(ctx, line, a * 0.8, detail);
      arc(ctx, -backAt(P, s, w, 0.45) + 0.9, L * 0.4, -backAt(P, s, w, 0.6) + 1.3, L * 0.6, -backAt(P, s, w, 0.85) + 0.7, L * 0.86);
      arc(ctx, 0.4, L * 0.66, -0.6, L * 0.76, 0.2, L * 0.92);
    }
  } else {
    const bk = backAt(P, s, w, 0.28);
    // calf diamond: the split between the two heads, and a highlight on the peak
    pen(ctx, line, a, detail);
    arc(ctx, -bk * 0.82, L * 0.12, -bk * 0.2 + 0.4, L * 0.38, -backAt(P, s, w, 0.62) * 0.7, L * 0.62);
    pen(ctx, light, a * 0.9, detail);
    seg(ctx, -bk + 1.1, L * 0.2, -bk + 1.3, L * 0.34);
    pen(ctx, line, a * 0.8, detail);
    seg(ctx, frontAt(P, s, w, 0.3) - 0.6, L * 0.14, frontAt(P, s, w, 0.6) - 0.5, L * 0.5);
    if (detail > 1) { pen(ctx, light, a * 0.7, detail); seg(ctx, frontAt(P, s, w, 0.3) - 1.4, L * 0.18, frontAt(P, s, w, 0.5) - 1.2, L * 0.42); }
  }
  ctx.restore();
}

/** Bare foot (stage 0 wraps are added by the outfit). Foot bone: origin at the ankle. */
export function paintFootSkin(e: PaintEnv, front: boolean): void {
  const { ctx } = e;
  const c = side(e, front);
  poly.reset();
  if (e.dims.frame === 'female') { poly.add(-2, -1.4); poly.add(1.6, -1.4); poly.add(4.6, 1.1); poly.add(4.8, 2.7); poly.add(-2, 2.7); }
  else { poly.add(-2.2, -1.4); poly.add(1.8, -1.4); poly.add(4.8, 1.2); poly.add(5, 2.8); poly.add(-2.2, 2.8); }
  celP(ctx, poly, c.base, c.shade);
}
