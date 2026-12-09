// Stage base outfits. The renderer picks one from (stage, family palette); equipped item layers cover parts of it.
// Evolution must read from silhouette: stage 1 adds a belt/sash with tails, stage 2 a shoulder piece and coat or
// tassets, stage 3 a full cape / long coat / robe and a family aura.

import type { TrainingBottom, TrainingTop } from '../../../core/types';
import { mix } from '../../engine/math';
import { INK } from '../palettes';
import { paintDeltCap, paintLegDefinition, paintTorsoDefinition, pelvisPoly, torsoBack, torsoEdges, torsoFront, torsoPoly } from './body';
import type { PaintEnv } from './env';
import { FOREARM_F, FOREARM_M, SHIN_F, SHIN_M, THIGH_F, THIGH_M, UPPER_ARM_F, UPPER_ARM_M, celP, poly, tubeP, type Poly, type Prof, type Tone } from './shape';
import { band, blob, cel, farTone, lightOf, ribbon, shadeOf } from './util';
import type { Pt } from './util';

export type Bodice = 'tunic' | 'vest' | 'jacket' | 'plate' | 'gi' | 'robe';
export type Sleeve = 'short' | 'long' | 'wide';
export type Bracer = 'wrap' | 'leather' | 'steel' | 'silver' | 'flare';
export type Skirt = 'tunic' | 'apron' | 'tassets' | 'tassetsLong' | 'tails' | 'long';
export type Back = 'none' | 'sash' | 'tail' | 'fur' | 'ribbons';
export type Boots = 'wraps' | 'leather' | 'steel' | 'light' | 'sandal';

export interface Garb {
  bodice: Bodice;
  top: string; topS: string;
  trim: string;
  under: string; underS: string;
  sleeve: Sleeve; sleeveC: string; sleeveS: string;
  bracer: Bracer; bracerC: string; bracerS: string;
  /** 0 none, 1 front shoulder, 2 both, 3 cloth mantle both */
  pauldron: 0 | 1 | 2 | 3;
  pauldronC: string; pauldronS: string;
  skirt: Skirt | null;
  pants: string; pantsS: string; wide: boolean; greaves: boolean;
  boots: Boots; bootC: string; bootS: string;
  back: Back; backC: string; backS: string;
  belt: string;
  collar: 'none' | 'high' | 'fur' | 'gorget';
  halo: boolean;
  spikes: boolean;
  /** lighter pants tone, and the bodice's tones for definition lines drawn on it */
  pantsL: string;
  topTone: Tone;
}

const tone = (c: string, front: boolean): string => (front ? c : farTone(c));

