// Anvilheart, the Hollow Guardian: a creature built from an anvil. Stubby stone legs, an anvil-shaped
// head with a horn "snout" and an ember eye slit, a caged rune core in the chest, and two detached
// floating fists linked to the shoulders by rune light. ~108 internal px tall.
// Local space: feet centre = (0,0), +x forward (the facing direction), -y up.
import { bevel, clamp, ell, hash2, line, lerp, mix, poly, R, rng, type Ctx } from '../env/px';

export type BossClip =
  | 'idle' | 'walk'
  | 'windupHammerfall' | 'strikeHammerfall' | 'windupSweep' | 'strikeSweep' | 'windupRunebolt' | 'strikeRunebolt'
  | 'windupForgequake' | 'strikeForgequake' | 'windupBarrage' | 'strikeBarrage'
  | 'hit' | 'stagger' | 'phase2' | 'phase3' | 'death';

export type BossEventType = 'contact' | 'projectile' | 'shockwave' | 'phase' | 'flare' | 'implode' | 'end';
export interface BossEvent {
  type: BossEventType;
  clip: BossClip;
  /** local position relative to the feet, +x forward */
  x: number;
  y: number;
  /** world position using the last placement (draw or setPlacement) */
  wx: number;
  wy: number;
  /** strike index within the clip (barrage has 0,1,2) */
  index: number;
  phase?: number;
}
export interface PlayOpts { onEvent?: (e: BossEvent) => void; /** time scale, 1 = authored speed */ speed?: number }

export const BOSS_HEIGHT = 108;
/** Seconds of the death clip: the collapse reads complete at DEATH_SECONDS (flare 1.0, implode 1.4, rubble 1.55 to 2.7). */
export const DEATH_SECONDS = 3.0;

interface Pose {
  bx: number; by: number; tilt: number; head: number;
  fLx: number; fLy: number; fLr: number; fRx: number; fRy: number; fRr: number;
  legL: number; legR: number; core: number; shake: number;
}
type PoseKey = keyof Pose;
const KEYS: PoseKey[] = ['bx', 'by', 'tilt', 'head', 'fLx', 'fLy', 'fLr', 'fRx', 'fRy', 'fRr', 'legL', 'legR', 'core', 'shake'];
const BASE: Pose = { bx: 0, by: 0, tilt: 0, head: 0, fLx: -52, fLy: -56, fLr: -0.15, fRx: 52, fRy: -52, fRr: 0.15, legL: 0, legR: 0, core: 0, shake: 0 };

type Ease = 'lin' | 'in' | 'out' | 'io';
interface KF { t: number; p: Partial<Pose>; e?: Ease }
type Anchor = 'fistL' | 'fistR' | 'core' | 'floor';
interface EvSpec { t: number; type: BossEventType; at: Anchor; dx?: number; index?: number; phase?: number }
interface ClipDef { dur: number; loop?: boolean; lambda: number; kfs: KF[]; events: EvSpec[] }

const ease = (e: Ease, u: number): number => (e === 'in' ? u * u : e === 'out' ? 1 - (1 - u) * (1 - u) : e === 'io' ? u * u * (3 - 2 * u) : u);

