import type { BodyFrame, BoneId, Morphology, MuscleRecord, Stage } from '../../core/types';
import { muscleMorphOf } from '../../core/character/physique';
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

/**
 * Width ceiling: the widest region of a fully trained specialist is at most 2x the base frame, and a region at size 0 is
 * at least MIN_WIDTH of it. Each group has its own range below; these two bound all of them.
 */
export const MAX_WIDTH_GROWTH = 1.0;
export const MIN_WIDTH = 0.82;
/** Total height physique may add (torso + thigh + shin, size 0 to size 1), px. Head size never changes. */
export const MAX_PHYSIQUE_HEIGHT = 2;

export interface Dims {
  frame: BodyFrame;
  /** Per-group size, clamped 0..1 (the input of every width below). */
  s: MuscleRecord;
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
  /** arms: upper-arm full width at its widest (biceps and triceps included), forearm full width at its widest */
  aw: number;
  fw: number;
  /** deltoid cap radius */
  delt: number;
  /** x offset of each shoulder joint from the spine: heavier arms stand a little off the torso */
  armX: number;
  /** chest: pec projection past the base front edge; bust: extra front curve of the female frame */
  pec: number;
  bust: number;
  /** back: how far the lats flare past the shoulder line at the armpit */
  lat: number;
  /** pelvis half width at the waist line, glute projection behind it */
  hip: number;
  glute: number;
  /** thigh full width at its top (quad sweep and hamstring included); calf full width at its peak */
  tw: number;
  cw: number;
  /** hip x offset of each leg */
  stance: number;
  /** extra forward spine lean at rest (slouch), rad */
  slouch: number;
  /** width factors actually applied (1 = the frame's own base width), for sprite scaling and the outfit */
  fArm: number;
  fFore: number;
  fChest: number;
  fLeg: number;
  fCalf: number;
  /** stage outfit bulk added to the silhouette (px) */
  bulk: number;
}

/**
 * Growth in experience by stage (Novice, Trained, Forged, Ascendant): legs and torso lengthen and the arms follow
 * at half the rate, so the head (fixed, it carries the face) shrinks against the body. Not a judgement of build:
 * physique still decides every width and mass. Feet stay on the ground origin, so only the top of the hero moves.
 */
export const STAGE_LENGTH = [0.88, 0.98, 1.08, 1.2] as const;
/** Extra forward spine slouch by stage (rad): the Novice stoops a little, the Ascendant stands straight. */
export const STAGE_SLOUCH = [0.1, 0.045, 0, -0.025] as const;
/** Hip spacing by stage: a small, careful stance grows into a settled one. */
const STAGE_STANCE = [0.78, 0.92, 1, 1.06] as const;

/** The male frame at size 0.5, stage 2 lengths. Exported for the width and height tests. */
export const BASE_DIMS = { R: 11, torso: 12, thighL: 7.8, shinL: 7.8, upperL: 6.6, foreL: 6.2, handR: 2.4, sw: 5.4, waist: 4.4, aw: 3.6, tw: 3.9 };

/**
 * One frame's construction numbers. Each frame is its own table: proportions, and for each muscle group the width at
 * size 0 (lo) and size 1 (hi) as a multiple of the base width. Not derived from each other.
 */
interface FrameSpec {
  torso: number; thighL: number; shinL: number; upperL: number; foreL: number; handR: number;
  sw: number; waist: number; hip: number; aw: number; fw: number; tw: number; cw: number;
  /** [size 0, size 1] width multiples */
  wAw: readonly [number, number]; wFw: readonly [number, number];
  wSh: readonly [number, number]; wCore: readonly [number, number]; wHip: readonly [number, number];
  wTw: readonly [number, number]; wCw: readonly [number, number];
  /** px: pec projection, lat flare, glute projection (size 0, size 1), bust, deltoid radius */
  pec: readonly [number, number]; lat: readonly [number, number]; glute: readonly [number, number];
  bust: readonly [number, number]; delt: readonly [number, number];
  /** extra hip spacing of the legs (px) */
  stanceAdd: number;
}

