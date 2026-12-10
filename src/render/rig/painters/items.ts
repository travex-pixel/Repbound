import type { BoneId, EquipSlot } from '../../../core/types';
import { INK } from '../palettes';
import { resolveStyle, type ItemShape, type ItemStyle } from '../itemStyles';
import type { PaintEnv, PartArgs } from './env';
import { band, blob, cel, farTone, limb, shadeOf } from './util';
import { paintForearmOutfit, paintHandOutfit, paintSkirt, paintTorsoOutfit, paintUpperArmOutfit, garbFor, type Garb } from './outfit';

/** Slot-generic item painters: `proc:<slot>.<itemId>`. One painter per slot, driven by the item style table. */
export const SLOTS: readonly EquipSlot[] = ['weapon', 'head', 'body', 'arms', 'legs', 'feet', 'back'];

export function parseProcId(id: string): { slot: EquipSlot; itemId: string } | null {
  const dot = id.indexOf('.');
  if (dot < 1) return null;
  const slot = id.slice(0, dot) as EquipSlot;
  return SLOTS.includes(slot) ? { slot, itemId: id.slice(dot + 1) } : null;
}

const front = (bone: BoneId): boolean => !bone.endsWith('B');
const tone = (c: string, f: boolean): string => (f ? c : farTone(c));

function garbWith(e: PaintEnv, st: ItemStyle, over: Partial<Garb>): Garb {
  const g = garbFor({ ...e, stage: 0 });
  return { ...g, ...over, top: st.colors.main, topS: st.colors.shade, trim: st.colors.trim, belt: st.colors.trim };
}

export function paintItem(e: PaintEnv, args: PartArgs, slot: EquipSlot, itemId: string): void {
  const st = resolveStyle(itemId, slot, e.pal, args.tint, slot === 'weapon' ? e.weaponKind : undefined);
  const f = front(args.bone);
  switch (slot) {
    case 'body': return paintBody(e, args.bone, st, f);
    case 'arms': return paintArms(e, args.bone, st, f);
    case 'legs': return paintLegs(e, args.bone, st, f);
    case 'feet': return paintFeet(e, args.bone, st, f);
    case 'head': return paintHead(e, st);
    case 'back': return paintBackItem(e, st);
    case 'weapon': return paintWeapon(e, args.bone, st);
  }
}

function paintBody(e: PaintEnv, bone: BoneId, st: ItemStyle, f: boolean): void {
  const c = st.colors;
  const shape = st.shape;
  const bodice = shape === 'plate' ? 'plate' : shape === 'vest' ? 'vest' : shape === 'coat' ? 'jacket' : 'gi';
  const over: Partial<Garb> = {
    bodice, under: e.pal.cloth, underS: e.pal.clothShade,
    skirt: shape === 'plate' ? 'tassets' : shape === 'coat' ? 'tails' : shape === 'gi' ? 'tails' : null,
    pauldron: shape === 'plate' ? 1 : 0, pauldronC: c.main, pauldronS: c.shade,
    sleeve: shape === 'gi' ? 'wide' : 'short', sleeveC: shape === 'vest' ? e.pal.cloth : c.main, sleeveS: shape === 'vest' ? e.pal.clothShade : c.shade,
    collar: shape === 'plate' ? 'gorget' : shape === 'coat' ? 'high' : 'none', spikes: false,
  };
  const g = garbWith(e, st, over);
  if (bone === 'chest') paintTorsoOutfit({ ...e, stage: e.stage < 1 ? 1 : e.stage }, g);
  else if (bone === 'pelvis') paintSkirt(e, g);
  else if (bone === 'upperArmF' || bone === 'upperArmB') paintUpperArmOutfit(e, g, f);
}

function paintArms(e: PaintEnv, bone: BoneId, st: ItemStyle, f: boolean): void {
  const c = st.colors;
  const bracer = st.shape === 'wraps' ? 'wrap' : st.shape === 'gauntlets' ? 'steel' : 'leather';
  const g = garbWith(e, st, { bracer, bracerC: c.main, bracerS: c.shade });
  if (bone === 'forearmF' || bone === 'forearmB') paintForearmOutfit(e, g, f);
  else if (bone === 'handF' || bone === 'handB') {
    if (st.shape === 'gauntlets') paintHandOutfit(e, { ...g, bracer: 'steel' }, f);
    else if (st.shape === 'wraps') blob(e.ctx, 0, e.dims.handR * 0.6, e.dims.handR + 0.3, tone(c.main, f), tone(c.shade, f), INK, 6);
  } else if (bone === 'upperArmF' || bone === 'upperArmB') {
    band(e.ctx, e.dims.upperL, e.dims.aw + 1.2, e.dims.aw + 1, 0.6, 0.86, tone(c.trim, f), null);
  }
}