const CLIPS: Record<BossClip, ClipDef> = {
  idle: { dur: 2.4, loop: true, lambda: 6, kfs: [{ t: 0, p: {} }, { t: 1.2, p: { by: 1, core: 0.15 }, e: 'io' }, { t: 2.4, p: {}, e: 'io' }], events: [] },
  walk: {
    dur: 0.9, loop: true, lambda: 12,
    kfs: [{ t: 0, p: { legL: 0, legR: 7, by: 0, bx: -1, fLy: -52, fRy: -56 } }, { t: 0.225, p: { legL: 3, legR: 3, by: -2 }, e: 'io' }, { t: 0.45, p: { legL: 7, legR: 0, by: 0, bx: 1, fLy: -56, fRy: -52 }, e: 'io' }, { t: 0.675, p: { legL: 3, legR: 3, by: -2 }, e: 'io' }, { t: 0.9, p: { legL: 0, legR: 7, by: 0, bx: -1, fLy: -52, fRy: -56 }, e: 'io' }],
    events: [],
  },
  windupHammerfall: {
    dur: 1.1, lambda: 10,
    kfs: [{ t: 0, p: {} }, { t: 0.25, p: { by: 3, tilt: 0.06, fLx: -40, fRx: 40, fLy: -64, fRy: -62 }, e: 'out' }, { t: 0.95, p: { by: -4, tilt: -0.14, head: -3, fLx: -26, fRx: 26, fLy: -130, fRy: -132, fLr: -0.3, fRr: 0.3, core: 0.6 }, e: 'io' }, { t: 1.1, p: { by: -4, tilt: -0.14, head: -3, fLx: -26, fRx: 26, fLy: -134, fRy: -136, fLr: -0.3, fRr: 0.3, core: 0.6, shake: 1 } }],
    events: [],
  },
  strikeHammerfall: {
    dur: 0.75, lambda: 30,
    kfs: [{ t: 0, p: { by: -4, tilt: -0.14, fLx: -26, fRx: 26, fLy: -132, fRy: -134, fLr: -0.3, fRr: 0.3 } }, { t: 0.12, p: { by: 6, tilt: 0.22, head: 3, fLx: 12, fRx: 38, fLy: -12, fRy: -12, fLr: 0, fRr: 0, shake: 2 }, e: 'in' }, { t: 0.4, p: { by: 6, tilt: 0.2, fLx: 12, fRx: 38, fLy: -12, fRy: -12, shake: 0.5 }, e: 'out' }, { t: 0.75, p: {}, e: 'io' }],
    events: [{ t: 0.12, type: 'contact', at: 'floor', dx: 38 }],
  },
  windupSweep: {
    dur: 0.7, lambda: 12,
    kfs: [{ t: 0, p: {} }, { t: 0.7, p: { tilt: -0.18, by: 2, fRx: -66, fRy: -74, fRr: -0.9, fLx: -40, fLy: -60, head: -2 }, e: 'out' }],
    events: [],
  },
  strikeSweep: {
    dur: 0.55, lambda: 32,
    kfs: [{ t: 0, p: { tilt: -0.18, by: 2, fRx: -66, fRy: -74, fRr: -0.9, fLx: -40, fLy: -60 } }, { t: 0.08, p: { tilt: 0.04, fRx: 22, fRy: -26, fRr: 0.2 }, e: 'in' }, { t: 0.18, p: { tilt: 0.16, bx: 4, fRx: 92, fRy: -40, fRr: 0.5, shake: 1.5 }, e: 'lin' }, { t: 0.34, p: { tilt: 0.1, fRx: 66, fRy: -48, fRr: 0.3 }, e: 'out' }, { t: 0.55, p: {}, e: 'io' }],
    events: [{ t: 0.18, type: 'contact', at: 'fistR' }],
  },
  windupRunebolt: {
    dur: 0.9, lambda: 10,
    kfs: [{ t: 0, p: {} }, { t: 0.9, p: { tilt: -0.1, by: 2, head: -4, fLx: -22, fLy: -60, fRx: 24, fRy: -60, fLr: 0.3, fRr: -0.3, core: 1.8, shake: 0.8 }, e: 'out' }],
    events: [],
  },
  strikeRunebolt: {
    dur: 0.55, lambda: 28,
    kfs: [{ t: 0, p: { tilt: -0.1, by: 2, fLx: -22, fLy: -60, fRx: 24, fRy: -60, core: 1.8 } }, { t: 0.1, p: { tilt: 0.12, bx: 3, fRx: 70, fRy: -58, fRr: 0, fLx: -40, core: 2.4, shake: 1.2 }, e: 'in' }, { t: 0.55, p: {}, e: 'io' }],
    events: [{ t: 0.1, type: 'contact', at: 'core', dx: 22 }, { t: 0.1, type: 'projectile', at: 'core', dx: 22 }],
  },
  windupForgequake: {
    dur: 1.3, lambda: 9,
    kfs: [{ t: 0, p: {} }, { t: 0.55, p: { by: -9, legR: 10, tilt: -0.08, fLx: -42, fRx: 42, fLy: -98, fRy: -100, core: 0.8 }, e: 'out' }, { t: 1.3, p: { by: -9, legR: 10, tilt: -0.1, fLx: -42, fRx: 42, fLy: -104, fRy: -106, core: 1.2, shake: 1.2 }, e: 'lin' }],
    events: [],
  },
  strikeForgequake: {
    dur: 0.7, lambda: 30,
    kfs: [{ t: 0, p: { by: -9, legR: 10, tilt: -0.1, fLx: -42, fRx: 42, fLy: -104, fRy: -106 } }, { t: 0.14, p: { by: 8, legR: 0, tilt: 0.08, fLx: -36, fRx: 36, fLy: -10, fRy: -10, shake: 3 }, e: 'in' }, { t: 0.45, p: { by: 6, fLx: -36, fRx: 36, fLy: -10, fRy: -10, shake: 0.6 }, e: 'out' }, { t: 0.7, p: {}, e: 'io' }],
    events: [{ t: 0.14, type: 'contact', at: 'floor', dx: 30 }, { t: 0.14, type: 'shockwave', at: 'floor', dx: 30 }],
  },
  windupBarrage: {
    dur: 0.6, lambda: 14,
    kfs: [{ t: 0, p: {} }, { t: 0.6, p: { tilt: -0.1, fLx: -60, fLy: -58, fRx: -14, fRy: -58, fRr: -0.2, core: 0.5 }, e: 'out' }],
    events: [],
  },
  strikeBarrage: {
    dur: 0.95, lambda: 34,
    kfs: [
      { t: 0, p: { tilt: -0.1, fLx: -60, fLy: -58, fRx: -14, fRy: -58 } },
      { t: 0.1, p: { tilt: 0.08, bx: 4, fRx: 80, fRy: -56, fRr: 0 }, e: 'in' }, { t: 0.22, p: { bx: 0, fRx: 30, fRy: -52, fRr: 0.15 }, e: 'out' },
      { t: 0.34, p: { tilt: 0.1, bx: 4, fLx: 74, fLy: -54, fLr: 0 }, e: 'in' }, { t: 0.46, p: { bx: 0, fLx: -48, fLy: -56, fLr: -0.15 }, e: 'out' },
      { t: 0.58, p: { tilt: 0.14, bx: 6, fRx: 86, fRy: -60, fRr: 0, fLx: 50, fLy: -50, shake: 1.5 }, e: 'in' }, { t: 0.8, p: { bx: 0, tilt: 0.04, fRx: 52, fRy: -52, fLx: -52 }, e: 'out' },
      { t: 0.95, p: {}, e: 'io' },
    ],
    events: [{ t: 0.1, type: 'contact', at: 'fistR', index: 0 }, { t: 0.34, type: 'contact', at: 'fistL', index: 1 }, { t: 0.58, type: 'contact', at: 'fistR', index: 2 }],
  },
  hit: {
    dur: 0.38, lambda: 30,
    kfs: [{ t: 0, p: { bx: -7, tilt: -0.15, by: 2, head: -3, fLx: -60, fLy: -62, fRx: 40, fRy: -68, shake: 1.5 } }, { t: 0.38, p: {}, e: 'out' }],
    events: [],
  },
  stagger: {
    dur: 1.1, lambda: 14,
    kfs: [{ t: 0, p: { bx: -4, tilt: -0.2, by: 4, head: 3, fLx: -48, fLy: -28, fRx: 42, fRy: -30, core: -0.2 } }, { t: 0.3, p: { bx: -6, tilt: -0.24, by: 6, head: 5, fLx: -50, fLy: -24, fRx: 44, fRy: -26, shake: 0.8 }, e: 'out' }, { t: 0.8, p: { bx: -3, tilt: -0.14, by: 3, head: 3, fLx: -50, fLy: -34, fRx: 44, fRy: -36 }, e: 'io' }, { t: 1.1, p: {}, e: 'io' }],
    events: [],
  },
  phase2: {
    dur: 1.35, lambda: 12,
    kfs: [{ t: 0, p: {} }, { t: 0.2, p: { by: 5, tilt: 0.1, fLx: -30, fRx: 30, fLy: -50, fRy: -50, shake: 1 }, e: 'out' }, { t: 0.45, p: { by: -3, tilt: -0.22, head: -4, fLx: -64, fRx: 64, fLy: -92, fRy: -92, core: 1.6, shake: 2.5 }, e: 'in' }, { t: 0.9, p: { by: -2, tilt: -0.16, fLx: -62, fRx: 62, fLy: -88, fRy: -88, core: 1.2, shake: 1.2 }, e: 'lin' }, { t: 1.35, p: {}, e: 'io' }],
    events: [{ t: 0.42, type: 'phase', at: 'core', phase: 2 }],
  },
  phase3: {
    dur: 1.5, lambda: 12,
    kfs: [{ t: 0, p: {} }, { t: 0.25, p: { by: 7, tilt: 0.14, fLx: -28, fRx: 28, fLy: -46, fRy: -46, shake: 1.5 }, e: 'out' }, { t: 0.55, p: { by: -4, tilt: -0.26, head: -5, fLx: -68, fRx: 68, fLy: -100, fRy: -100, core: 2.2, shake: 3.2 }, e: 'in' }, { t: 1.05, p: { by: -3, tilt: -0.2, fLx: -66, fRx: 66, fLy: -96, fRy: -96, core: 1.8, shake: 2 }, e: 'lin' }, { t: 1.5, p: {}, e: 'io' }],
    events: [{ t: 0.5, type: 'phase', at: 'core', phase: 3 }],
  },
  death: {
    dur: 3.0, lambda: 10,
    kfs: [{ t: 0, p: { shake: 0.5 } }, { t: 0.9, p: { shake: 3, core: 1.2, tilt: -0.05, fLx: -56, fRx: 56 }, e: 'in' }, { t: 1.4, p: { shake: 4, core: 2.4, by: -3 }, e: 'in' }, { t: 1.55, p: { shake: 0, core: 3, by: 2 }, e: 'out' }, { t: 3.0, p: { shake: 0, core: 0 }, e: 'lin' }],
    events: [{ t: 1.0, type: 'flare', at: 'core' }, { t: 1.4, type: 'implode', at: 'core' }],
  },
};
const INIT_STRIKE: BossClip[] = ['strikeHammerfall', 'strikeSweep', 'strikeRunebolt', 'strikeForgequake', 'strikeBarrage'];
export const BOSS_STRIKE_CLIPS: readonly BossClip[] = INIT_STRIKE;
export const BOSS_CLIPS: readonly BossClip[] = Object.keys(CLIPS) as BossClip[];