export function garbFor(e: PaintEnv): Garb {
  const { pal, stage } = e;
  const fam = pal.family;
  const cloth = pal.cloth, clothS = pal.clothShade;
  const g: Garb = {
    bodice: 'tunic', top: cloth, topS: clothS, trim: pal.p, under: cloth, underS: clothS,
    sleeve: 'short', sleeveC: cloth, sleeveS: clothS,
    bracer: 'wrap', bracerC: '#e6dcc4', bracerS: '#bdb394',
    pauldron: 0, pauldronC: pal.s, pauldronS: pal.ss,
    skirt: 'tunic', pants: '#715039', pantsS: '#4d3426', wide: false, greaves: false,
    boots: 'wraps', bootC: pal.leather, bootS: pal.leatherShade,
    back: 'none', backC: pal.p, backS: pal.ps, belt: pal.leather, collar: 'none', halo: false, spikes: false,
    pantsL: '', topTone: { base: '', shade: '', line: '', light: '' },
  };
  if (stage === 0) return finish(g);
  const steel = lightOf(pal.s, 0.2);
  if (fam === 'iron') {
    const vest = mix(pal.p, '#3a2418', 0.35);
    g.pants = '#4e4a52'; g.pantsS = '#34313a';
    if (stage === 1) {
      Object.assign(g, { bodice: 'vest', top: vest, topS: shadeOf(vest), trim: pal.a, bracer: 'leather', bracerC: pal.leather, bracerS: pal.leatherShade, boots: 'leather', belt: pal.leatherShade, back: 'sash', backC: pal.ps, backS: shadeOf(pal.ps) });
    } else if (stage === 2) {
      Object.assign(g, { bodice: 'plate', top: pal.s, topS: pal.ss, trim: pal.p, bracer: 'steel', bracerC: pal.s, bracerS: pal.ss, pauldron: 1, skirt: 'tassets', boots: 'steel', bootC: pal.s, bootS: pal.ss, belt: pal.p, back: 'tail', backC: pal.p, backS: pal.ps, collar: 'high', pants: '#3e3a44', pantsS: '#2a2830' });
    } else {
      Object.assign(g, { bodice: 'plate', top: steel, topS: pal.ss, trim: pal.a, bracer: 'steel', bracerC: steel, bracerS: pal.ss, pauldron: 2, pauldronC: steel, skirt: 'tassetsLong', greaves: true, boots: 'steel', bootC: steel, bootS: pal.ss, belt: pal.p, back: 'fur', backC: '#d8cdb8', backS: '#a99d86', collar: 'gorget', spikes: true, pants: '#2f2c36', pantsS: '#1f1d25' });
    }
  } else if (fam === 'flow') {
    g.pants = '#e3d8bb'; g.pantsS = '#b9ad8a'; g.boots = 'sandal'; g.bootC = pal.leatherShade; g.bootS = shadeOf(pal.leatherShade);
    if (stage === 1) {
      Object.assign(g, { bodice: 'gi', top: pal.p, topS: pal.ps, trim: pal.s, bracer: 'wrap', belt: pal.s, back: 'sash', backC: pal.s, backS: pal.ss, skirt: 'apron', collar: 'high' });
    } else if (stage === 2) {
      Object.assign(g, { bodice: 'gi', top: pal.p, topS: pal.ps, trim: pal.s, pauldron: 3, pauldronC: pal.p, pauldronS: pal.ps, under: pal.a, underS: shadeOf(pal.a), sleeve: 'wide', sleeveC: pal.p, sleeveS: pal.ps, bracer: 'flare', bracerC: pal.p, bracerS: pal.ps, belt: pal.s, wide: true, skirt: 'tails', back: 'tail', backC: pal.s, backS: pal.ss });
    } else {
      Object.assign(g, { bodice: 'robe', top: pal.p, topS: pal.ps, trim: pal.s, under: pal.a, underS: shadeOf(pal.a), sleeve: 'wide', sleeveC: pal.p, sleeveS: pal.ps, bracer: 'flare', bracerC: pal.s, bracerS: pal.ss, pauldron: 3, pauldronC: pal.s, pauldronS: pal.ss, belt: pal.s, wide: true, skirt: 'long', back: 'ribbons', backC: pal.s, backS: pal.ss, collar: 'high', halo: true });
    }
  } else {
    // gale and balanced share the coat shape; balanced is neutral parchment and slate
    const jacket = fam === 'gale' ? mix(pal.p, '#0b3a44', 0.22) : pal.p;
    g.pants = fam === 'gale' ? '#2c3b5c' : '#4d5a68'; g.pantsS = shadeOf(g.pants);
    g.boots = 'light'; g.bootC = fam === 'gale' ? '#e6edf0' : '#cfc6b4'; g.bootS = shadeOf(g.bootC, 0.2);
    if (stage === 1) {
      Object.assign(g, { bodice: 'jacket', top: jacket, topS: shadeOf(jacket, 0.3), trim: pal.s, bracer: 'silver', bracerC: lightOf(pal.s, 0.3), bracerS: pal.ss, belt: pal.s, back: 'sash', backC: pal.s, backS: pal.ss, skirt: 'tunic' });
    } else if (stage === 2) {
      Object.assign(g, { bodice: 'jacket', top: pal.p, topS: pal.ps, trim: pal.s, sleeve: 'long', sleeveC: pal.p, sleeveS: pal.ps, bracer: 'silver', bracerC: lightOf(pal.s, 0.3), bracerS: pal.ss, pauldron: 3, pauldronC: pal.s, pauldronS: pal.ss, belt: pal.s, skirt: 'tails', back: 'tail', backC: pal.p, backS: pal.ps, collar: 'high' });
    } else {
      Object.assign(g, { bodice: 'robe', top: pal.p, topS: pal.ps, trim: pal.s, sleeve: 'long', sleeveC: pal.p, sleeveS: pal.ps, bracer: 'silver', bracerC: lightOf(pal.s, 0.3), bracerS: pal.ss, pauldron: 3, pauldronC: pal.s, pauldronS: pal.ss, belt: pal.s, skirt: 'long', back: 'ribbons', backC: pal.p, backS: pal.ps, collar: 'high', under: lightOf(pal.p, 0.5), underS: lightOf(pal.p, 0.2) });
    }
  }
  // hybrid accents: the secondary family's colour on belt/lining, and one signature piece from stage 2
  if (pal.secondaryFamily) {
    g.belt = pal.a2;
    if (stage >= 2) {
      if (pal.secondaryFamily === 'iron' && g.pauldron === 0) { g.pauldron = 1; g.pauldronC = '#59616f'; g.pauldronS = '#3a404c'; }
      if (pal.secondaryFamily === 'gale' && g.back !== 'ribbons') g.back = 'ribbons';
      if (pal.secondaryFamily === 'flow') g.trim = '#d9a945';
    }
    if (stage >= 1 && g.back === 'sash') g.backC = pal.a2;
  }
  return finish(g);
}

/** Fill the derived tones once the outfit is settled (garbFor runs once per look: the rig caches it). */
function finish(g: Garb): Garb {
  g.pantsL = lightOf(g.pants, 0.22);
  g.topTone = { base: g.top, shade: g.topS, line: g.topS, light: lightOf(g.top, 0.22) };
  return g;
}

// ------------------------------------------------------------------------------------------------ torso

const FR_DOWN = [0.2, 0.38, 0.58, 0.8] as const;
const FR_UP = [0.8, 0.58, 0.38, 0.2] as const;

