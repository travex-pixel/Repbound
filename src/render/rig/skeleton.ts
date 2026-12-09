import type { BoneId, Morphology, Stage } from '../../core/types';
import { CH } from './pose';

/** Affine matrix [a,b,c,d,e,f] as for ctx.setTransform. */
export type Mat = [number, number, number, number, number, number];
export const mat = (): Mat => [1, 0, 0, 1, 0, 0];

function set(o: Mat, a: number, b: number, c: number, d: number, e: number, f: number): Mat {
  o[0] = a; o[1] = b; o[2] = c; o[3] = d; o[4] = e; o[5] = f;
  return o;
}
/** out = m * (translate(x,y) then rotate(r) then scale(sx,sy)) -- i.e. a child frame inside m. */
export function child(out: Mat, m: Mat, x: number, y: number, rot = 0, sx = 1, sy = 1): Mat {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  // local = T(x,y) R(rot) S(sx,sy)
  const la = cs * sx, lb = sn * sx, lc = -sn * sy, ld = cs * sy;
  return set(
    out,
    m[0] * la + m[2] * lb, m[1] * la + m[3] * lb,
    m[0] * lc + m[2] * ld, m[1] * lc + m[3] * ld,
    m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5],
  );
}
export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Every morphology value forced into 0..1. */
export function clampMorph(m: Morphology): Morphology {
  return {
    armMass: clamp01(m.armMass), chestMass: clamp01(m.chestMass), legMass: clamp01(m.legMass),
    shoulderWidth: clamp01(m.shoulderWidth), leanness: clamp01(m.leanness), posture: clamp01(m.posture),
  };
}

/** Max width growth from morphology: +60% over the base frame. */
export const MAX_WIDTH_GROWTH = 0.6;
/** Width at morphology 0 as a fraction of the base frame, so 0 and 1 are visibly different bodies (0.82x to 1.6x). */
export const MIN_WIDTH = 0.82;
const widthK = (m: number): number => MIN_WIDTH + (1 + MAX_WIDTH_GROWTH - MIN_WIDTH) * m;

export interface Dims {
  /** head radius (head is 2R wide) */
  R: number;
  torso: number;
  thighL: number;
  shinL: number;
  upperL: number;
  foreL: number;
  handR: number;
  /** torso half width at the shoulders / waist */
  sw: number;
  waist: number;
  /** arm and leg thickness (full width at the top of the limb) */
  aw: number;
  tw: number;
  /** hip x offset of each leg */
  stance: number;
  /** extra forward spine lean at rest (slouch), rad */
  slouch: number;
  /** width factors actually applied (1..1.6), for sprite scaling */
  fArm: number;
  fChest: number;
  fLeg: number;
  /** stage outfit bulk added to the silhouette (px) */
  bulk: number;
}

/**
 * Growth in experience by stage (Novice, Trained, Forged, Ascendant): legs and torso lengthen and the arms follow
 * at half the rate, so the head (fixed, it carries the face) shrinks against the body. Not a judgement of build:
 * morphology still decides every width and mass. Feet stay on the ground origin, so only the top of the hero moves.
 */
export const STAGE_LENGTH = [0.88, 0.98, 1.08, 1.2] as const;
/** Extra forward spine slouch by stage (rad): the Novice stoops a little, the Ascendant stands straight. */
export const STAGE_SLOUCH = [0.1, 0.045, 0, -0.025] as const;
/** Hip spacing by stage: a small, careful stance grows into a settled one. */
const STAGE_STANCE = [0.78, 0.92, 1, 1.06] as const;

export const BASE_DIMS = { R: 11, torso: 12, thighL: 7.8, shinL: 7.8, upperL: 6.6, foreL: 6.2, handR: 2.4, sw: 5.4, waist: 4.4, aw: 3.6, tw: 3.9 };

/** Body dimensions for a morphology. Only widths, offsets and torso depth change; head and face never do. */
export function dimsFor(morph: Morphology, stage: Stage = 0): Dims {
  const m = clampMorph(morph);
  const fArm = widthK(m.armMass);
  const fChest = widthK(0.65 * m.chestMass + 0.35 * m.shoulderWidth);
  const fLeg = widthK(m.legMass);
  const lean = 1 - 0.14 * m.leanness;
  const g = STAGE_LENGTH[stage] ?? 1;
  const ga = 1 + (g - 1) * 0.5;
  return {
    R: BASE_DIMS.R,
    torso: (BASE_DIMS.torso + m.chestMass * 0.8) * g,
    thighL: (BASE_DIMS.thighL + m.legMass * 0.4) * g,
    shinL: (BASE_DIMS.shinL + m.legMass * 0.4) * g,
    upperL: BASE_DIMS.upperL * ga,
    foreL: BASE_DIMS.foreL * ga,
    handR: BASE_DIMS.handR + m.armMass * 0.5,
    sw: BASE_DIMS.sw * fChest * lean,
    waist: BASE_DIMS.waist * widthK(m.chestMass * 0.8 + 0.1) * (1 - 0.25 * m.leanness),
    aw: BASE_DIMS.aw * fArm,
    tw: BASE_DIMS.tw * fLeg,
    stance: (1.8 + m.posture * 1.4) * (STAGE_STANCE[stage] ?? 1),
    slouch: (1 - m.posture) * 0.13 + (STAGE_SLOUCH[stage] ?? 0),
    fArm, fChest, fLeg,
    bulk: [0, 0.6, 1.4, 2.4][stage] ?? 0,
  };
}

