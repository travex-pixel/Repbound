import type { FamilyId, HeroLook } from '../../core/types';
import { clamp, lerp } from '../engine/math';
import { muscleMorphOf } from '../../core/character/physique';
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
  /** walk and run cadence multiplier (<1 slower, heavier) */
  gait: number;
  /** 0..1 weight dropping into each footfall (torso compresses, the bob flattens) */
  stomp: number;
  /** 0..1 springy lift between steps */
  spring: number;
  /** 0..1 gliding steps: flat bob, slow side-to-side weight shift */
  glide: number;
  /** 0..1 idle fidget (weight shifts, glances, hands busy); high in a Novice, none in an Ascendant */
  fidget: number;
}

const ZERO: MoveStyle = { lean: 0, chest: 0, spread: 0, crouch: 0, tempo: 1, bounce: 0, breath: 1, stride: 1, runLean: 0, twoHand: 0, martial: 0, reach: 1, windup: 1, sink: 0, toe: 0, head: 0, flourish: 0, sway: 0, gait: 1, stomp: 0, spring: 0, glide: 0, fidget: 0 };

const IRON: MoveStyle = { lean: 0.08, chest: 0.16, spread: 0.8, crouch: 1.1, tempo: 0.55, bounce: 0, breath: 2.2, stride: 0.8, runLean: 0.0, twoHand: 1, martial: 0, reach: 0.78, windup: 1.3, sink: 0.95, toe: 0, head: -0.06, flourish: 0, sway: 0, gait: 0.78, stomp: 1, spring: 0, glide: 0, fidget: 0 };
const GALE: MoveStyle = { lean: 0.3, chest: 0.12, spread: 0.2, crouch: -0.2, tempo: 2.1, bounce: 2.6, breath: 0.8, stride: 1.7, runLean: 0.3, twoHand: 0, martial: 0, reach: 1.5, windup: 0.8, sink: 0.1, toe: 0.75, head: -0.12, flourish: 1, sway: 0, gait: 1.22, stomp: 0, spring: 1, glide: 0, fidget: 0 };
const FLOW: MoveStyle = { lean: -0.1, chest: -0.16, spread: 0.08, crouch: -0.1, tempo: 0.6, bounce: 0.0, breath: 1.3, stride: 1.0, runLean: -0.1, twoHand: 0, martial: 1, reach: 1.0, windup: 1.0, sink: -0.4, toe: 0, head: -0.02, flourish: 0.6, sway: 3.2, gait: 0.92, stomp: 0, spring: 0, glide: 1, fidget: 0 };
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
  // footwork: defined calves and an endurance build land lighter and spring more; the family cadence (gait, tempo) is untouched
  const lite = clamp(0.5 * muscleMorphOf(m).definition.calves + 0.5 * m.leanness - 0.5, -0.5, 0.5);
  if (Math.abs(lite) > 1e-6) {
    s.spring = Math.max(0, s.spring + lite * 0.3);
    s.stomp = Math.max(0, s.stomp * (1 - lite * 0.3));
  }
  // stage is bearing, not build: the Novice is unsure (stoops, small stance, fidgets, quick shallow breath), the
  // Ascendant is composed (chin up, wide settled stance, still, slow steady breath)
  const st = look.stage;
  s.fidget = [1, 0.45, 0.12, 0][st] ?? 0;
  s.spread += [-0.12, -0.04, 0.02, 0.06][st] ?? 0;
  s.head += [0.1, 0.04, -0.01, -0.05][st] ?? 0;
  s.breath *= [1.25, 1.08, 0.95, 0.82][st] ?? 1;
  s.tempo *= [1.12, 1.03, 0.97, 0.92][st] ?? 1;
  s.sink += [-0.04, 0, 0.04, 0.08][st] ?? 0;
  return s;
}

const STANCE_CLIPS = new Set<ClipId>(['idle', 'windupLight', 'strikeLight', 'windupHeavy', 'strikeHeavy', 'recover', 'block', 'dodge', 'practise', 'hit', 'stagger']);
const GUARD_CLIPS = new Set<ClipId>(['idle', 'practise', 'recover']);