/** Garment outline over the torso: the frame's torso shape `pad` px larger, from the V-neck at `v` down to `hem`. */
function garmentPoly(p: Poly, e: PaintEnv, pad: number, hem: number, v: number): Poly {
  const sw = e.dims.sw;
  torsoEdges(e);
  p.reset();
  p.add(-sw * 0.3, -0.5); p.add(sw * 0.1, v); p.add(sw * 0.5, -0.3);
  p.add(torsoFront(0.8) + pad, 0.8);
  const T = e.dims.torso;
  for (let i = 0; i < 4; i++) { const f = FR_DOWN[i]; p.add(torsoFront(f * T) + pad, f * T); }
  p.add(torsoFront(Math.min(hem, T)) + pad + 0.4, hem);
  p.add(-(torsoBack(Math.min(hem, T)) + pad + 0.4), hem);
  for (let i = 0; i < 4; i++) { const f = FR_UP[i]; p.add(-(torsoBack(f * T) + pad), f * T); }
  p.add(-(torsoBack(0.8) + pad), 0.8);
  return p;
}

export function paintTorsoOutfit(e: PaintEnv, g: Garb): void {
  const { ctx, dims: d, stage } = e;
  const sw = d.sw + d.bulk * 0.5, T = d.torso, w = d.waist + d.bulk * 0.4;
  const hem = g.bodice === 'tunic' ? T + 3 : g.bodice === 'vest' ? T + 2.4 : g.bodice === 'jacket' ? T + 2.5 : g.bodice === 'plate' ? T + 0.5 : T + 2;
  const v = g.bodice === 'plate' ? 3.5 : 5.2;
  const pad = 0.6 + d.bulk * 0.5;
  if (g.bodice === 'vest') celP(ctx, garmentPoly(poly, e, pad - 0.1, T + 1, 0), g.under, g.underS);
  celP(ctx, garmentPoly(poly, e, pad, hem, v), g.top, g.topS);
  // fitted garments show the physique: subtle pec lines, abdominal blocks and lat edge
  if (g.bodice === 'tunic' || g.bodice === 'vest' || g.bodice === 'jacket') paintTorsoDefinition(e, 0.4, g.topTone);
  const mid = Math.round(T * 0.5);
  switch (g.bodice) {
    case 'tunic': {
      // patch + stitches, rope belt
      cel(ctx, [[-sw * 0.5, mid - 2], [-sw * 0.5 + 3.4, mid - 2], [-sw * 0.5 + 3.4, mid + 1.4], [-sw * 0.5, mid + 1.4]], e.pal.p, e.pal.ps, INK, 0);
      ctx.fillStyle = '#c9b88e';
      for (let i = 0; i < 3; i++) ctx.fillRect(sw * 0.15 + i * 1.6, mid - 1 + (i % 2), 1, 2);
      break;
    }
    case 'vest':
      ctx.fillStyle = g.trim;
      ctx.fillRect(Math.round(sw * 0.2), mid - 1, 1, 1);
      ctx.fillRect(Math.round(-sw * 0.3), mid, 1, 1);
      ctx.fillRect(Math.round(sw * 0.4), mid + 2, 1, 1);
      break;
    case 'plate': {
      // chest plate: trim outline, centre ridge, rivets, ember rune at stage 3
      ctx.strokeStyle = g.trim; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-sw * 0.8, 3); ctx.lineTo(sw * 0.85, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sw * 0.1, v); ctx.lineTo(sw * 0.1, T - 1); ctx.stroke();
      ctx.fillStyle = g.trim;
      ctx.fillRect(Math.round(-sw * 0.6), 5, 1, 1); ctx.fillRect(Math.round(sw * 0.65), 5, 1, 1);
      if (stage === 3) { ctx.fillStyle = e.pal.glow; ctx.fillRect(Math.round(sw * 0.1) - 1, mid, 3, 1); ctx.fillRect(Math.round(sw * 0.1), mid - 1, 1, 3); }
      break;
    }
    case 'jacket': case 'gi': case 'robe': {
      ctx.strokeStyle = g.trim; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-sw * 0.3, -0.5); ctx.lineTo(sw * 0.1, v); ctx.lineTo(sw * 0.5, -0.3); ctx.stroke();
      if (g.bodice !== 'jacket') { ctx.beginPath(); ctx.moveTo(sw * 0.1, v); ctx.lineTo(w * 0.3, hem - 1); ctx.stroke(); }
      if (g.under !== g.top) {
        cel(ctx, [[-sw * 0.3, -0.4], [sw * 0.1, v + 0.3], [sw * 0.5, -0.3], [sw * 0.5, 1.2], [sw * 0.1, v + 2], [-sw * 0.3, 1.2]], g.under, g.underS, null);
      }
      break;
    }
  }
  // belt
  if (g.bodice !== 'plate' || stage < 3) {
    const by = T - 2.2;
    const bf = torsoFront(by) + pad + 0.4, bb = torsoBack(by) + pad + 0.4;
    cel(ctx, [[-bb, by], [bf, by], [bf, by + 2.2 + (stage >= 2 ? 0.8 : 0)], [-bb, by + 2.2 + (stage >= 2 ? 0.8 : 0)]], g.belt, shadeOf(g.belt, 0.3));
    if (stage >= 1) { ctx.fillStyle = e.pal.a; ctx.fillRect(Math.round(w * 0.3), Math.round(by + 0.4), 2, 2); }
  } else {
    cel(ctx, [[-w - 1, T - 2.6], [w + 1.4, T - 2.6], [w + 1.4, T], [-w - 1, T]], g.belt, shadeOf(g.belt, 0.3));
  }
  // collar
  if (g.collar === 'high') cel(ctx, [[-sw * 0.5, -2.6], [sw * 0.55, -2.8], [sw * 0.6, 0.4], [-sw * 0.45, 0.6]], g.trim, shadeOf(g.trim, 0.3));
  if (g.collar === 'gorget') cel(ctx, [[-sw * 0.8, -1.6], [sw * 0.85, -1.8], [sw * 0.95, 1.6], [-sw * 0.85, 1.8]], g.top, g.topS);
  if (g.collar === 'fur') for (let i = 0; i < 6; i++) blob(ctx, -sw * 0.8 + i * sw * 0.32, -0.8 + (i % 2) * 0.6, 2.1, '#e6dcc6', '#b8ad94', INK, 5);
}