function paintLegs(e: PaintEnv, bone: BoneId, st: ItemStyle, f: boolean): void {
  const { ctx, dims: d } = e;
  const c = st.colors;
  if (bone === 'pelvis') {
    cel(ctx, [[-d.waist - 0.8, -1.6], [d.waist + 0.8, -1.6], [d.waist + d.stance * 0.6 + 1.6, 3.4], [-d.waist - d.stance * 0.6 - 1.6, 3.4]], c.main, c.shade);
  } else if (bone === 'thighF' || bone === 'thighB') {
    limb(ctx, d.thighL, d.tw + 1.2, d.tw + 0.2, tone(c.main, f), tone(c.shade, f), (d.fLeg - 1) * 2.2);
    if (st.shape === 'greaves') band(ctx, d.thighL, d.tw + 1.6, d.tw + 0.8, 0.82, 0.96, tone(c.trim, f), null);
  } else if (bone === 'shinF' || bone === 'shinB') {
    if (st.shape === 'greaves') {
      band(ctx, d.shinL, d.tw + 1.2, d.tw + 0.4, 0.05, 0.92, tone(c.main, f), tone(c.shade, f));
      band(ctx, d.shinL, d.tw + 1.6, d.tw + 0.8, 0.08, 0.2, tone(c.trim, f), null);
    } else limb(ctx, d.shinL, d.tw + 0.1, d.tw - 0.6, tone(c.main, f), tone(c.shade, f), (d.fLeg - 1) * 1.1);
  }
}

function paintFeet(e: PaintEnv, bone: BoneId, st: ItemStyle, f: boolean): void {
  const { ctx, dims: d } = e;
  const c = st.colors;
  if (bone === 'shinF' || bone === 'shinB') {
    band(ctx, d.shinL, d.tw + 0.7, d.tw - 0.1, 0.4, 1, tone(c.main, f), tone(c.shade, f));
    band(ctx, d.shinL, d.tw + 1.4, d.tw + 0.6, 0.36, 0.5, tone(c.trim, f), null);
  } else if (bone === 'footF' || bone === 'footB') {
    cel(ctx, [[-2.4, -1.4], [2, -1.4], [5, 1.1], [5.4, 3], [-2.4, 3]], tone(c.main, f), tone(c.shade, f));
    cel(ctx, [[2.6, 1.2], [5, 1.4], [5.4, 3], [2.6, 3]], tone(c.trim, f), null, null);
  }
}

function paintHead(e: PaintEnv, st: ItemStyle): void {
  const { ctx, dims: d } = e;
  const R = d.R, c = st.colors;
  ctx.translate(0.5, -2);
  ctx.translate(0, -R + 1);
  if (st.shape === 'helm') {
    cel(ctx, [[-R * 1.04, -R * 0.2], [-R * 1.02, -R * 0.95], [-R * 0.4, -R * 1.3], [R * 0.5, -R * 1.28], [R * 1.05, -R * 0.9], [R * 1.06, -R * 0.62], [R * 0.4, -R * 0.74], [-R * 0.3, -R * 0.7], [-R * 0.7, -R * 0.4]], c.main, c.shade, INK, 0.4);
    cel(ctx, [[-R * 0.12, -R * 1.3], [R * 0.1, -R * 1.3], [R * 0.18, -R * 1.78], [-R * 0.5, -R * 1.5]], c.trim, shadeOf(c.trim), INK, 0.3);
    cel(ctx, [[-R * 1.04, -R * 0.62], [R * 1.06, -R * 0.62], [R * 1.06, -R * 0.5], [-R * 1.04, -R * 0.45]], c.trim, null);
  } else if (st.shape === 'hood') {
    cel(ctx, [[-R * 1.2, R * 0.5], [-R * 1.15, -R * 0.9], [-R * 0.3, -R * 1.35], [R * 0.7, -R * 1.2], [R * 1.1, -R * 0.78], [R * 0.5, -R * 0.78], [-R * 0.2, -R * 0.6], [-R * 0.6, 0]], c.main, c.shade, INK, 0.45);
    cel(ctx, [[-R * 1.2, R * 0.5], [-R * 0.9, R * 1.05], [-R * 0.4, R * 0.7], [-R * 0.6, 0]], c.main, c.shade, INK, 0.3);
  } else {
    cel(ctx, [[-R * 1.03, -R * 0.98], [R * 1.05, -R * 0.96], [R * 1.05, -R * 0.84], [-R * 1.03, -R * 0.86]], c.main, c.shade, INK, 0.5);
    ctx.fillStyle = c.trim;
    ctx.fillRect(Math.round(R * 0.2), Math.round(-R * 0.95), 2, 2);
  }
}