/** Modifies a sampled target pose in place. `time` drives the secondary idle motion. */
export function applyStyle(pose: Float32Array, clip: ClipId, s: MoveStyle, time: number, phase: number, cycle = 0): void {
  const lying = Math.abs(pose[CH.lean]) > 0.6;
  if (lying) return;
  if (clip === 'run' || clip === 'walk') {
    const k = clip === 'run' ? 1 : 0.7;
    const a = 1 + (s.stride - 1) * k;
    pose[CH.legF0] *= a; pose[CH.legB0] *= a; pose[CH.legF1] *= a; pose[CH.legB1] *= a;
    pose[CH.armF0] *= 1 + (s.stride - 1) * 0.6 * k; pose[CH.armB0] *= 1 + (s.stride - 1) * 0.6 * k;
    // carriage: the stance's width, height and lean carry into the gait
    const g = k * 0.8;
    pose[CH.legF0] += s.spread * g * 0.5; pose[CH.legB0] -= s.spread * g * 0.5;
    pose[CH.legF0] += s.sink * g * 0.4; pose[CH.legB0] += s.sink * g * 0.4;
    pose[CH.legF1] -= s.sink * g * 0.9; pose[CH.legB1] -= s.sink * g * 0.9;
    pose[CH.squash] += s.crouch * g * 0.5;
    pose[CH.lean] += s.runLean * k + s.lean * (clip === 'walk' ? 0.8 : 0);
    pose[CH.chest] += s.chest * 0.5 * k;
    pose[CH.head] += s.head * 0.7;
    pose[CH.toe] += s.toe * 0.9 * k;
    // footfalls land at cycle 0 and 0.5: iron drops its weight into each and rocks over the planted foot, gale
    // springs off them, flow keeps the head level and glides with a slow shift of weight
    const w = Math.PI * 4 * cycle;
    const land = 0.5 + 0.5 * Math.cos(w);
    pose[CH.rootY] *= 1 - 0.85 * s.stomp - 0.9 * s.glide;
    pose[CH.rootY] += s.spring * (clip === 'run' ? 2.5 : 1.0) * (1 - land);
    pose[CH.squash] += s.stomp * 1.3 * land * (clip === 'run' ? 0.7 : 1);
    pose[CH.lean] += s.stomp * 0.07 * Math.sin(w);
    pose[CH.rootX] += s.glide * 1.6 * Math.sin(Math.PI * 2 * cycle) + s.stomp * 1.4 * Math.sin(Math.PI * 2 * cycle + 0.6);
    pose[CH.chest] += s.glide * 0.04 * Math.sin(Math.PI * 2 * cycle - 0.8);
    if (clip === 'walk') {
      pose[CH.armF1] += s.glide * 0.3; pose[CH.armB1] += s.glide * 0.3;
      pose[CH.armF0] *= 1 - 0.3 * s.glide; pose[CH.armB0] *= 1 - 0.3 * s.glide;
    }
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
    if (s.fidget > 0) {
      // a nervous idle: weight shifts foot to foot, the eyes dart, the hands do not know where to rest
      const f = s.fidget;
      pose[CH.head] += (Math.sin(time * 2.3 + phase) * 0.55 + Math.sin(time * 5.3 + phase * 2) * 0.45) * 0.09 * f;
      pose[CH.rootX] += Math.sin(time * 1.7 + phase) * 1.1 * f;
      pose[CH.armF1] += Math.sin(time * 3.1 + phase) * 0.14 * f;
      pose[CH.armB0] += Math.sin(time * 2.6 + phase * 1.5) * 0.1 * f;
      pose[CH.legB0] += Math.sin(time * 1.1 + phase) * 0.07 * f;
      pose[CH.legF0] -= Math.max(0, Math.sin(time * 1.9 + phase)) * 0.06 * f;
    }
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