// ------------------------------------------------------------------------------------------------ pelvis skirt

/** Drawn in the pelvis bone, after the front leg. */
export function paintSkirt(e: PaintEnv, g: Garb): void {
  const { ctx, dims: d, t, gust, phase } = e;
  if (!g.skirt) return;
  const w = Math.max(d.waist, d.hip * 0.82) + d.bulk * 0.4;
  const sway = Math.sin(t * 2 + phase) * 0.6 - gust * 3;
  switch (g.skirt) {
    case 'tunic': break; // the tunic hem is part of the bodice
    case 'apron': {
      // a hanging cloth panel front and back of the hips: reads as a longer shape below the belt
      cel(ctx, [[-w - 1, 0.2], [w + 1.4, 0.2], [w + 5.6 + sway * 0.4, 13], [-w - 5.2 + sway * 0.4, 13]], g.top, g.topS, INK, 0.3);
      ctx.fillStyle = g.trim; ctx.fillRect(Math.round(-w - 4.5), 11, Math.round(w * 2 + 9), 1);
      break;
    }
    case 'tassets':
    case 'tassetsLong': {
      const L = g.skirt === 'tassets' ? 5.5 : 7.5;
      for (let i = 0; i < 3; i++) {
        const x = -w + 1 + i * (w * 0.95);
        cel(ctx, [[x, 0.4], [x + w * 0.9, 0.4], [x + w * 0.8 + sway * 0.3, L], [x + 0.4 + sway * 0.3, L - 0.8]], g.top, g.topS);
        ctx.fillStyle = g.trim; ctx.fillRect(Math.round(x + 1), Math.round(L - 1.4), Math.max(1, Math.round(w * 0.6)), 1);
      }
      break;
    }
    case 'tails': {
      // coat front flap over the front thigh, and a back flap
      cel(ctx, [[-w - 1, 0.4], [-w * 0.2, 0.4], [-w * 0.2 + sway * 0.4, 12], [-w - 3.5 + sway * 0.4, 12.5]], g.top, g.topS);
      cel(ctx, [[w * 0.1, 0.4], [w + 3, 0.4], [w + 3.5 + sway * 0.4, 11.5], [w * 0.2 + sway * 0.3, 12]], g.top, g.topS);
      ctx.fillStyle = g.trim; ctx.fillRect(Math.round(w * 0.2), 10, Math.round(w + 3), 1);
      break;
    }
    case 'long': {
      const L = d.thighL + d.shinL - 1.5;
      const sx = sway * 1.2;
      const pts: Pt[] = [[-w - 1.2, 0.2], [w + 1.8, 0.2], [w + 4.6 + sx, L * 0.55], [w + 5.6 + sx * 1.4, L], [w * 0.1 + sx * 1.2, L + 1.2], [-w - 4.4 + sx * 1.2, L - 0.4], [-w - 3.4 + sx, L * 0.55]];
      cel(ctx, pts, g.top, g.topS, INK, 0.3);
      // front opening
      cel(ctx, [[w * 0.35, 0.4], [w * 0.9, 0.4], [w + 5 + sx * 1.3, L], [w * 0.3 + sx * 1.2, L + 0.6]], lightOf(g.top, 0.12), null, null);
      ctx.strokeStyle = g.trim; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(w * 0.3 + sx * 1.2, L + 0.8); ctx.lineTo(w + 5.8 + sx * 1.4, L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.35, 0.6); ctx.lineTo(w * 0.3 + sx * 1.2, L); ctx.stroke();
      break;
    }
  }
}

// ------------------------------------------------------------------------------------------------ arms

const armProf = (e: PaintEnv, fore: boolean): Prof => (e.dims.frame === 'female' ? (fore ? FOREARM_F : UPPER_ARM_F) : fore ? FOREARM_M : UPPER_ARM_M);
const legProf = (e: PaintEnv, shin: boolean): Prof => (e.dims.frame === 'female' ? (shin ? SHIN_F : THIGH_F) : shin ? SHIN_M : THIGH_M);

