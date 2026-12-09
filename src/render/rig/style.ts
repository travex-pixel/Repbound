import type { FamilyId, HeroLook } from '../../core/types';
import { clamp, lerp } from '../engine/math';
import { CH } from './pose';
import type { ClipId } from './clips';

/**
 * Movement style derived from the look: family (primary + secondary) and morphology. It changes the body's
 * bearing and tempo, not its worth: no style is stronger, each is a different way to carry the same frame.
 *   Iron: grounded wide stance, heavy upper body, slow weighty idle, two-handed heavy grip.
 *   Gale: lean forward-leaning posture, light bouncy idle, long-stride run, long lunges.
 *   Flow: upright centred posture, martial guard (front hand out, back hand at the chest), calm controlled idle.
 * Hybrids blend by weight (primary 0.62 / secondary 0.38); the balanced archetype is an even thirds mix.
 */
export interface MoveStyle {
  /** extra forward lean of the whole body, rad */
  lean: number;
  /** extra spine bend, rad */
  chest: number;
  /** leg spread added to the guard stance, rad (wider = more grounded) */
  spread: number;
  /** extra knee bend / crouch (squash channel) */
  crouch: number;
  /** idle tempo multiplier (<1 slower, heavier) */
  tempo: number;
  /** idle vertical bounce in px */
  bounce: number;
  /** breathing depth multiplier */
  breath: number;
  /** run stride amplitude multiplier */
  stride: number;
  /** extra lean while running */
  runLean: number;
  /** 0..1 blend of the back arm onto the front arm (two-handed grip) */
  twoHand: number;
  /** 0..1 martial guard (front hand out, back hand tucked) */
  martial: number;
  /** lunge distance multiplier for strikes */
  reach: number;
  /** wind-up depth multiplier */
  windup: number;
  /** both knees bent (>0 low and grounded) or straightened (<0 tall), rad */
  sink: number;
  /** feet pitched onto the balls of the feet, rad */
  toe: number;
  /** extra head pitch, rad (>0 head forward and down) */
  head: number;
  /** 0..1 idle weapon flourish (twinblade flip, staff spin) every few seconds */
  flourish: number;
  /** slow side-to-side weight glide in px (calm, fluid) */
  sway: number;
}

const ZERO: MoveStyle = { lean: 0, chest: 0, spread: 0, crouch: 0, tempo: 1, bounce: 0, breath: 1, stride: 1, runLean: 0, twoHand: 0, martial: 0, reach: 1, windup: 1, sink: 0, toe: 0, head: 0, flourish: 0, sway: 0 };

const IRON: MoveStyle = { lean: 0.04, chest: 0.1, spread: 0.62, crouch: 0.9, tempo: 0.55, bounce: 0, breath: 2.2, stride: 0.78, runLean: 0.0, twoHand: 1, martial: 0, reach: 0.78, windup: 1.3, sink: 0.55, toe: 0, head: -0.06, flourish: 0, sway: 0 };
const GALE: MoveStyle = { lean: 0.24, chest: 0.12, spread: 0.2, crouch: -0.2, tempo: 1.9, bounce: 1.8, breath: 0.8, stride: 1.5, runLean: 0.25, twoHand: 0, martial: 0, reach: 1.5, windup: 0.8, sink: 0.1, toe: 0.5, head: -0.12, flourish: 1, sway: 0 };
const FLOW: MoveStyle = { lean: -0.1, chest: -0.16, spread: 0.08, crouch: -0.1, tempo: 0.7, bounce: 0.0, breath: 1.3, stride: 1.0, runLean: -0.1, twoHand: 0, martial: 1, reach: 1.0, windup: 1.0, sink: -0.24, toe: 0, head: -0.02, flourish: 0.6, sway: 1.3 };
const FAM: Record<FamilyId, MoveStyle> = { iron: IRON, gale: GALE, flow: FLOW };

const FIELDS = Object.keys(ZERO) as (keyof MoveStyle)[];

