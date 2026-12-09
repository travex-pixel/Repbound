import { applyEase, type EaseName } from '../engine/math';
import { BASE, CH, CHANNELS, N_CHANNELS, type PoseSpec } from './pose';

export const CLIP_IDS = [
  'idle', 'blink', 'walk', 'run', 'windupLight', 'strikeLight', 'windupHeavy', 'strikeHeavy', 'recover',
  'dodge', 'block', 'hit', 'stagger', 'victory', 'defeat', 'cast', 'sit', 'sleep', 'stretch', 'sharpen',
  'practise', 'inspect', 'cheer', 'transform',
] as const;
export type ClipId = (typeof CLIP_IDS)[number];
export type ClipEventName = 'contact' | 'release' | 'flash' | 'end';

export interface Key {
  t: number;
  pose: Float32Array;
  /** Easing from the previous key into this one. */
  ease: EaseName;
}
export interface ClipEvent {
  t: number;
  name: ClipEventName;
}
export interface Clip {
  id: ClipId;
  duration: number;
  loop: boolean;
  /** Damped-blend rate toward the sampled target (higher = snappier). */
  lambda: number;
  /** Snap the pose to the first key on entry (attacks, hits, dodges) instead of blending in. */
  snap: boolean;
  /** Non-loop clips hold their last pose instead of returning to idle. */
  holds: boolean;
  /** Scales procedural breathing (0 when lying down). */
  breath: number;
  keys: Key[];
  events: ClipEvent[];
}

type K = [number, PoseSpec, EaseName?];

function build(id: ClipId, o: { dur: number; loop?: boolean; lambda?: number; snap?: boolean; holds?: boolean; breath?: number; keys: K[]; events?: ClipEvent[] }): Clip {
  const keys: Key[] = o.keys.map(([t, spec, ease]) => {
    const pose = new Float32Array(N_CHANNELS);
    for (const c of CHANNELS) pose[CH[c]] = spec[c] ?? BASE[c];
    return { t, pose, ease: ease ?? 'inOut' };
  });
  return { id, duration: o.dur, loop: o.loop ?? false, lambda: o.lambda ?? 18, snap: o.snap ?? false, holds: o.holds ?? false, breath: o.breath ?? 1, keys, events: o.events ?? [] };
}

// --- shared poses ---------------------------------------------------------------------------------
const GUARD: PoseSpec = {};
const WIND_L: PoseSpec = { rootX: -3, lean: -0.1, chest: -0.2, head: -0.06, armF0: -0.8, armF1: 1.2, armB0: 0.9, armB1: 1.0, legF0: 0.5, legF1: -0.8, legB0: -0.45, legB1: 0.7, weapon: 0.9 };
const STRIKE_L: PoseSpec = { rootX: 8, lean: 0.3, chest: 0.16, head: 0.1, armF0: 1.7, armF1: 0.15, armB0: -0.9, armB1: 0.5, legF0: 0.8, legF1: -0.6, legB0: -0.8, legB1: 0.2, weapon: -0.2 };
const WIND_H: PoseSpec = { rootX: -6, rootY: 0, lean: -0.22, chest: -0.35, head: -0.12, armF0: -1.5, armF1: 1.5, armB0: -1.0, armB1: 1.4, legF0: 0.7, legF1: -1.1, legB0: -0.6, legB1: 0.9, weapon: 1.3, squash: 0.7 };
const STRIKE_H: PoseSpec = { rootX: 16, lean: 0.38, chest: 0.14, head: 0.16, armF0: 1.9, armF1: 0.05, armB0: 1.5, armB1: 0.3, legF0: 1.05, legF1: -0.8, legB0: -1.0, legB1: 0.15, weapon: -0.45, squash: 0.2 };