export function paintUpperArmOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx, dims: d } = e;
  const aw = d.aw;
  const sl = g.sleeve === 'short' ? 0.5 : 0.85;
  const sc = tone(g.sleeveC, front), ss = tone(g.sleeveS, front);
  if (e.stage === 0 || g.bodice !== 'plate' || g.sleeve !== 'short') {
    if (g.sleeve === 'wide') {
      cel(ctx, [[-aw / 2 - 0.6, 0], [aw / 2 + 0.6, 0], [aw / 2 + 2.4, d.upperL + 0.5], [-aw / 2 - 2.4, d.upperL + 0.5]], sc, ss);
    } else {
      // the sleeve follows the arm (biceps, triceps) and wraps the deltoid
      paintDeltCap(e, sc, ss, ss, 0.5, 0.5);
      celP(ctx, tubeP(poly, d.upperL, armProf(e, false), d.s.arms, aw, 0, sl, 0.7), sc, ss);
      if (g.bodice === 'jacket' && g.sleeve === 'long') band(ctx, d.upperL, aw + 1.6, aw + 1.4, sl - 0.1, sl, tone(g.trim, front), null);
    }
  } else {
    paintDeltCap(e, tone(g.under, front), tone(g.underS, front), tone(g.underS, front), 0.5, 0.4);
    celP(ctx, tubeP(poly, d.upperL, armProf(e, false), d.s.arms, aw, 0, 0.45, 0.7), tone(g.under, front), tone(g.underS, front));
  }
}

/** Shoulder piece in the chest frame (it rides the shoulder, not the swinging arm). Origin = neck base. */
export function paintShoulder(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx, dims: d } = e;
  const showP = g.pauldron === 2 || g.pauldron === 3 || (g.pauldron === 1 && front);
  if (!showP) return;
  ctx.save();
  ctx.translate((front ? 1 : -1) * d.sw * 0.55, 2.2);
  const r = Math.max(3.8 + d.bulk * 1.2 + (d.fArm - 1) * 2, d.delt + 0.7 + d.bulk * 0.6);
  if (g.pauldron === 3) {
    cel(ctx, [[-r - 1, -1.6], [r + 1, -1.8], [r + 2.4, 3.6], [0, 6 + d.bulk * 0.5], [-r - 2, 3.4]], tone(g.pauldronC, front), tone(g.pauldronS, front));
    ctx.fillStyle = tone(g.trim, front); ctx.fillRect(Math.round(-r), 3, Math.round(r * 2), 1);
  } else {
    cel(ctx, [[-r - 0.6, 3.4], [-r - 0.2, -1.2], [-r * 0.2, -r * 1.0 - 1], [r * 0.7, -r * 0.7], [r + 1.2, 0.8], [r + 0.8, 4.4], [0, 5.6]], tone(g.pauldronC, front), tone(g.pauldronS, front));
    ctx.fillStyle = tone(g.trim, front);
    ctx.fillRect(Math.round(-r), 3, Math.round(r * 2 + 1), 1);
    ctx.fillRect(Math.round(-r * 0.1), Math.round(-r * 0.7), 1, 1);
    if (g.spikes) cel(ctx, [[-r * 0.3, -r * 0.8], [r * 0.5, -r * 0.7], [r * 0.1, -r * 0.8 - 5]], tone(g.pauldronC, front), tone(g.pauldronS, front));
  }
  ctx.restore();
}

export function paintForearmOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx, dims: d } = e;
  const aw = d.fw, L = d.foreL;
  switch (g.bracer) {
    case 'wrap':
      band(ctx, L, aw + 0.4, aw - 0.2, 0.05, 1, tone(g.bracerC, front), tone(g.bracerS, front));
      ctx.strokeStyle = tone('#9a8d6c', front); ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-aw / 2, 1.2 + i * 1.6); ctx.lineTo(aw / 2, 2.2 + i * 1.6); ctx.stroke(); }
      break;
    case 'leather':
      band(ctx, L, aw + 0.6, aw, 0.3, 1, tone(g.bracerC, front), tone(g.bracerS, front));
      ctx.fillStyle = tone(e.pal.a, front); ctx.fillRect(0, Math.round(L * 0.5), 1, 1);
      break;
    case 'steel':
      band(ctx, L, aw + 1.2, aw + 0.6, 0.1, 1, tone(g.bracerC, front), tone(g.bracerS, front));
      ctx.fillStyle = tone(g.trim, front); ctx.fillRect(Math.round(-aw / 2 - 0.5), Math.round(L * 0.1), Math.round(aw + 2), 1);
      break;
    case 'silver':
      band(ctx, L, aw + 0.8, aw + 0.4, 0.15, 1, tone(g.bracerC, front), tone(g.bracerS, front));
      cel(ctx, [[aw / 2 + 0.4, L * 0.2], [aw / 2 + 2.6, L * 0.5], [aw / 2 + 0.4, L * 0.7]], tone(g.bracerC, front), null);
      break;
    case 'flare':
      cel(ctx, [[-aw / 2 - 0.6, 0], [aw / 2 + 0.6, 0], [aw / 2 + 3.2, L + 1.5], [-aw / 2 - 3.2, L + 1.5]], tone(g.bracerC, front), tone(g.bracerS, front));
      ctx.fillStyle = tone(g.trim, front); ctx.fillRect(Math.round(-aw / 2 - 3), Math.round(L + 0.4), Math.round(aw + 6), 1);
      break;
  }
}

export function paintHandOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  if (g.bracer !== 'steel') return;
  blob(e.ctx, 0, e.dims.handR * 0.6, e.dims.handR + 0.7, tone(g.bracerC, front), tone(g.bracerS, front), INK, 6);
}