function paintBackItem(e: PaintEnv, st: ItemStyle): void {
  const { ctx, t, phase, gust, dims: d } = e;
  const c = st.colors;
  const ph = t + phase;
  if (st.shape === 'banner') {
    ctx.save();
    ctx.translate(-2, 2);
    ctx.rotate(0.12);
    cel(ctx, [[-0.7, -14], [0.7, -14], [0.7, d.torso + 4], [-0.7, d.torso + 4]], '#8a6a3a', '#5e4524');
    const wv = Math.sin(ph * 4) * 1.4;
    cel(ctx, [[0.7, -10], [10 + wv, -9], [8 + wv, -2], [10 + wv * 1.2, 5], [0.7, 5]], c.main, c.shade);
    ctx.fillStyle = c.trim;
    ctx.fillRect(3, -6, 3, 2);
    ctx.restore();
  } else {
    // cape hangs from the shoulders
    const sway = Math.sin(ph * 2.2) * 1.3 - gust * 5;
    cel(ctx, [[1, -1.4], [-d.sw * 0.9, 0], [-d.sw - 2 + sway * 0.6, d.torso + 9], [-d.sw * 0.3 + sway, d.torso + 12], [2, d.torso + 6]], c.main, c.shade, INK, 0.5);
    ctx.fillStyle = c.trim;
    ctx.fillRect(-1, -2, 2, 2);
  }
}

// ---------------------------------------------------------------------------------------------- weapons

const blade = (e: PaintEnv, len: number, w: number, st: ItemStyle, y0 = 2): void => {
  const { ctx } = e;
  const c = st.colors;
  cel(ctx, [[-w / 2, y0], [w / 2, y0], [w / 2 - 0.2, y0 + len - 2], [0, y0 + len + 2], [-w / 2 + 0.2, y0 + len - 2]], c.main, c.shade, shadeOf(INK, 0), 0.45);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(w / 2 - 1), y0 + 1, 1, Math.round(len * 0.7));
};

/** Weapon bone: origin at the grip, +y along the forearm (away from the elbow). */
function paintWeapon(e: PaintEnv, bone: BoneId, st: ItemStyle): void {
  const { ctx } = e;
  const c = st.colors;
  const shape: ItemShape = st.shape;
  if (bone === 'handB') {
    if (shape !== 'twinblades') return;
    // Reverse the off-hand grip so both blades read separately at phone scale.
    ctx.rotate(1.8);
    blade(e, 12, 3.4, st);
    cel(ctx, [[-3, 0.8], [3, 0.8], [3, 2.4], [-3, 2.4]], c.trim, shadeOf(c.trim), INK, 0.4);
    return;
  }
  switch (shape) {
    case 'sword':
      blade(e, 18, 2.8, st);
      cel(ctx, [[-3.4, 0.6], [3.4, 0.6], [3.4, 2.4], [-3.4, 2.4]], c.trim, shadeOf(c.trim), INK, 0.4);
      cel(ctx, [[-0.9, -3], [0.9, -3], [0.9, 0.6], [-0.9, 0.6]], '#6b4a30', '#4a3220', INK, 0.4);
      break;
    case 'twinblades':
      blade(e, 12, 3.4, st);
      cel(ctx, [[-3, 0.8], [3, 0.8], [3, 2.4], [-3, 2.4]], c.trim, shadeOf(c.trim), INK, 0.4);
      break;
    case 'hammer':
      cel(ctx, [[-0.9, -4], [0.9, -4], [0.9, 17], [-0.9, 17]], '#8a6a3a', '#5e4524', INK, 0.4);
      cel(ctx, [[-6.5, 13], [6.5, 13], [6.5, 23], [-6.5, 23]], c.main, c.shade, INK, 0.4);
      cel(ctx, [[-6.5, 14.4], [6.5, 14.4], [6.5, 16], [-6.5, 16]], c.trim, null, null);
      cel(ctx, [[-6.5, 20.4], [6.5, 20.4], [6.5, 22], [-6.5, 22]], c.trim, null, null);
      break;
    case 'axe':
      cel(ctx, [[-0.9, -4], [0.9, -4], [0.9, 18], [-0.9, 18]], '#8a6a3a', '#5e4524', INK, 0.4);
      cel(ctx, [[0.9, 11], [6.6, 8.5], [8.4, 14.5], [6.6, 20.5], [0.9, 18]], c.main, c.shade, INK, 0.3);
      ctx.fillStyle = c.trim;
      ctx.fillRect(1, 11, 2, 7);
      break;
    case 'staff':
      cel(ctx, [[-1, -10], [1, -10], [1, 22], [-1, 22]], '#8a6a3a', '#5e4524', INK, 0.4);
      blob(e.ctx, 0, 24.5, 3.2, c.accent ?? c.trim, c.shade, INK, 7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(e.t * 4);
      ctx.fillStyle = c.accent ?? c.trim;
      ctx.fillRect(-1, 23.5, 2, 2);
      ctx.restore();
      break;
    case 'fists':
      break;
    default:
      break;
  }
}