function sample(def: ClipDef, t: number, out: Pose): void {
  const kfs = def.kfs;
  let prev: Pose = { ...BASE };
  let prevT = 0;
  for (let i = 0; i < kfs.length; i++) {
    const kf = kfs[i];
    const cur: Pose = { ...prev, ...(i === 0 ? { ...BASE, ...kf.p } : kf.p) } as Pose;
    // channels not named in a keyframe return to base on the way (except in the first), so poses stay readable
    if (i > 0) for (const k of KEYS) if (!(k in kf.p)) cur[k] = BASE[k];
    if (t <= kf.t || i === kfs.length - 1) {
      if (i === 0 || t >= kf.t) { Object.assign(out, cur); return; }
      const u = clamp((t - prevT) / Math.max(1e-6, kf.t - prevT), 0, 1), e = ease(kf.e ?? 'lin', u);
      for (const k of KEYS) out[k] = lerp(prev[k], cur[k], e);
      return;
    }
    prev = cur; prevT = kf.t;
  }
}

interface Debris { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; landed: boolean }

const INK = '#16110e';
const ST = { dark: '#3a3a4c', mid: '#62647c', light: '#868aa4', hi: '#c0c6e0', warm: '#7a625a' };
const RUNE = '#52f5e6', RUNE_D = '#127078', RUNE_L = '#d4fff8', EMB = '#ff8a2a', EMB_D = '#8a2a10', EMB_L = '#ffe08a';

export class AnvilheartRig {
  phase: 1 | 2 | 3 = 1;
  clip: BossClip = 'idle';
  clipTime = 0;
  dead = false;
  /** 0 = standing, 1 = fully collapsed into rubble */
  collapse = 0;
  private cur: Pose = { ...BASE };
  private tgt: Pose = { ...BASE };
  private speed = 1;
  private onEvent?: (e: BossEvent) => void;
  private fired = new Set<number>();
  private flashT = 0;
  private flashMax = 0.12;
  private time = 0;
  private plate = 0;
  private crack = 0.12;
  private enrage = 0;
  private coreK = 1;
  private debris: Debris[] = [];
  private px = 0;
  private py = 0;
  private pf = 1;
  private cracks: number[][];
  private rubble: number[][];