export type Bones = Record<BoneId, Mat>;
export const BONE_IDS: readonly BoneId[] = [
  'root', 'pelvis', 'chest', 'neck', 'head',
  'upperArmF', 'forearmF', 'handF', 'upperArmB', 'forearmB', 'handB',
  'thighF', 'shinF', 'footF', 'thighB', 'shinB', 'footB', 'weapon', 'cape',
];

export function newBones(): Bones {
  const b = {} as Bones;
  for (const id of BONE_IDS) b[id] = mat();
  return b;
}

const FOOT_H = 1.8;

/**
 * Forward kinematics. `origin` is the ground contact point (x, y) in the draw space. The body is lowered or
 * raised so its lowest point (feet, pelvis, hands, head when lying) touches the ground, then rootX / rootY
 * (px forward / up) are applied. Local space per bone: origin at the joint, +y down the bone, +x to the front.
 */
export function solve(bones: Bones, pose: Float32Array, d: Dims, ox: number, oy: number): void {
  const lean = pose[CH.lean];
  const spine = pose[CH.chest] + d.slouch;
  const sq = pose[CH.squash];
  const root = set(bones.root, 1, 0, 0, 1, ox + pose[CH.rootX], oy);
  const wrap = (): void => {
    child(bones.pelvis, root, 0, 0, lean);
    // chest: rotate about the waist, squash about the waist, then up the torso
    const rotated = child(bones.chest, bones.pelvis, 0, 0, spine, 1 + 0.05 * sq, 1 - 0.07 * sq);
    child(bones.chest, rotated, 0, -d.torso);
    child(bones.neck, bones.chest, 0, 0);
    child(bones.head, bones.neck, 0, 0, pose[CH.head]);
    for (const side of ['F', 'B'] as const) {
      const f = side === 'F' ? 1 : -1;
      const a0 = pose[CH[side === 'F' ? 'armF0' : 'armB0']];
      const a1 = pose[CH[side === 'F' ? 'armF1' : 'armB1']];
      const l0 = pose[CH[side === 'F' ? 'legF0' : 'legB0']];
      const l1 = pose[CH[side === 'F' ? 'legF1' : 'legB1']];
      const ua = bones[`upperArm${side}` as BoneId];
      child(ua, bones.chest, f * d.sw * 0.42, 2.6, -a0);
      child(bones[`forearm${side}` as BoneId], ua, 0, d.upperL, -a1);
      child(bones[`hand${side}` as BoneId], bones[`forearm${side}` as BoneId], 0, d.foreL);
      const th = bones[`thigh${side}` as BoneId];
      child(th, bones.pelvis, f * d.stance, 0, -l0);
      child(bones[`shin${side}` as BoneId], th, 0, d.thighL, -l1);
      child(bones[`foot${side}` as BoneId], bones[`shin${side}` as BoneId], 0, d.shinL, (l0 + l1) * 0.9 + pose[CH.toe]);
    }
    child(bones.weapon, bones.handF, 0, 0, -pose[CH.weapon]);
    child(bones.cape, bones.chest, -d.sw * 0.4, 0.5);
  };
  // pass 1 at pelvis y = oy to find the lowest point, pass 2 shifted so it rests on the ground
  root[5] = oy;
  wrap();
  let low = -1e9;
  for (const id of ['footF', 'footB'] as BoneId[]) {
    const m = bones[id];
    // lowest of ankle, toe tip (5 px ahead) and heel (2 px behind) so a pitched foot still rests on the ground
    const ay = apply(m, 0, 0)[1];
    low = Math.max(low, ay + FOOT_H, apply(m, 5, 0)[1] + FOOT_H - 0.4, apply(m, -2, 0)[1] + FOOT_H - 0.4);
  }
  low = Math.max(low, apply(bones.pelvis, 0, 0)[1] + 3.2);
  for (const id of ['handF', 'handB'] as BoneId[]) low = Math.max(low, apply(bones[id], 0, 0)[1] + d.handR);
  low = Math.max(low, apply(bones.head, 0, -d.R + 1)[1] + d.R * 0.9);
  root[5] = oy - (low - oy) - pose[CH.rootY];
  wrap();
}