function blend(parts: [MoveStyle, number][]): MoveStyle {
  const out = { ...ZERO };
  for (const k of FIELDS) {
    let v = 0;
    for (const [s, w] of parts) v += s[k] * w;
    out[k] = v;
  }
  return out;
}

const isFam = (k: string): k is FamilyId => k === 'iron' || k === 'gale' || k === 'flow';

/** Family weights from the look's archetype id ('iron', 'gale+iron', 'balanced'). */
export function familyWeights(look: Pick<HeroLook, 'archetypeId' | 'primaryFamily'>): [FamilyId, number][] {
  const parts = look.archetypeId.split('+').filter(isFam);
  if (parts.length >= 2) {
    const p = parts.includes(look.primaryFamily) ? look.primaryFamily : parts[0];
    const s = parts.find((f) => f !== p) as FamilyId;
    return [[p, 0.62], [s, 0.38]];
  }
  if (parts.length === 1) return [[parts[0], 1]];
  return [['iron', 1 / 3], ['gale', 1 / 3], ['flow', 1 / 3]];
}

export function moveStyleFor(look: HeroLook): MoveStyle {
  const s = blend(familyWeights(look).map(([f, w]) => [FAM[f], w] as [MoveStyle, number]));
  const m = look.morphology;
  // morphology modulates, never replaces: mass grounds and slows, leanness lightens, posture uprights
  s.spread += (m.legMass - 0.5) * 0.08;
  s.tempo *= 1 - (m.armMass + m.chestMass - 1) * 0.08;
  s.bounce *= 1 + (m.leanness - 0.5) * 0.6;
  s.lean -= (m.posture - 0.5) * 0.08;
  s.stride *= 1 + (m.leanness - 0.5) * 0.12;
  s.breath *= 1 + (m.chestMass - 0.5) * 0.3;
  return s;
}

const STANCE_CLIPS = new Set<ClipId>(['idle', 'windupLight', 'strikeLight', 'windupHeavy', 'strikeHeavy', 'recover', 'block', 'dodge', 'practise', 'hit', 'stagger']);
const GUARD_CLIPS = new Set<ClipId>(['idle', 'practise', 'recover']);