  constructor() {
    const rr = rng(1234);
    this.cracks = [];
    const starts: [number, number][] = [[-8, -66], [12, -64], [-20, -40], [18, -36], [-30, -90], [-10, -96], [8, -20], [-14, -26], [30, -80]];
    for (const [sx, sy] of starts) {
      const pts = [sx, sy];
      let x = sx, y = sy;
      for (let k = 0; k < 5; k++) { x += (rr() - 0.5) * 9; y += 3 + rr() * 6; pts.push(x, y); }
      this.cracks.push(pts);
    }
    this.rubble = [];
    for (let i = 0; i < 24; i++) {
      const cx = (rr() - 0.5) * 92 * (1 - i * 0.015), r = 8 + rr() * 13, cy = -r * 0.55 - Math.max(0, 26 - Math.abs(cx) * 0.55) * (0.5 + rr());
      this.rubble.push([cx, cy, r, rr() * 6.28, i]);
    }
  }

  setPlacement(x: number, y: number, facing: 1 | -1): void { this.px = x; this.py = y; this.pf = facing; }

  play(clip: BossClip, opts: PlayOpts = {}): void {
    if (this.dead && clip !== 'idle') return;
    this.clip = clip;
    this.clipTime = 0;
    this.speed = opts.speed ?? 1;
    this.onEvent = opts.onEvent;
    this.fired.clear();
    if (clip === 'hit') this.flash(120);
    if (clip === 'death') { this.dead = false; this.collapse = 0; }
    sample(CLIPS[clip], 0, this.tgt);
    if (INIT_STRIKE.includes(clip) || clip === 'hit') this.cur = { ...this.tgt }; // snap into attacks and hits
  }
  flash(ms: number): void { this.flashT = ms / 1000; this.flashMax = ms / 1000; }
  /** Phase 2 pops the chest plate; phase 3 enrages. Visuals blend; plate debris spawns on the 1 to 2 edge. */
  setPhase(p: 1 | 2 | 3): void {
    if (p === this.phase) return;
    if (this.phase === 1 && p >= 2) this.spawnDebris();
    this.phase = p;
  }
  /** Back to a fresh phase-1 guardian (retry). */
  reset(): void {
    this.phase = 1; this.clip = 'idle'; this.clipTime = 0; this.dead = false; this.collapse = 0; this.plate = 0; this.crack = 0.12; this.enrage = 0;
    this.cur = { ...BASE }; this.tgt = { ...BASE }; this.debris = []; this.flashT = 0; this.fired.clear(); this.onEvent = undefined;
  }
  /** Jump to the end of the death clip: the heap of rubble, no animation (Skip). */
  settle(): void {
    this.clip = 'death'; this.clipTime = CLIPS.death.dur; this.dead = true; this.collapse = 1; this.crack = 1;
    this.cur = { ...BASE, core: 0 }; this.tgt = { ...this.cur }; this.flashT = 0; this.onEvent = undefined;
  }
  get durationOf(): (c: BossClip) => number { return (c) => CLIPS[c].dur; }

  private spawnDebris(): void {
    const rr = rng(99);
    for (let i = 0; i < 7; i++) this.debris.push({ x: (rr() - 0.5) * 20, y: -52 + (rr() - 0.5) * 12, vx: (rr() - 0.4) * 90, vy: -70 - rr() * 60, r: rr() * 6, vr: (rr() - 0.5) * 12, s: 2 + rr() * 3, landed: false });
  }