export const CLIPS: Record<ClipId, Clip> = {
  idle: build('idle', {
    dur: 2.4, loop: true, lambda: 9,
    keys: [
      [0, { ...GUARD }],
      [0.8, { lean: 0.06, chest: 0.09, head: 0.03, armF0: 0.5, armF1: 1.1, armB0: 0.2, legF0: 0.17, legB0: -0.26, squash: -0.4 }],
      [1.6, { lean: 0.02, chest: 0.02, head: -0.02, armF0: 0.42, armF1: 1.2, legF0: 0.28, legF1: -0.26, legB0: -0.33, legB1: 0.3, squash: 0.3 }],
      [2.4, { ...GUARD }],
    ],
  }),
  // blink is a face-layer overlay; its body pose is the guard (never replaces the current clip).
  blink: build('blink', { dur: 0.16, keys: [[0, {}], [0.16, {}]] }),
  walk: build('walk', {
    dur: 0.72, loop: true, lambda: 14,
    keys: [
      [0, { lean: 0.08, armF0: -0.3, armF1: 0.7, armB0: 0.5, armB1: 0.7, legF0: 0.5, legF1: -0.1, legB0: -0.45, legB1: 0.5, rootY: 0 }],
      [0.18, { lean: 0.08, armF0: -0.05, armF1: 0.7, armB0: 0.25, armB1: 0.7, legF0: 0.1, legF1: -0.55, legB0: -0.05, legB1: 0.1, rootY: 1 }],
      [0.36, { lean: 0.08, armF0: 0.5, armF1: 0.7, armB0: -0.3, armB1: 0.7, legF0: -0.45, legF1: 0.5, legB0: 0.5, legB1: -0.1, rootY: 0 }],
      [0.54, { lean: 0.08, armF0: 0.25, armF1: 0.7, armB0: -0.05, armB1: 0.7, legF0: -0.05, legF1: 0.1, legB0: 0.1, legB1: -0.55, rootY: 1 }],
      [0.72, { lean: 0.08, armF0: -0.3, armF1: 0.7, armB0: 0.5, armB1: 0.7, legF0: 0.5, legF1: -0.1, legB0: -0.45, legB1: 0.5, rootY: 0 }],
    ],
  }),
  run: build('run', {
    dur: 0.46, loop: true, lambda: 16,
    keys: [
      [0, { lean: 0.3, chest: 0.1, armF0: -0.9, armF1: 1.5, armB0: 1.1, armB1: 1.5, legF0: 1.1, legF1: -1.0, legB0: -0.9, legB1: 1.2, rootY: 0, weapon: 0.2 }],
      [0.115, { lean: 0.3, chest: 0.1, armF0: -0.2, armF1: 1.5, armB0: 0.4, armB1: 1.5, legF0: 0.3, legF1: -1.3, legB0: 0.1, legB1: 0.3, rootY: 3 }],
      [0.23, { lean: 0.3, chest: 0.1, armF0: 1.1, armF1: 1.5, armB0: -0.9, armB1: 1.5, legF0: -0.9, legF1: 1.2, legB0: 1.1, legB1: -1.0, rootY: 0, weapon: 0.2 }],
      [0.345, { lean: 0.3, chest: 0.1, armF0: 0.4, armF1: 1.5, armB0: -0.2, armB1: 1.5, legF0: 0.1, legF1: 0.3, legB0: 0.3, legB1: -1.3, rootY: 3 }],
      [0.46, { lean: 0.3, chest: 0.1, armF0: -0.9, armF1: 1.5, armB0: 1.1, armB1: 1.5, legF0: 1.1, legF1: -1.0, legB0: -0.9, legB1: 1.2, rootY: 0, weapon: 0.2 }],
    ],
  }),
  windupLight: build('windupLight', { dur: 0.16, snap: true, lambda: 30, holds: true, keys: [[0, {}], [0.16, WIND_L, 'out']] }),
  strikeLight: build('strikeLight', {
    dur: 0.28, snap: true, lambda: 40,
    keys: [[0, WIND_L], [0.07, STRIKE_L, 'in'], [0.14, { ...STRIKE_L, rootX: 9, armF0: 1.85 }, 'out'], [0.28, { ...STRIKE_L, rootX: 4, lean: 0.15, armF0: 1.3, armF1: 0.5 }, 'out']],
    events: [{ t: 0.07, name: 'contact' }],
  }),
  windupHeavy: build('windupHeavy', { dur: 0.4, snap: true, lambda: 22, holds: true, keys: [[0, {}], [0.4, WIND_H, 'out']] }),
  strikeHeavy: build('strikeHeavy', {
    dur: 0.52, snap: true, lambda: 38,
    keys: [[0, WIND_H], [0.12, STRIKE_H, 'in'], [0.26, { ...STRIKE_H, rootX: 18, armF0: 2.05, weapon: -0.6 }, 'out'], [0.52, { ...STRIKE_H, rootX: 10, lean: 0.3, armF0: 1.5, armF1: 0.5, weapon: 0 }, 'out']],
    events: [{ t: 0.12, name: 'contact' }],
  }),
  recover: build('recover', { dur: 0.32, lambda: 12, keys: [[0, { ...STRIKE_L, rootX: 4, lean: 0.2 }], [0.32, {}]] }),
  dodge: build('dodge', {
    dur: 0.4, snap: true, lambda: 26,
    keys: [[0, { rootX: -1, lean: 0.12, chest: 0.2, squash: 1.0, legF0: 0.6, legF1: -0.9, legB0: -0.5, legB1: 0.7 }], [0.05, { rootX: 0, lean: 0.14, chest: 0.24, squash: 1.1, legF0: 0.65, legF1: -1.0, legB0: -0.55, legB1: 0.8 }, 'out'], [0.14, { rootX: -12, rootY: 4, lean: -0.5, chest: -0.3, head: 0.15, armF0: 0.9, armF1: 0.9, armB0: -0.4, armB1: 0.8, legF0: 0.7, legF1: -0.9, legB0: -0.2, legB1: 0.6 }, 'out'], [0.4, { rootX: -8, rootY: 0, lean: -0.2, squash: 0.2 }, 'out']],
  }),
  block: build('block', {
    dur: 0.38, snap: true, lambda: 30,
    keys: [[0, {}], [0.07, { rootX: -2, lean: -0.05, chest: 0.12, head: 0.1, armF0: 1.4, armF1: 1.9, armB0: 1.3, armB1: 1.9, legF0: 0.5, legF1: -0.7, legB0: -0.5, legB1: 0.6, weapon: 1.0, squash: 0.5 }, 'out'], [0.26, { rootX: -3, lean: -0.05, chest: 0.12, head: 0.1, armF0: 1.4, armF1: 1.9, armB0: 1.3, armB1: 1.9, legF0: 0.5, legF1: -0.7, legB0: -0.5, legB1: 0.6, weapon: 1.0, squash: 0.5 }], [0.38, {}]],
  }),
  hit: build('hit', {
    dur: 0.32, snap: true, lambda: 34,
    keys: [[0, { rootX: -5, lean: -0.32, chest: -0.2, head: -0.3, armF0: -0.2, armF1: 0.6, armB0: 0.2, armB1: 0.5, legF0: 0.3, legF1: -0.3, legB0: -0.2, legB1: 0.2, weapon: 0.6, squash: 0.6 }], [0.1, { rootX: -7, lean: -0.22, chest: -0.12, head: -0.2, squash: 0.3, armF0: 0.1, armF1: 0.8 }, 'out'], [0.32, {}, 'inOut']],
  }),
  stagger: build('stagger', {
    dur: 0.8, snap: true, lambda: 24,
    keys: [
      [0, { rootX: -6, lean: -0.38, chest: -0.25, head: -0.35, armF0: -0.4, armF1: 0.5, armB0: 0.5, armB1: 0.4, legF0: 0.4, legF1: -0.5, legB0: -0.35, legB1: 0.4, weapon: 0.6, squash: 0.5 }],
      [0.25, { rootX: -10, lean: 0.35, chest: 0.4, head: 0.35, armF0: 0.3, armF1: 0.4, armB0: -0.3, armB1: 0.4, legF0: 0.15, legF1: -0.6, legB0: -0.6, legB1: 0.5, squash: 0.8 }, 'out'],
      [0.5, { rootX: -9, lean: 0.15, chest: 0.2, head: 0.12, squash: 0.4, legF0: 0.3, legF1: -0.4 }],
      [0.8, {}],
    ],
  }),
  victory: build('victory', {
    dur: 1.3, holds: true, lambda: 10,
    keys: [[0, { squash: 0.8, lean: 0.1, armF0: 0.2, armF1: 0.5, armB0: 0.1, armB1: 0.5 }], [0.2, { squash: 1, rootY: 0, lean: 0.1 }], [0.5, { rootY: 9, squash: -0.8, lean: -0.1, chest: -0.12, head: -0.2, armF0: 2.9, armF1: 0.2, armB0: 0.9, armB1: 0.5, legF0: 0.4, legF1: -0.5, legB0: -0.3, legB1: 0.5, weapon: 0.4 }, 'out'], [0.85, { rootY: 0, squash: 0.8, lean: -0.05, chest: -0.1, head: -0.15, armF0: 2.8, armF1: 0.2, armB0: 0.9, armB1: 0.5, legF0: 0.2, legF1: -0.2, legB0: -0.25, legB1: 0.25, weapon: 0.2 }, 'in'], [1.3, { rootY: 0, squash: -0.2, lean: -0.05, chest: -0.1, head: -0.15, armF0: 2.8, armF1: 0.2, armB0: 0.9, armB1: 0.5, legF0: 0.2, legF1: -0.2, legB0: -0.25, legB1: 0.25, weapon: 0.2 }]],
  }),
  defeat: build('defeat', {
    dur: 1.2, holds: true, snap: true, lambda: 14, breath: 0,
    keys: [[0, { rootX: -4, lean: -0.3, chest: -0.2, head: -0.3, armF0: -0.3, armF1: 0.5, squash: 0.6 }], [0.4, { rootX: -9, lean: -0.8, chest: -0.2, head: -0.4, armF0: -0.6, armF1: 0.4, armB0: 0.9, armB1: 0.3, legF0: 0.6, legF1: -1.3, legB0: 0.1, legB1: -0.5, weapon: 0.2, squash: 0.6 }, 'out'], [1.2, { rootX: -14, lean: -1.4, chest: -0.1, head: -0.25, armF0: -0.6, armF1: 0.2, armB0: 0.8, armB1: 0.2, legF0: 0.0, legF1: -0.1, legB0: 0.1, legB1: 0.05, weapon: -0.4, squash: 0 }, 'out']],
  }),
  cast: build('cast', {
    dur: 1.1, lambda: 14,
    keys: [[0, {}], [0.3, { squash: 0.9, lean: -0.05, chest: -0.1, armF0: 0.5, armF1: 1.9, armB0: 0.5, armB1: 1.9, legF0: 0.4, legF1: -0.6, legB0: -0.4, legB1: 0.5, weapon: 0.9 }, 'out'], [0.7, { rootY: 3, squash: -0.6, lean: -0.1, chest: -0.15, head: -0.18, armF0: 2.4, armF1: 0.3, armB0: 2.0, armB1: 0.4, legF0: 0.3, legF1: -0.3, legB0: -0.25, legB1: 0.2, weapon: 0.8 }, 'back'], [1.1, { rootY: 1, squash: 0, lean: -0.05, armF0: 2.2, armF1: 0.4, armB0: 1.8, armB1: 0.5, weapon: 0.6 }]],
    events: [{ t: 0.7, name: 'release' }],
  }),
  sit: build('sit', {
    dur: 0.8, holds: true, lambda: 8,
    keys: [[0, {}], [0.8, { lean: 0.04, chest: 0.08, head: 0.08, armF0: 0.6, armF1: 0.9, armB0: 0.4, armB1: 0.8, legF0: 1.45, legF1: -1.4, legB0: 1.3, legB1: -1.25, weapon: 0.2 }, 'out']],
  }),
  sleep: build('sleep', {
    dur: 1.4, holds: true, lambda: 6, breath: 0.5,
    keys: [[0, {}], [0.7, { lean: -0.7, rootX: -4, armF0: 0.3, armF1: 0.5, armB0: 0.2, armB1: 0.5, legF0: 0.5, legF1: -0.4, legB0: 0.3, legB1: -0.3, head: 0.1 }, 'out'], [1.4, { lean: -1.5, rootX: -2, chest: 0, head: -0.1, armF0: 0.15, armF1: 0.4, armB0: -0.1, armB1: 0.5, legF0: 0.0, legF1: 0.0, legB0: 0.05, legB1: 0.05, weapon: 0, squash: 0 }, 'out']],
  }),
  stretch: build('stretch', {
    dur: 2.6, lambda: 8,
    keys: [[0, {}], [0.6, { rootY: 1, chest: -0.2, head: -0.3, armF0: 3.0, armF1: 0.1, armB0: 3.0, armB1: 0.1, legF0: 0.1, legF1: -0.1, legB0: -0.15, legB1: 0.1, weapon: 0 }], [1.3, { lean: 0.15, chest: 0.5, head: 0.3, armF0: 2.6, armF1: 0.2, armB0: 2.4, armB1: 0.2, legF0: 0.12, legF1: -0.1, legB0: -0.2, legB1: 0.1 }], [2.0, { lean: -0.12, chest: -0.35, head: -0.2, armF0: 2.8, armF1: 0.1, armB0: 2.9, armB1: 0.1, legF0: 0.12, legB0: -0.2, legF1: -0.1, legB1: 0.1 }], [2.6, {}]],
  }),
  sharpen: build('sharpen', {
    dur: 0.8, loop: true, lambda: 12,
    keys: [[0, { lean: 0.12, chest: 0.2, head: 0.25, armF0: 0.9, armF1: 1.5, armB0: 0.8, armB1: 1.5, legF0: 0.3, legF1: -0.3, legB0: -0.3, legB1: 0.3, weapon: 0.9 }], [0.4, { lean: 0.12, chest: 0.2, head: 0.25, armF0: 1.2, armF1: 1.2, armB0: 1.0, armB1: 1.9, legF0: 0.3, legF1: -0.3, legB0: -0.3, legB1: 0.3, weapon: 0.9 }], [0.8, { lean: 0.12, chest: 0.2, head: 0.25, armF0: 0.9, armF1: 1.5, armB0: 0.8, armB1: 1.5, legF0: 0.3, legF1: -0.3, legB0: -0.3, legB1: 0.3, weapon: 0.9 }]],
  }),
  practise: build('practise', {
    dur: 1.2, loop: true, lambda: 20,
    keys: [[0, { armF0: 0.8, armF1: 1.6, armB0: 0.8, armB1: 1.7, lean: 0.06, legF0: 0.35, legF1: -0.4, legB0: -0.35, legB1: 0.4, squash: 0.3 }], [0.2, { rootX: 3, armF0: 1.6, armF1: 0.1, armB0: 0.6, armB1: 1.9, lean: 0.12, chest: 0.1, legF0: 0.45, legF1: -0.45, legB0: -0.4, legB1: 0.3 }], [0.4, { armF0: 0.8, armF1: 1.6, armB0: 0.8, armB1: 1.7, lean: 0.06, legF0: 0.35, legF1: -0.4, legB0: -0.35, legB1: 0.4, squash: 0.3 }], [0.6, { rootX: 3, armB0: 1.6, armB1: 0.1, armF0: 0.6, armF1: 1.9, lean: 0.12, chest: -0.05, legF0: 0.45, legF1: -0.45, legB0: -0.4, legB1: 0.3 }], [0.8, { armF0: 0.8, armF1: 1.6, armB0: 0.8, armB1: 1.7, lean: 0.06, legF0: 0.35, legF1: -0.4, legB0: -0.35, legB1: 0.4, squash: 0.3 }], [1.2, { armF0: 0.8, armF1: 1.6, armB0: 0.8, armB1: 1.7, lean: 0.06, legF0: 0.35, legF1: -0.4, legB0: -0.35, legB1: 0.4, squash: 0.5 }]],
  }),
  inspect: build('inspect', {
    dur: 1.5, holds: true, lambda: 9,
    keys: [[0, {}], [0.5, { lean: 0.06, chest: 0.12, head: 0.28, armF0: 1.2, armF1: 2.0, armB0: 0.3, armB1: 0.9, weapon: 0 }, 'out'], [1.5, { lean: 0.06, chest: 0.12, head: 0.34, armF0: 1.25, armF1: 2.0, armB0: 0.3, armB1: 0.9, weapon: 0 }]],
  }),
  cheer: build('cheer', {
    dur: 0.8, loop: true, lambda: 16,
    keys: [[0, { rootY: 0, squash: 0.7, armF0: 2.6, armF1: 0.3, armB0: 2.4, armB1: 0.3, head: -0.12, chest: -0.08 }], [0.4, { rootY: 5, squash: -0.6, armF0: 2.9, armF1: 0.2, armB0: 2.7, armB1: 0.2, head: -0.18, chest: -0.12, legF0: 0.35, legF1: -0.45, legB0: -0.2, legB1: 0.5 }, 'out'], [0.8, { rootY: 0, squash: 0.7, armF0: 2.6, armF1: 0.3, armB0: 2.4, armB1: 0.3, head: -0.12, chest: -0.08 }, 'in']],
  }),
  transform: build('transform', {
    dur: 2.6, lambda: 12,
    keys: [[0, {}], [0.9, { squash: 1, lean: 0.12, chest: 0.3, head: 0.3, armF0: 0.5, armF1: 2.3, armB0: 0.4, armB1: 2.3, legF0: 0.7, legF1: -1.0, legB0: -0.5, legB1: 0.9, weapon: 0 }, 'in'], [1.3, { rootY: 4, squash: -0.9, lean: -0.1, chest: -0.3, head: -0.4, armF0: 2.6, armF1: 0.2, armB0: 2.2, armB1: 0.2, legF0: 0.25, legF1: -0.2, legB0: -0.25, legB1: 0.2 }, 'back'], [2.0, { rootY: 2, squash: -0.3, lean: -0.05, chest: -0.15, head: -0.2, armF0: 1.9, armF1: 0.5, armB0: 1.6, armB1: 0.5 }], [2.6, {}]],
    events: [{ t: 1.3, name: 'flash' }],
  }),
};