/** Modifies a sampled target pose in place. `time` drives the secondary idle motion. */
export function applyStyle(pose: Float32Array, clip: ClipId, s: MoveStyle, time: number, phase: number): void {
  const lying = Math.abs(pose[CH.lean]) > 0.6;
  if (lying) return;
  if (clip === 'run' || clip === 'walk') {
    const k = clip === 'run' ? 1 : 0.4;
    const a = 1 + (s.stride - 1) * k;
    pose[CH.legF0] *= a; pose[CH.legB0] *= a; pose[CH.legF1] *= a; pose[CH.legB1] *= a;
    pose[CH.armF0] *= 1 + (s.stride - 1) * 0.6 * k; pose[CH.armB0] *= 1 + (s.stride - 1) * 0.6 * k;
    pose[CH.lean] += s.runLean * k;
    pose[CH.rootY] += clip === 'run' ? (s.stride - 1) * 2 : 0;
    pose[CH.toe] += s.toe * 0.5 * k;
    if (clip === 'run' && s.twoHand > 0) {
      // a heavy weapon is carried with both hands: back arm follows the front, weapon rides high
      pose[CH.armB0] = lerp(pose[CH.armB0], pose[CH.armF0], s.twoHand * 0.6);
      pose[CH.armB1] = lerp(pose[CH.armB1], pose[CH.armF1], s.twoHand * 0.6);
      pose[CH.weapon] = lerp(pose[CH.weapon], 1.2, s.twoHand * 0.8);
    }
    return;
  }
  if (!STANCE_CLIPS.has(clip)) return;
  pose[CH.lean] += s.lean;
  pose[CH.chest] += s.chest;
  pose[CH.legF0] += s.spread; pose[CH.legB0] -= s.spread;
  pose[CH.legF1] -= s.spread * 0.6; pose[CH.legB1] += s.spread * 0.6;
  pose[CH.squash] += s.crouch;
  pose[CH.legF0] += s.sink * 0.5; pose[CH.legB0] += s.sink * 0.5;
  pose[CH.legF1] -= s.sink * 1.1; pose[CH.legB1] -= s.sink * 1.1;
  pose[CH.head] += s.head;
  pose[CH.toe] += s.toe;
  if (clip === 'idle') {
    pose[CH.rootX] += Math.sin(time * 1.1 + phase) * s.sway;
    pose[CH.chest] += Math.sin(time * 1.1 + phase - 0.8) * 0.02 * s.sway;
    pose[CH.rootY] += Math.abs(Math.sin(time * 6 + phase)) * s.bounce;
    pose[CH.squash] -= Math.abs(Math.sin(time * 6 + phase)) * s.bounce * 0.5;
    // gale: back heel up, ready to spring
    pose[CH.legB1] += s.bounce * 0.12;
  }
  if (GUARD_CLIPS.has(clip)) {
    if (s.twoHand > 0) {
      const k = s.twoHand * 0.9;
      pose[CH.armF0] = lerp(pose[CH.armF0], 0.75, k * 0.8);
      pose[CH.armF1] = lerp(pose[CH.armF1], 1.0, k * 0.8);
      pose[CH.armB0] = lerp(pose[CH.armB0], pose[CH.armF0] - 0.1, k);
      pose[CH.armB1] = lerp(pose[CH.armB1], pose[CH.armF1] + 0.15, k);
      pose[CH.weapon] = lerp(pose[CH.weapon], 0.7, k);
    }
    if (s.martial > 0) {
      const k = s.martial * 0.85;
      pose[CH.armF0] = lerp(pose[CH.armF0], 0.95, k);
      pose[CH.armF1] = lerp(pose[CH.armF1], 0.75, k);
      pose[CH.armB0] = lerp(pose[CH.armB0], 0.3, k);
      pose[CH.armB1] = lerp(pose[CH.armB1], 1.95, k);
    }
  }
  if (clip === 'windupLight' || clip === 'windupHeavy') {
    pose[CH.rootX] *= s.windup; pose[CH.chest] *= s.windup; pose[CH.armF0] *= s.windup;
    if (s.twoHand > 0) { pose[CH.armB0] = lerp(pose[CH.armB0], pose[CH.armF0] - 0.15, s.twoHand * 0.9); pose[CH.armB1] = lerp(pose[CH.armB1], pose[CH.armF1], s.twoHand * 0.9); }
  }
  if (clip === 'strikeLight' || clip === 'strikeHeavy') {
    pose[CH.rootX] *= s.reach;
    if (s.twoHand > 0) { pose[CH.armB0] = lerp(pose[CH.armB0], pose[CH.armF0] - 0.12, s.twoHand * 0.9); pose[CH.armB1] = lerp(pose[CH.armB1], pose[CH.armF1] + 0.1, s.twoHand * 0.9); }
  }
  pose[CH.squash] = clamp(pose[CH.squash], -1.2, 1.4);
}

const TAU = Math.PI * 2;

/**
 * Idle weapon flourish as extra wrist angle (rad), added after the pose blend so a full turn does not unwind
 * through the damping: a twinblade flip or a staff spin for about 0.7 s every 5 s, each hero on its own phase.
 */
export function flourishSpin(clip: ClipId, s: MoveStyle, time: number, phase: number, weaponKind: string): number {
  if (clip !== 'idle' || s.flourish <= 0 || (weaponKind !== 'twinblades' && weaponKind !== 'staff')) return 0;
  const cyc = 5;
  const u = (((time + phase * 0.8) % cyc) + cyc) % cyc / 0.75;
  if (u >= 1) return 0;
  const e = u * u * (3 - 2 * u);
  return e * TAU * (weaponKind === 'staff' ? 1 : 2) * Math.min(1, s.flourish);
}