  private anchor(a: Anchor, dx = 0): { x: number; y: number } {
    const f = this.fistPos();
    if (a === 'fistR') return { x: f.rx + dx, y: f.ry };
    if (a === 'fistL') return { x: f.lx + dx, y: f.ly };
    if (a === 'core') return { x: this.cur.bx + dx, y: -50 + this.cur.by };
    return { x: this.cur.bx + dx, y: 0 };
  }
  private fistPos(): { lx: number; ly: number; rx: number; ry: number } {
    const c = this.cur, b = this.bob(), k = this.collapse * this.collapse;
    return { lx: lerp(c.bx + c.fLx, -62, k), ly: lerp(c.by + c.fLy + b.l, -9, k), rx: lerp(c.bx + c.fRx, 62, k), ry: lerp(c.by + c.fRy + b.r, -9, k) };
  }
  private bob(): { l: number; r: number } {
    if (this.dead) return { l: 0, r: 0 };
    const rate = 1.7 + this.enrage * 1.6, amp = this.clip === 'idle' || this.clip === 'walk' ? 2.6 + this.enrage * 1.2 : 0.6;
    return { l: Math.sin(this.time * rate) * amp, r: Math.sin(this.time * rate + 1.9) * amp };
  }
  private emit(type: BossEventType, at: Anchor, dx: number, index: number, phase?: number): void {
    const p = this.anchor(at, dx);
    const e: BossEvent = { type, clip: this.clip, x: p.x, y: p.y, wx: this.px + this.pf * p.x, wy: this.py + p.y, index, phase };
    this.onEvent?.(e);
  }

  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const def = CLIPS[this.clip];
    const prevT = this.clipTime;
    this.clipTime += dt * this.speed;
    // events fire when the clip clock crosses their time (once each)
    def.events.forEach((ev, i) => {
      if (!this.fired.has(i) && prevT <= ev.t && this.clipTime >= ev.t) {
        this.fired.add(i);
        if (ev.type === 'phase' && ev.phase) this.setPhase(ev.phase as 2 | 3);
        this.emit(ev.type, ev.at, ev.dx ?? 0, ev.index ?? 0, ev.phase);
      }
    });
    let tt = this.clipTime;
    if (def.loop) tt = tt % def.dur;
    sample(def, Math.min(tt, def.dur), this.tgt);
    const k = 1 - Math.exp(-def.lambda * dt);
    for (const key of KEYS) this.cur[key] += (this.tgt[key] - this.cur[key]) * k;
    if (this.clip === 'death') {
      this.collapse = clamp((this.clipTime - 1.55) / 1.15, 0, 1);
      this.crack = clamp(this.clipTime / 0.9, 0.2, 1);
    }
    if (!def.loop && this.clipTime >= def.dur) {
      const finished = this.clip;
      if (finished === 'death') {
        this.dead = true; this.collapse = 1; this.crack = 1; this.cur = { ...BASE, core: 0 }; this.tgt = { ...this.cur };
        this.onEvent?.({ type: 'end', clip: finished, x: 0, y: 0, wx: this.px, wy: this.py, index: 0 });
        this.clipTime = def.dur;
        return;
      }
      const cb = this.onEvent;
      this.onEvent = undefined;
      this.emitEnd(finished, cb);
      this.clip = 'idle'; this.clipTime = 0; this.fired.clear(); this.speed = 1;
    }
    // persistent phase look, damped
    const tPlate = this.phase >= 2 ? 1 : 0, tCrack = this.clip === 'death' ? this.crack : this.phase === 1 ? 0.12 : this.phase === 2 ? 0.6 : 0.95, tEnr = this.phase === 3 ? 1 : 0;
    this.plate += (tPlate - this.plate) * (1 - Math.exp(-9 * dt));
    if (this.clip !== 'death') this.crack += (tCrack - this.crack) * (1 - Math.exp(-3 * dt));
    this.enrage += (tEnr - this.enrage) * (1 - Math.exp(-2.5 * dt));
    this.coreK = this.phase === 1 ? 0.8 : this.phase === 2 ? 1.15 : 1.35;
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
    for (const d of this.debris) {
      if (d.landed) continue;
      d.vy += 360 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.vr * dt;
      if (d.y >= -d.s) { d.y = -d.s * 0.5; d.landed = true; d.vx = 0; d.vy = 0; }
    }
  }
  private emitEnd(finished: BossClip, cb?: (e: BossEvent) => void): void {
    cb?.({ type: 'end', clip: finished, x: this.cur.bx, y: 0, wx: this.px + this.pf * this.cur.bx, wy: this.py, index: 0 });
  }

  /** World positions (using the last placement). */
  points(): { core: { x: number; y: number }; fistL: { x: number; y: number }; fistR: { x: number; y: number }; head: { x: number; y: number }; bolt: { x: number; y: number } } {
    const f = this.fistPos(), c = this.cur;
    const W = (x: number, y: number): { x: number; y: number } => ({ x: this.px + this.pf * x, y: this.py + y });
    const hp = this.headPos();
    return { core: W(c.bx + Math.sin(c.tilt) * 18, -50 + c.by), fistL: W(f.lx, f.ly), fistR: W(f.rx, f.ry), head: W(hp.x, hp.y), bolt: W(c.bx + 28, -52 + c.by) };
  }
  private headPos(): { x: number; y: number } {
    const c = this.cur;
    return { x: c.bx + Math.sin(c.tilt) * 80 + 8, y: c.by - 86 + c.head };
  }

  draw(ctx: Ctx, x: number, y: number, facing: 1 | -1): void {
    this.setPlacement(x, y, facing);
    const c = this.cur;
    const flashK = this.flashT > 0 ? clamp(this.flashT / this.flashMax, 0, 1) : 0;
    const deathFlash = this.clip === 'death' ? clamp((this.clipTime - 1.0) / 0.4, 0, 1) * (this.clipTime < 1.55 ? 1 : clamp(1 - (this.clipTime - 1.55) / 0.35, 0, 1)) : 0;
    const wh = Math.max(flashK * 0.85, deathFlash * 0.7);
    const col = (hex: string): string => (wh > 0.02 ? mix(hex, '#ffffff', wh) : hex);
    const shk = c.shake;
    const jx = shk > 0.05 ? Math.round(Math.sin(this.time * 83) * shk) : 0, jy = shk > 0.05 ? Math.round(Math.cos(this.time * 71) * shk * 0.6) : 0;
    const ox = x + jx, oy = y + jy;
    const T = (pts: number[]): number[] => {
      const o = new Array<number>(pts.length);
      for (let i = 0; i < pts.length; i += 2) { o[i] = ox + facing * pts[i]; o[i + 1] = oy + pts[i + 1]; }
      return o;
    };
    const P = (px: number, py: number): [number, number] => [ox + facing * px, oy + py];
    const B = (pts: number[], fill: string, hi: string, lo: string): void => bevel(ctx, T(pts), col(fill), col(hi), col(lo), INK);
    const collapse = this.collapse;
    const enr = this.enrage;
    const glowCol = enr > 0.5 ? EMB : RUNE;
    const glowL = enr > 0.5 ? EMB_L : RUNE_L;
    const pulse = 0.65 + 0.35 * Math.sin(this.time * (3 + enr * 3));

    // contact shadow
    ell(ctx, ox, y + 1, 34 - collapse * 4, 4, 'rgba(8,4,10,0.28)');
    ell(ctx, ox, y + 1, 28, 3.2, 'rgba(8,4,10,0.45)');
    ell(ctx, ox, y + 1, 18, 2.2, 'rgba(8,4,10,0.4)');

    // rubble heap grows as the body collapses; once dead it is all that remains
    if (collapse > 0.25) {
      const g = clamp((collapse - 0.25) / 0.75, 0, 1);
      for (const [cx, cy, r, rot, i] of this.rubble) {
        const rr = r * (0.4 + 0.6 * g), pts: number[] = [];
        for (let k = 0; k < 6; k++) { const a = rot + (k / 6) * 6.28, rd = rr * (0.7 + 0.5 * hash2(k, i, 5)); pts.push(cx * g + Math.cos(a) * rd, cy * g + Math.sin(a) * rd * 0.7); }
        B(pts, i % 3 ? ST.mid : ST.dark, ST.light, ST.dark);
      }
      // the broken horn and an eye-slit fragment on top of the heap
      if (g > 0.6) {
        B([-12, -22 * g, 12, -26 * g, 34, -12 * g, 30, -8 * g, 6, -14 * g, -14, -12 * g], ST.mid, ST.hi, ST.dark);
      }
      // the dying core: a small ember in the rubble
      const emb = this.dead ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 4);
      ell(ctx, ...P(6, -14), 3, 2.4, EMB_D);
      ell(ctx, ...P(6, -14), 1.8, 1.4, emb > 0.4 ? EMB : EMB_D);
    }
    const sink = collapse * collapse;
    const sy = 1 - sink * 0.9;
    const gy = (v: number): number => v * sy; // vertical squash toward the floor while collapsing
    const lean = c.tilt + collapse * 0.5;
    const rot = (px: number, py: number, pivX: number, pivY: number, a: number): [number, number] => {
      const dx = px - pivX, dy = py - pivY, co = Math.cos(a), si = Math.sin(a);
      return [pivX + dx * co - dy * si, pivY + dx * si + dy * co];
    };
    const upper = (pts: number[]): number[] => {
      const o = new Array<number>(pts.length);
      for (let i = 0; i < pts.length; i += 2) {
        const [rx, ry] = rot(pts[i], pts[i + 1], 0, -30, lean);
        o[i] = rx + c.bx + collapse * 4; o[i + 1] = gy(ry) + c.by * (1 - collapse);
      }
      return o;
    };
    const legPts = (side: number, lift: number): number[] => {
      const s = side;
      return [s * 24, -lift, s * 24, -5 - lift, s * 21, -8 - lift, s * 19, gy(-22) - lift, s * 5, gy(-22) - lift, s * 4, -8 - lift, s * 1, -5 - lift, s * 1, -lift];
    };
    const crackLine = (pts: number[], upperPart: boolean): void => {
      const n = Math.max(2, Math.floor((pts.length / 2) * clamp(this.crack, 0, 1)));
      for (let k = 0; k < n - 1; k++) {
        const a = upperPart ? upper([pts[k * 2], pts[k * 2 + 1]]) : [pts[k * 2], pts[k * 2 + 1]], b = upperPart ? upper([pts[k * 2 + 2], pts[k * 2 + 3]]) : [pts[k * 2 + 2], pts[k * 2 + 3]];
        const [ax, ay] = P(a[0], a[1]), [bx, by] = P(b[0], b[1]);
        line(ctx, ax, ay, bx, by, '#0a0810');
        if (this.crack > 0.45 || enr > 0.1) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          line(ctx, ax + facing * 0, ay + 1, bx, by + 1, enr > 0.3 ? `rgba(255,${Math.round(110 + 60 * pulse)},30,0.75)` : 'rgba(40,200,190,0.55)');
          ctx.restore();
        }
      }
    };

    // back fist + link, back leg
    const fp = this.fistPos();
    const fistFall = (side: number): [number, number] => {
      const tx = side * (62 + 8 * side * side * 0), ty = -9;
      const fxp = side < 0 ? fp.lx : fp.rx, fyp = side < 0 ? fp.ly : fp.ry;
      return [lerp(fxp, tx, sink), lerp(fyp, ty, sink)];
    };
    const [flx, fly] = fistFall(-1);
    const [frx, fry] = fistFall(1);
    const link = (sx: number, shy: number, fx: number, fy: number): void => {
      const a = upper([sx, shy]);
      const n = 8;
      for (let i = 1; i < n; i++) {
        const u = i / n, lx = lerp(a[0], fx, u), ly = lerp(a[1], fy, u) + Math.sin(u * Math.PI) * 4;
        const [px2, py2] = P(lx, ly);
        R(ctx, px2 - 2, py2 - 2, 5, 5, INK);
      }
      for (let i = 1; i < n; i++) {
        const u = i / n, lx = lerp(a[0], fx, u), ly = lerp(a[1], fy, u) + Math.sin(u * Math.PI) * 4;
        const [px2, py2] = P(lx, ly);
        const on = (i + Math.floor(this.time * 8)) % 2 === 0;
        R(ctx, px2 - 1, py2 - 1, 3, 3, col(on ? glowL : glowCol));
        if (collapse > 0.2) break;
      }
    };
    const fist = (cx: number, cy: number, r: number, back: boolean): void => {
      const s = back ? 0.92 : 1.08;
      const body = [-12, -10, 8, -13, 14, -7, 15, 7, 9, 13, -10, 12, -14, 2];
      const pts = body.map((v, i) => (i % 2 ? v * s : v * s));
      const tr = (arr: number[]): number[] => {
        const o = new Array<number>(arr.length);
        for (let i = 0; i < arr.length; i += 2) {
          const [rx, ry] = rot(arr[i], arr[i + 1], 0, 0, r);
          o[i] = cx + rx; o[i + 1] = cy + ry;
        }
        return o;
      };
      B(tr(pts), back ? ST.mid : ST.light, back ? ST.light : ST.hi, ST.dark);
      for (let k = 0; k < 4; k++) B(tr([13 * s, (-9 + k * 5.5) * s, 18 * s, (-8 + k * 5.5) * s, 18 * s, (-3 + k * 5.5) * s, 13 * s, (-2 + k * 5.5) * s]), ST.light, ST.hi, ST.dark);
      B(tr([-6 * s, -10 * s, 4 * s, -17 * s, 10 * s, -12 * s, 6 * s, -9 * s]), ST.mid, ST.light, ST.dark);
      // glowing wrist cuff where the rune link attaches
      const cf = tr([-16 * s, -5 * s, -12 * s, -5 * s, -12 * s, 6 * s, -16 * s, 6 * s]);
      poly(ctx, T(cf), col(glowCol));
      if (this.crack > 0.5) { const [a, b] = P(cx - 2, cy - 4); line(ctx, a, b, a + facing * 4, b + 6, '#0a0810'); }
    };

    if (collapse >= 1) { fist(flx, fly, 0.5, true); fist(frx, fry, -0.4, false); this.drawDebris(ctx, T, col); return; }
    link(-30, -62, flx, fly);
    fist(flx, fly + 0, c.fLr, true);

    // legs (back, front)
    B(legPts(-1, c.legL * (1 - collapse)), ST.mid, ST.light, ST.dark);
    B(legPts(1, c.legR * (1 - collapse)), ST.light, ST.hi, ST.dark);
    for (const s of [-1, 1]) { const [kx, ky] = P(s * 12, gy(-16) - (s < 0 ? c.legL : c.legR)); R(ctx, kx - 1, ky, 3, 1, col(RUNE_D)); }
    // waist and torso (anvil body)
    B(upper([-14, -20, 14, -20, 16, -34, -16, -34]), ST.dark, ST.mid, '#22202a');
    for (let k = 0; k < 4; k++) { const p = upper([-12 + k * 8, -30]); const [rx, ry] = P(p[0], p[1]); R(ctx, rx, ry, 4, 1, col(RUNE_D)); }
    B(upper([-18, -32, 18, -32, 31, -52, 33, -68, -33, -68, -31, -52]), ST.mid, ST.light, ST.dark);
    // heavy shoulder blocks
    for (const s of [-1, 1]) B(upper([s * 22, -70, s * 38, -66, s * 41, -54, s * 34, -48, s * 24, -52]), s < 0 ? ST.mid : ST.light, ST.hi, ST.dark);
    // caged core
    const cc = upper([0, -50]);
    const cr = (9 + 5 * (this.phase >= 2 ? 1 : 0)) * (0.7 + 0.3 * this.coreK);
    const cs = clamp(1 + c.core * 0.45, 0.2, 2.2) * (this.clip === 'death' && this.clipTime > 1.4 ? clamp(1 - (this.clipTime - 1.4) / 0.15, 0, 1) : 1);
    const [cxs, cys] = P(cc[0], cc[1]);
    if (this.phase >= 2 || this.plate < 0.98) {
      B(upper([-15, -64, 15, -64, 17, -50, 0, -36, -17, -50]), '#1a1822', ST.dark, '#0a0810');
      poly(ctx, T(upper([-12, -60, 12, -60, 13, -50, 0, -40, -13, -50])), '#06040c');
    }
    // plate that covers the core in phase 1 and cracks off in phase 2
    const core = (): void => {
      if (cs > 0.05) {
        const r = cr * cs;
        const brightness = (0.7 + 0.3 * pulse) * this.coreK;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 3; i >= 1; i--) ell(ctx, cxs, cys, r * (1 + i * 0.55), r * (1 + i * 0.55), `rgba(${enr > 0.5 ? '255,120,30' : '40,220,210'},${(0.05 * brightness).toFixed(3)})`);
        ctx.restore();
        poly(ctx, [cxs, cys - r, cxs + r * 0.8, cys, cxs, cys + r, cxs - r * 0.8, cys], INK);
        poly(ctx, [cxs, cys - r + 1, cxs + r * 0.8 - 1, cys, cxs, cys + r - 1, cxs - r * 0.8 + 1, cys], col(enr > 0.5 ? EMB_D : RUNE_D));
        poly(ctx, [cxs, cys - r * 0.7, cxs + r * 0.55, cys, cxs, cys + r * 0.7, cxs - r * 0.55, cys], col(glowCol));
        poly(ctx, [cxs, cys - r * 0.35, cxs + r * 0.28, cys, cxs, cys + r * 0.35, cxs - r * 0.28, cys], col(glowL));
        R(ctx, cxs - 0.5, cys - 0.5, 1, 1, '#ffffff');
      }
      // cage bars
      for (const dx of [-7, -2.5, 2.5, 7]) {
        const a = upper([dx, -62]), b = upper([dx * 0.9, -38]);
        const [ax, ay] = P(a[0], a[1]), [bx, by] = P(b[0], b[1]);
        if (this.phase >= 2 || this.plate < 0.9) line(ctx, ax, ay, bx, by, col('#2a2830'));
      }
    };
    core();
    if (this.plate < 0.97) {
      const pk = this.plate;
      const plate = upper([-19, -62, 19, -62, 22, -48, 0, -34, -22, -48]);
      ctx.save();
      if (pk > 0.02) ctx.globalAlpha = clamp(1 - pk * 3, 0, 1);
      if (pk < 0.34) {
        B(plate, '#6a5650', '#c8a888', '#2a2020');
        line(ctx, ...P(...(upper([-19, -62]) as [number, number])), ...P(...(upper([19, -62]) as [number, number])), col('#d8a860'));
        // A narrow furnace window admits a little light through the closed breastplate.
        // The opening and its latch leave with the plate when phase two exposes the core.
        B(upper([-10, -54, -6, -58, 6, -58, 10, -54, 8, -46, 0, -41, -8, -46]),
          '#373842', '#a38865', '#302825');
        poly(ctx, T(upper([-6, -54, 6, -54, 5, -49, 0, -46, -5, -49])), col(INK));
        for (const dx of [-3, 2]) {
          poly(ctx, T(upper([dx, -53, dx + 2, -53, dx + 2, -49, dx, -50])), col(RUNE_D));
          poly(ctx, T(upper([dx, -53, dx + 2, -53, dx + 2, -51, dx, -51])), col(RUNE));
        }
        poly(ctx, T(upper([-3, -45, 3, -45, 2, -43, -2, -43])), col('#a38865'));
        for (const [rx, ry] of [[-16, -58], [16, -58], [-18, -48], [18, -48]]) { const q = upper([rx, ry]); const [qx, qy] = P(q[0], q[1]); R(ctx, qx, qy, 2, 2, '#3a2a24'); R(ctx, qx, qy, 1, 1, '#c8b09a'); }
        if (this.crack > 0.1) { const a = upper([-10, -60]), b = upper([2, -42]); const [ax, ay] = P(a[0], a[1]), [bx, by] = P(b[0], b[1]); line(ctx, ax, ay, bx, by, '#0a0810'); }
      }
      ctx.restore();
    }
    // cracks over the body
    for (let i = 0; i < this.cracks.length; i++) crackLine(this.cracks[i], i < 7);
    // rune bands on the torso
    for (let k = 0; k < 3; k++) { const q = upper([-26 + k * 3, -58 + k * 7]); const [qx, qy] = P(q[0], q[1]); R(ctx, qx, qy, 2, 1, col(RUNE_D)); const q2 = upper([24 - k * 3, -58 + k * 7]); const [qx2, qy2] = P(q2[0], q2[1]); R(ctx, qx2, qy2, 2, 1, col(RUNE_D)); }

    // head: an anvil with a horn for a snout, a recessed face plate and an ember eye slit
    const hd = c.head * (1 - collapse) + collapse * 24;
    const hu = (pts: number[]): number[] => {
      const o = new Array<number>(pts.length);
      for (let i = 0; i < pts.length; i += 2) {
        const [rx, ry] = rot(pts[i], pts[i + 1] + hd, 0, -30, lean + collapse * 0.6);
        o[i] = rx + c.bx + collapse * 8; o[i + 1] = gy(ry) * (1 - collapse * 0.2) + c.by * (1 - collapse) + collapse * 20;
      }
      return o;
    };
    // heel step, body of the anvil, then the polished top face with the horn
    B(hu([-46, -98, -34, -98, -34, -86, -46, -86]), ST.mid, ST.light, ST.dark);
    B(hu([-32, -90, 32, -90, 28, -82, 20, -74, 16, -70, -16, -70, -20, -74, -28, -82]), ST.mid, ST.light, '#26263a');
    poly(ctx, T(hu([0, -88, 30, -88, 26, -80, 18, -74, 14, -72, 0, -72])), col('#1c1c2c'));
    B(hu([-36, -102, 26, -102, 44, -99, 62, -93, 58, -89, 32, -90, -36, -90]), ST.light, ST.hi, ST.dark);
    line(ctx, ...P(...(hu([-34, -101]) as [number, number])), ...P(...(hu([24, -101]) as [number, number])), col('#e4e8ff'));
    for (const [sx, sh] of [[-24, 11], [-12, 15], [0, 11]]) { const a2 = hu([sx, -102]); B([a2[0] - 4, a2[1] + 1, a2[0], a2[1] - sh, a2[0] + 5, a2[1] + 1], ST.light, ST.hi, ST.dark); }
    // ember eye slit under a heavy brow
    const eye = hu([6, -83]);
    const ex = eye[0], ey = eye[1];
    const eyeB = (0.65 + 0.35 * pulse) * (1 + enr * 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, ...P(ex + 10, ey + 1), 16, 7, `rgba(255,120,30,${(0.14 * eyeB).toFixed(3)})`);
    ctx.restore();
    poly(ctx, T([ex - 2, ey - 2, ex + 24, ey + 1, ex + 24, ey + 5, ex - 2, ey + 4]), INK);
    poly(ctx, T([ex - 1, ey - 1, ex + 23, ey + 2, ex + 23, ey + 4, ex - 1, ey + 3]), col(enr > 0.3 ? '#ff5a1a' : EMB));
    R(ctx, ...P(ex + 6, ey + 1), 12, 1, col(EMB_L));
    line(ctx, ...P(ex - 4, ey - 3), ...P(ex + 26, ey), INK);
    if (this.crack > 0.3) { const [ax, ay] = P(ex - 18, ey - 8), [bx, by] = P(ex - 12, ey + 10); line(ctx, ax, ay, bx, by, '#0a0810'); if (this.crack > 0.5) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; line(ctx, ax, ay + 1, bx, by + 1, enr > 0.3 ? 'rgba(255,130,40,0.7)' : 'rgba(40,200,190,0.5)'); ctx.restore(); } }

    // front fist and its link on top
    link(30, -62, frx, fry);
    fist(frx, fry, c.fRr, false);
    // impact glow when slamming
    if (this.clip === 'strikeHammerfall' && this.clipTime > 0.1 && this.clipTime < 0.3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ell(ctx, ...P(c.bx + 38, -2), 24, 4, 'rgba(255,200,120,0.35)'); ctx.restore(); }
    // runebolt charge: crackling light gathering at the core
    if (this.clip === 'windupRunebolt') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const k = clamp(this.clipTime / 0.9, 0, 1);
      for (let i = 0; i < 8; i++) { const a = this.time * 6 + (i / 8) * 6.28, r = 26 * (1 - k) + 6; R(ctx, cxs + Math.cos(a) * r, cys + Math.sin(a) * r * 0.8, 2, 2, `rgba(120,255,240,${(0.5 + 0.5 * k).toFixed(2)})`); }
      ctx.restore();
    }
    this.drawDebris(ctx, T, col);
  }

  private drawDebris(ctx: Ctx, T: (p: number[]) => number[], col: (h: string) => string): void {
    for (const d of this.debris) {
      const s = d.s, co = Math.cos(d.r), si = Math.sin(d.r);
      const pts = [[-s, -s * 0.6], [s, -s * 0.8], [s * 0.8, s * 0.6], [-s * 0.7, s * 0.8]].flatMap(([px, py]) => [d.x + px * co - py * si, d.y + px * si + py * co]);
      bevel(ctx, T(pts), col(ST.warm), col('#b89a82'), col('#3a2a24'), INK);
    }
  }
}