/** Samples a clip at time t (wrapped when looping, clamped otherwise) into `out`. */
export function sampleClip(clip: Clip, t: number, out: Float32Array): void {
  const keys = clip.keys;
  if (clip.loop) t = ((t % clip.duration) + clip.duration) % clip.duration;
  else t = Math.max(0, Math.min(clip.duration, t));
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.t - a.t;
  const k = span <= 0 ? 1 : Math.max(0, Math.min(1, (t - a.t) / span));
  const e = applyEase(b.ease, k);
  for (let c = 0; c < N_CHANNELS; c++) out[c] = a.pose[c] + (b.pose[c] - a.pose[c]) * e;
}

/** Events whose time lies in (t0, t1]; looping clips wrap. Calls `fn` per event. */
export function eventsBetween(clip: Clip, t0: number, t1: number, fn: (e: ClipEvent) => void): void {
  if (clip.events.length === 0 || t1 <= t0) return;
  const d = clip.duration;
  for (const e of clip.events) {
    if (clip.loop) {
      for (let n = Math.floor(t0 / d); n <= Math.floor(t1 / d); n++) {
        const te = e.t + n * d;
        if (te > t0 && te <= t1) fn(e);
      }
    } else if (e.t > t0 && e.t <= t1) fn(e);
  }
}