// ------------------------------------------------------------------------------------------------ legs

export function paintThighOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx, dims: d } = e;
  if (g.wide) {
    cel(ctx, [[-d.tw / 2 - 0.4, 0], [d.tw / 2 + 0.4, 0], [d.tw / 2 + 2, d.thighL], [-d.tw / 2 - 2, d.thighL]], tone(g.pants, front), tone(g.pantsS, front));
  } else {
    celP(ctx, tubeP(poly, d.thighL, legProf(e, false), d.s.thighs, d.tw, 0, 1, 0.5), tone(g.pants, front), tone(g.pantsS, front));
    paintLegDefinition(e, false, 0.4, g.pantsS, g.pantsL, front);
  }
}

export function paintShinOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx, dims: d } = e;
  const L = d.shinL, w = d.cw;
  if (g.boots === 'wraps' && e.stage === 0) {
    band(ctx, L, w, w - 0.5, 0.5, 0.98, tone('#8d6844', front), tone('#6a4a2e', front));
    return;
  }
  if (g.wide) {
    cel(ctx, [[-w / 2 - 2, 0], [w / 2 + 2, 0], [w / 2 + 2.4, L * 0.78], [-w / 2 - 2.4, L * 0.78]], tone(g.pants, front), tone(g.pantsS, front));
  } else {
    celP(ctx, tubeP(poly, L, legProf(e, true), d.s.calves, w, 0, 1, 0.4), tone(g.pants, front), tone(g.pantsS, front));
    paintLegDefinition(e, true, 0.4, g.pantsS, g.pantsL, front);
  }
  if (g.greaves) {
    band(ctx, L, w + 1.2, w + 0.4, 0.05, 0.92, tone(g.bootC, front), tone(g.bootS, front));
    ctx.fillStyle = tone(g.trim, front); ctx.fillRect(Math.round(-w / 2 - 0.5), Math.round(L * 0.08), Math.round(w + 1.8), 1);
    return;
  }
  if (g.boots === 'sandal') {
    band(ctx, L, w, w - 0.5, 0.72, 0.98, tone(g.bootC, front), tone(g.bootS, front));
    return;
  }
  band(ctx, L, w + 0.5, w - 0.2, 0.4, 1, tone(g.bootC, front), tone(g.bootS, front));
  band(ctx, L, w + 1.2, w + 0.4, 0.36, 0.5, tone(g.boots === 'steel' ? g.trim : g.boots === 'light' ? e.pal.s : g.belt, front), null);
}

export function paintFootOutfit(e: PaintEnv, g: Garb, front: boolean): void {
  const { ctx } = e;
  if (g.boots === 'wraps' && e.stage === 0) {
    cel(ctx, [[-2.2, -1.4], [1.8, -1.4], [4.8, 1.2], [5, 2.8], [-2.2, 2.8]], tone(e.skin.base, front), tone(e.skin.shade, front));
    band(ctx, 4, 4, 4, 0.1, 0.4, tone('#8d6844', front), null);
    return;
  }
  const c = g.boots === 'sandal' ? e.skin.base : g.bootC;
  const s = g.boots === 'sandal' ? e.skin.shade : g.bootS;
  cel(ctx, [[-2.4, -1.4], [2, -1.4], [5, 1.1], [5.4, 3], [-2.4, 3]], tone(c, front), tone(s, front));
  if (g.boots === 'steel') cel(ctx, [[2.6, 1.2], [5, 1.4], [5.4, 3], [2.6, 3]], tone(g.trim, front), null, null);
}

// ------------------------------------------------------------------------------------------------ back (cape bone)

/** Cape bone: origin at the nape (chest frame). Tails and capes trail toward -x. */
export function paintBack(e: PaintEnv, g: Garb): void {
  const { ctx, dims: d, t, phase, gust } = e;
  const T = d.torso;
  const ph = t + phase;
  if (g.back === 'sash') {
    ctx.save(); ctx.translate(0, T - 1.8);
    ribbon(ctx, 13, 3.8, g.backC, shadeOf(g.backC, 0.3), ph + 1, 2.2, 1.0, INK, gust);
    ctx.translate(0, 1); ribbon(ctx, 10, 3.2, g.backC, shadeOf(g.backC, 0.3), ph + 2.2, 2, 1.6, INK, gust);
    ctx.restore();
  } else if (g.back === 'tail') {
    ctx.save(); ctx.translate(-0.5, T - 1.5);
    const bt = ribbon(ctx, 11 + e.stage * 2, 9, g.backC, g.backS, ph + 2, 2.8, 1.0, INK, gust);
    ctx.strokeStyle = g.trim; ctx.lineWidth = 1; ctx.beginPath(); bt.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
    ctx.restore();
  } else if (g.back === 'ribbons') {
    // long coat tail, then trailing wind ribbons (or gold ribbons for the robe)
    ctx.save(); ctx.translate(-0.5, T - 1);
    const bt = ribbon(ctx, 22, 11, g.backC, g.backS, ph + 2, 3, 0.9, INK, gust);
    ctx.strokeStyle = g.trim; ctx.lineWidth = 1; ctx.beginPath(); bt.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
    ctx.restore();
    const rc = e.pal.family === 'flow' ? lightOf(e.pal.s, 0.35) : lightOf(e.pal.glow, 0.4);
    ctx.save(); ctx.globalAlpha = 0.85;
    ctx.save(); ctx.translate(-1, T * 0.4); ribbon(ctx, 30, 4, rc, null, ph + 3, 6, -0.4, lightOf(rc, 0.5), gust); ctx.restore();
    ctx.save(); ctx.translate(0, T - 3); ribbon(ctx, 26, 3.4, rc, null, ph + 5, 5, 0.6, lightOf(rc, 0.5), gust); ctx.restore();
    ctx.restore();
  } else if (g.back === 'fur') {
    const sway = Math.sin(ph * 2.4) * 1.2 - gust * 4;
    const pts: Pt[] = [[0, -1.6], [-2, T + 14], [-7 + sway, T + 19], [-13 + sway * 1.5, T + 13], [-14 + sway * 1.5, 4], [-6, -1.4]];
    cel(ctx, pts, g.top === g.backC ? g.backC : mix(e.pal.p, '#3a1a12', 0.15), shadeOf(e.pal.p, 0.45), INK, 0.4);
    // fur trim along the hem and collar
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      blob(ctx, -2 + (-11 + sway * 1.5) * u + sway * 0.5 * (1 - u), T + 15 + 3 * u - u * 5, 2.4, g.backC, g.backS, INK, 5);
    }
    for (let i = 0; i < 4; i++) blob(ctx, -3.5 - i * 2.2, -0.8 + i * 0.2, 2.2, g.backC, g.backS, INK, 5);
  }
}

