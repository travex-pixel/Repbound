import { INK } from '../palettes';
import type { PaintEnv } from './env';
import { blob, cel, limb } from './util';
import { farTone } from './util';

const tone = (c: string, front: boolean): string => (front ? c : farTone(c));

/** Skin torso with neck. Chest bone: origin at the neck base, +y toward the waist. */
export function paintTorsoSkin(e: PaintEnv): void {
  const { ctx, dims: d, skin } = e;
  const sw = d.sw, w = d.waist, T = d.torso;
  cel(ctx, [[-sw * 0.5, -3.4], [1.8, -3.4], [2.2, 1.4], [-2.2, 1.4]], skin.base, skin.shade, INK, 0.5);
  cel(ctx, [[-sw * 0.9, 1], [-sw * 0.35, -0.4], [sw * 0.35, -0.4], [sw * 0.95, 1], [sw * 0.86, T * 0.45], [w, T], [-w, T], [-sw * 0.84, T * 0.45]], skin.base, skin.shade);
}

/** Hip block in the pelvis bone (origin at waist). */
export function paintPelvis(e: PaintEnv, cloth: string, shade: string): void {
  const { ctx, dims: d } = e;
  cel(ctx, [[-d.waist - 0.6, -1.5], [d.waist + 0.6, -1.5], [d.waist + d.stance * 0.6 + 1.4, 3.2], [-d.waist - d.stance * 0.6 - 1.4, 3.2]], cloth, shade);
}

export function paintArmSkin(e: PaintEnv, part: 'upper' | 'fore', front: boolean): void {
  const { ctx, dims: d, skin } = e;
  const sk = tone(skin.base, front), ss = tone(skin.shade, front);
  const bul = (d.fArm - 1) * 2.4;
  if (part === 'upper') limb(ctx, d.upperL, d.aw + 0.8, d.aw, sk, ss, bul);
  else limb(ctx, d.foreL, d.aw, d.aw - 0.6, sk, ss, bul * 0.7);
}

export function paintHandSkin(e: PaintEnv, front: boolean): void {
  const { ctx, dims: d, skin } = e;
  blob(ctx, 0, d.handR * 0.6, d.handR, tone(skin.base, front), tone(skin.shade, front), INK, 6);
}

export function paintLegSkin(e: PaintEnv, part: 'thigh' | 'shin', front: boolean, pants: string | null, pantsShade: string | null): void {
  const { ctx, dims: d, skin } = e;
  const bul = (d.fLeg - 1) * 2.2;
  const c = pants ?? skin.base, s = pantsShade ?? skin.shade;
  if (part === 'thigh') limb(ctx, d.thighL, d.tw + 0.8, d.tw - 0.2, tone(c, front), tone(s, front), bul);
  else limb(ctx, d.shinL, d.tw - 0.3, d.tw - 1, tone(skin.base, front), tone(skin.shade, front), bul * 0.5);
}

/** Bare foot (stage 0 wraps are added by the outfit). Foot bone: origin at the ankle. */
export function paintFootSkin(e: PaintEnv, front: boolean): void {
  const { ctx, skin } = e;
  cel(ctx, [[-2.2, -1.4], [1.8, -1.4], [4.8, 1.2], [5, 2.8], [-2.2, 2.8]], tone(skin.base, front), tone(skin.shade, front));
}