const MALE: FrameSpec = {
  torso: 12, thighL: 7.8, shinL: 7.8, upperL: 6.6, foreL: 6.2, handR: 2.4,
  sw: 5.4, waist: 4.4, hip: 4.7, aw: 3.6, fw: 3.2, tw: 3.9, cw: 3.1,
  wAw: [0.82, 1.95], wFw: [0.84, 1.6], wSh: [0.82, 1.6], wCore: [0.86, 1.2], wHip: [0.92, 1.12],
  wTw: [0.84, 1.85], wCw: [0.88, 1.62],
  pec: [0, 3.6], lat: [0, 2.3], glute: [0.3, 2.2], bust: [0, 0], delt: [2.1, 5.2], stanceAdd: 0,
};
const FEMALE: FrameSpec = {
  torso: 11.4, thighL: 8.1, shinL: 8.1, upperL: 6.4, foreL: 6.0, handR: 2.2,
  sw: 4.6, waist: 3.5, hip: 5.5, aw: 3.0, fw: 2.7, tw: 4.1, cw: 2.8,
  wAw: [0.84, 1.72], wFw: [0.86, 1.48], wSh: [0.84, 1.38], wCore: [0.9, 1.14], wHip: [0.95, 1.2],
  wTw: [0.86, 1.8], wCw: [0.9, 1.56],
  pec: [0, 2.6], lat: [0, 1.7], glute: [0.9, 3.2], bust: [1.5, 2.1], delt: [1.9, 4.3], stanceAdd: 0.5,
};
export const FRAME_SPECS: Record<BodyFrame, FrameSpec> = { male: MALE, female: FEMALE };

const rng = (r: readonly [number, number], s: number): number => r[0] + (r[1] - r[0]) * s;

/**
 * Body dimensions for a morphology, stage, frame and stature (0..1, 0.5 neutral: +-3% length). Widths come from the
 * per-group physique (muscleMorphOf: the aggregate Morphology still works); head and face never change, and
 * physique adds at most MAX_PHYSIQUE_HEIGHT px of height.
 */
export function dimsFor(morph: Morphology, stage: Stage = 0, frame: BodyFrame = 'male', height = 0.5, build = 0.5): Dims {
  const m = clampMorph(morph);
  const phys = muscleMorphOf(morph);
  const S = phys.size;
  const F = FRAME_SPECS[frame] ?? MALE;
  const g = (STAGE_LENGTH[stage] ?? 1) * (1 + (clamp01(height) - 0.5) * 0.06);
  const ga = 1 + (g - 1) * 0.5;
  const breadth = 1 + (clamp01(build) - 0.5) * 0.2;
  const aw = F.aw * rng(F.wAw, S.arms);
  const tw = F.tw * rng(F.wTw, S.thighs);
  const fw = F.fw * rng(F.wFw, S.forearms);
  const cw = F.cw * rng(F.wCw, S.calves);
  const sw = F.sw * breadth * rng(F.wSh, 0.55 * S.shoulders + 0.2 * S.back + 0.25 * S.chest);
  return {
    frame, s: S,
    R: BASE_DIMS.R,
    torso: (F.torso + 0.6 * S.core + 0.2 * S.chest) * g,
    thighL: (F.thighL + 0.4 * S.thighs) * g,
    shinL: (F.shinL + 0.3 * S.calves) * g,
    upperL: F.upperL * ga,
    foreL: F.foreL * ga,
    handR: F.handR + S.arms * 0.5,
    sw,
    waist: F.waist * breadth * rng(F.wCore, S.core),
    aw,
    fw,
    delt: rng(F.delt, S.shoulders),
    armX: sw * 0.42 + 0.22 * (aw - F.aw * 0.82),
    pec: rng(F.pec, S.chest),
    bust: rng(F.bust, S.chest),
    lat: rng(F.lat, S.back),
    hip: F.hip * breadth * rng(F.wHip, 0.6 * S.glutes + 0.4 * S.thighs),
    glute: rng(F.glute, S.glutes),
    tw,
    cw,
    stance: (1.8 + m.posture * 1.4 + S.thighs * 0.9 + F.stanceAdd) * (STAGE_STANCE[stage] ?? 1),
    slouch: (1 - m.posture) * 0.13 + (STAGE_SLOUCH[stage] ?? 0),
    fArm: aw / F.aw, fFore: fw / F.fw, fChest: sw / F.sw, fLeg: tw / F.tw, fCalf: cw / F.cw,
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
      child(ua, bones.chest, f * d.armX, 2.6, -a0);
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