// ------------------------------------------------------------------------------------------------ training wear
// Dress modes 'minimal' and 'training' paint the body in a base outfit instead of the stage garb. 'minimal' is the reference
// outfit for physique inspection and is identical on every build: fitted training shorts with a bare torso (male), a sports
// top and fitted shorts (female), and the same simple training shoes. Training dress uses the saved garments and dye.

/** The reference colours (not palette-driven, so the outfit is the same on every hero). */
const WEAR = { cloth: '#3d4659', shade: '#283043', trim: '#aab5c9', shoe: '#e8e2d2', shoeShade: '#b6ae98', sole: '#35343e' };
/** The same colours on the far side of the body (computed once). */
const WEAR_FAR = { cloth: farTone(WEAR.cloth), shade: farTone(WEAR.shade), trim: farTone(WEAR.trim), shoe: farTone(WEAR.shoe), shoeShade: farTone(WEAR.shoeShade), sole: farTone(WEAR.sole) };
const wc = (k: keyof typeof WEAR, front: boolean): string => (front ? WEAR[k] : WEAR_FAR[k]);

// Keep dyes separate from family colours so a change of training history preserves a chosen outfit.
const DYES = ['#3d4659', '#8e453d', '#38776d', '#75608a', '#af8450', '#c7beaf'].map(cloth => {
  const shade = shadeOf(cloth, 0.28);
  return { near: { cloth, shade }, far: { cloth: farTone(cloth), shade: farTone(shade) } };
});

function fabric(e: PaintEnv, front = true) {
  if (e.dress === 'minimal') return front ? WEAR : WEAR_FAR;
  const dye = DYES[e.app.wear.color % DYES.length] ?? DYES[0];
  return front ? dye.near : dye.far;
}

export interface WearTop {
  /** Chest bone, after the skin torso. */
  paint(e: PaintEnv): void;
  sleeve?(e: PaintEnv, front: boolean): void;
}
export interface WearBottom {
  /** Fraction of the thigh the garment covers (0.36 shorts, 1 trousers). */
  hem: number;
  /** Pelvis bone. */
  pelvis(e: PaintEnv): void;
  /** Thigh bone, after the skin thigh. */
  thigh(e: PaintEnv, front: boolean): void;
  /** Shin bone, after the skin shin (nothing for shorts). */
  shin(e: PaintEnv, front: boolean): void;
}
export interface WearKit { top: WearTop; bottom: WearBottom; foot(e: PaintEnv, front: boolean): void }

const noTop: WearTop = { paint() { /* bare torso: the skin torso carries the definition */ } };

/** Female reference top: a fitted sports top over the bust, with straps and a hem band. */
const sportsTop: WearTop = {
  paint(e) {
    const { ctx, dims: d, phys } = e;
    const cloth = fabric(e);
    const hem = d.torso * 0.5;
    // body of the top, then straps, then the seam under the bust and the hem band
    celP(ctx, torsoPoly(poly, e, 0.5, 2.8, hem), cloth.cloth, cloth.shade);
    const f1 = torsoFront(2.8), b1 = torsoBack(2.8), fs = torsoFront(0.9), bs = torsoBack(0.9);
    cel(ctx, [[fs * 0.5, 0.2], [fs * 0.78, 0.4], [f1 * 0.86, 3.2], [f1 * 0.5, 3.2]], cloth.cloth, null, INK, 0);
    cel(ctx, [[-bs * 0.5, 0.2], [-bs * 0.78, 0.4], [-b1 * 0.86, 3.2], [-b1 * 0.5, 3.2]], cloth.shade, null, INK, 0);
    celP(ctx, torsoPoly(poly, e, 0.55, hem - 1.4, hem), WEAR.trim, cloth.cloth, null, 0);
    // bust seam: a line that follows the curve of the bust (subtle definition on cloth, scaled by chest definition)
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.35 * phys.definition.chest;
    ctx.strokeStyle = cloth.shade;
    ctx.lineWidth = e.detail > 1 ? 0.7 : 1;
    ctx.beginPath(); ctx.moveTo(torsoFront(hem - 2.2) + 0.2, hem - 2.2); ctx.quadraticCurveTo(d.sw * 0.3, hem - 3.8, d.sw * 0.12, hem - 2.6); ctx.stroke();
    ctx.restore();
  },
};

