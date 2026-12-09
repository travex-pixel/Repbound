import { damp } from '../engine/math';

/**
 * Pose channels (adapted from ASCEND's 15-channel pose). Angles in radians; positive = toward the hero's front
 * (arms/legs swing forward, torso leans forward). rootX px forward; rootY px UP (airborne); squash >0 compresses.
 *   armF0/armB0 upper arm from hanging; armF1/armB1 elbow flex (added to the upper arm)
 *   legF0/legB0 thigh from hanging; legF1/legB1 knee (added; negative bends the shin back)
 *   lean = whole body tilt about the pelvis; chest = extra spine bend; weapon = wrist cock (positive = tip up)
 *   toe = both feet pitched toe-down (heel up, on the balls of the feet), added to the ankle
 */
export const CHANNELS = [
  'rootX', 'rootY', 'lean', 'chest', 'head',
  'armF0', 'armF1', 'armB0', 'armB1',
  'legF0', 'legF1', 'legB0', 'legB1',
  'weapon', 'squash', 'toe',
] as const;
export type Channel = (typeof CHANNELS)[number];
export const N_CHANNELS = CHANNELS.length;
export type PoseSpec = Partial<Record<Channel, number>>;

export const CH: Record<Channel, number> = Object.fromEntries(CHANNELS.map((c, i) => [c, i])) as Record<Channel, number>;

/** Guard stance: the neutral every clip is written against. */
export const BASE: Record<Channel, number> = {
  rootX: 0, rootY: 0, lean: 0.0, chest: 0.02, head: -0.04,
  armF0: 0.45, armF1: 1.15, armB0: 0.15, armB1: 0.95,
  legF0: 0.22, legF1: -0.2, legB0: -0.3, legB1: 0.28,
  weapon: 0.9, squash: 0, toe: 0,
};

export function newPose(): Float32Array {
  const p = new Float32Array(N_CHANNELS);
  for (const c of CHANNELS) p[CH[c]] = BASE[c];
  return p;
}

/** Writes a full pose: BASE overridden by `spec`. */
export function fillPose(out: Float32Array, spec: PoseSpec): Float32Array {
  for (const c of CHANNELS) out[CH[c]] = spec[c] ?? BASE[c];
  return out;
}

/** Damped blend: cur = tgt + (cur - tgt) e^(-lambda dt). Frame-rate independent. */
export function blendPose(cur: Float32Array, tgt: Float32Array, lambda: number, dt: number): void {
  if (dt <= 0) return;
  for (let i = 0; i < N_CHANNELS; i++) cur[i] = damp(cur[i], tgt[i], lambda, dt);
}

export function copyPose(dst: Float32Array, src: Float32Array): void {
  dst.set(src);
}