const shorts: WearBottom = {
  hem: 0.36,
  pelvis(e) {
    const { ctx, dims: d } = e;
    celP(ctx, pelvisPoly(poly, e, 0.35), fabric(e).cloth, fabric(e).shade);
    // waistband
    const w = d.waist;
    poly.reset(); poly.add(-(w + 1), -1.9); poly.add(w + 1.1, -1.9); poly.add(w + 1, -0.5); poly.add(-(w + 1), -0.5);
    celP(ctx, poly, WEAR.trim, fabric(e).cloth, null, 0.3);
  },
  thigh(e, front) {
    const { ctx, dims: d } = e;
    const P = legProf(e, false);
    celP(ctx, tubeP(poly, d.thighL, P, d.s.thighs, d.tw, 0, shorts.hem, 0.8), fabric(e, front).cloth, fabric(e, front).shade);
    // the leg opening: a darker hem line
    const y = shorts.hem * d.thighL;
    ctx.save();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = fabric(e, front).shade; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-0.5 - (d.tw * 0.45), y - 0.3); ctx.lineTo(d.tw * 0.5 + 0.4, y - 0.3); ctx.stroke();
    ctx.restore();
  },
  shin() { /* bare */ },
};

const shoe = (e: PaintEnv, front: boolean): void => {
  const { ctx } = e;
  cel(ctx, [[-2.6, -1.6], [2.2, -1.6], [5.4, 0.9], [5.8, 3.2], [-2.6, 3.2]], wc('shoe', front), wc('shoeShade', front));
  cel(ctx, [[-2.6, 2.2], [5.8, 2.2], [5.8, 3.2], [-2.6, 3.2]], wc('sole', front), null, null);
  ctx.fillStyle = wc('trim', front);
  ctx.fillRect(0, -0.6, 2, 1);
};

function shirt(e: PaintEnv, tank: boolean) {
  const { ctx, dims: d } = e;
  const fabricTone = fabric(e);
  const neck = tank ? 3 : 1;
  celP(ctx, torsoPoly(poly, e, 0.65, neck, d.torso), fabricTone.cloth, fabricTone.shade);
  if (tank) {
    for (const side of [-1, 1]) {
      const x = side * d.sw * 0.62;
      cel(ctx, [[x - 1, 0], [x + 1, 0], [x + 1.4, neck + 0.5], [x - 1.4, neck + 0.5]], fabricTone.cloth, null, INK, 0);
    }
  }
  celP(ctx, torsoPoly(poly, e, 0.7, d.torso - 1, d.torso), fabricTone.shade, null, null, 0);
}

const tee: WearTop = {
  paint(e) { shirt(e, false); },
  sleeve(e, front) {
    const { ctx, dims: d } = e;
    const dye = fabric(e, front);
    celP(ctx, tubeP(poly, d.upperL, armProf(e, false), d.s.arms, d.aw, 0, 0.53, 0.9), dye.cloth, dye.shade);
  },
};

function longBottom(loose: boolean): WearBottom {
  const pad = loose ? 1.5 : 0.35;
  return {
    hem: 1, pelvis: shorts.pelvis,
    thigh(e, front) {
      const { dims: d } = e;
      const dye = fabric(e, front);
      celP(e.ctx, tubeP(poly, d.thighL, legProf(e, false), d.s.thighs, d.tw, 0, 1, pad), dye.cloth, dye.shade);
    },
    shin(e, front) {
      const { dims: d } = e;
      const dye = fabric(e, front);
      celP(e.ctx, tubeP(poly, d.shinL, legProf(e, true), d.s.calves, d.cw, 0, 1, pad), dye.cloth, dye.shade);
      if (loose) celP(e.ctx, tubeP(poly, d.shinL, legProf(e, true), d.s.calves, d.cw, 0.78, 1, pad), dye.shade, null);
    },
  };
}

const TOPS: Record<TrainingTop, WearTop> = { none: noTop, 'sports-top': sportsTop, singlet: { paint(e) { shirt(e, true); } }, tee };
const BOTTOMS: Record<TrainingBottom, WearBottom> = { shorts, leggings: longBottom(false), trousers: longBottom(true) };

/** Training follows the saved wardrobe while minimal stays a fixed inspection reference. */
export function wearKit(e: PaintEnv): WearKit {
  const top = e.dress === 'training' ? e.app.wear.top : e.dims.frame === 'female' ? 'sports-top' : 'none';
  const bottom = e.dress === 'training' ? e.app.wear.bottom : 'shorts';
  KIT.top = TOPS[top];
  KIT.bottom = BOTTOMS[bottom];
  return KIT;
}
const KIT: WearKit = { top: noTop, bottom: shorts, foot: shoe };
