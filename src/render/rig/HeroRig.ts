import type { BoneId, HeroLook, PartLayer } from '../../core/types';
import { appearanceOf } from '../../core/character/appearance';
import { muscleMorphOf } from '../../core/character/physique';
import { PostBuffer, type PostOptions } from '../engine/post';
import { clamp, damp, makeRng } from '../engine/math';
import { Flash } from '../engine/feel';
import { CLIPS, eventsBetween, sampleClip, type Clip, type ClipEventName, type ClipId } from './clips';
import { INK_RGB, eyeFor, hairFor, resolvePalette, skinFor, type Pal } from './palettes';
import { blendPose, newPose } from './pose';
import { CH } from './pose';
import { applyStyle, flourishSpin, moveStyleFor, type MoveStyle } from './style';
import { apply, BONE_IDS, dimsFor, newBones, solve, type Bones, type Dims } from './skeleton';
import { paintAura } from './painters/aura';
import { paintTorsoSkin, paintPelvis, paintArmSkin, paintHandSkin, paintLegSkin, paintFootSkin } from './painters/body';
import { flutter } from './painters/util';
import { headGearOf, paintHead, paintScarfTail, paintScarfWrap } from './painters/head';
import { garbFor, wearKit, type Garb, paintBack, paintFootOutfit, paintForearmOutfit, paintHandOutfit, paintShinOutfit, paintSkirt, paintThighOutfit, paintShoulder, paintTorsoOutfit, paintUpperArmOutfit } from './painters/outfit';
import { paintProc } from './painters/index';
import type { Expression, PaintEnv } from './painters/env';

/** Where PNG sprites (`png:<path>`) come from. The Artist Studio and the asset loader implement this. */
export interface SpriteSource {
  get(spriteId: string): { img: CanvasImageSource; pivot: [number, number]; size: [number, number] } | null;
}

export interface PlayOptions {
  loop?: boolean;
  speed?: number;
  /** Start this many seconds into the clip (previews, tests). */
  startAt?: number;
  onEvent?: (name: ClipEventName, clip: ClipId) => void;
}

export interface Anchors {
  head: { x: number; y: number };
  aboveHead: { x: number; y: number };
  chest: { x: number; y: number };
  hand: { x: number; y: number };
  weaponTip: { x: number; y: number };
  feet: { x: number; y: number };
}

/** Offscreen canvas: wide enough for a lunge and a long weapon, tall enough for a jump. */
export const BUF_W = 128;
export const BUF_H = 112;
export const BUF_OX = 64;
export const BUF_OY = 96;

const WEAPON_LEN: Record<string, number> = { sword: 22, hammer: 22, axe: 20, twinblades: 15, staff: 28, fists: 3 };
function autoExpression(c: ClipId): Expression {
  switch (c) {
    case 'strikeHeavy': case 'transform': case 'stretch': return 'strain';
    case 'windupHeavy': case 'windupLight': case 'strikeLight': case 'cast': case 'practise': case 'block': case 'dodge': case 'run': case 'sharpen': return 'determined';
    case 'hit': case 'stagger': case 'defeat': return 'hurt';
    case 'victory': case 'cheer': return 'happy';
    case 'sleep': return 'sleep';
    default: return 'neutral';
  }
}


/** Sprite ids of a body-part override: `body:<bone>@<frame>` (that frame only) is tried before `body:<bone>` (both frames). */
const ART_ID = {} as Record<BoneId, string>;
const ART_ID_FRAME = { male: {} as Record<BoneId, string>, female: {} as Record<BoneId, string> };
for (const b of BONE_IDS) { ART_ID[b] = `body:${b}`; ART_ID_FRAME.male[b] = `body:${b}@male`; ART_ID_FRAME.female[b] = `body:${b}@female`; }

interface Layers {
  behind: PartLayer[];
  front: PartLayer[];
}

/**
 * A drawable hero. Parts are painted into a per-character offscreen buffer (bone space, antialiased), then
 * alpha-thresholded with a 1 px ink outline so rotated limbs stay crisp pixel art, then blitted to the target.
 * Faces right; facing -1 mirrors.
 */
export class HeroRig {
  look!: HeroLook;
  /** Draw a soft ground shadow under the hero. */
  shadow = true;
  /** Rim light on one side of the silhouette (1 right, -1 left, 0 off). */
  rim: -1 | 0 | 1 = 1;
  reducedMotion = false;

  private pal!: Pal;
  private style!: MoveStyle;
  private expressionOverride: Expression | null = null;
  private dims!: Dims;
  private bones: Bones = newBones();
  private readonly pose = newPose();
  private readonly target = newPose();
  private readonly inspectionPose = newPose();
  private runnerStance = 0;
  private readonly prevRoot = { x: 0 };
  private clip: Clip = CLIPS.idle;
  private clipT = 0;
  private speed = 1;
  private loopOverride: boolean | undefined;
  private onEvent?: PlayOptions['onEvent'];
  private ended = false;
  private time = 0;
  private gust = 0;
  private blinkT = 0;
  private nextBlink = 2;
  private readonly flashFx = new Flash();
  private readonly rng: () => number;
  private buf: PostBuffer | null = null;
  private bufHi: PostBuffer | null = null;
  /** density of the render in progress (1 or 2); painters see it as env.detail */
  private detail = 1;
  /** follow-through springs (hair, scarf, cape): position and velocity, lagging the body's motion */
  private fx = 0;
  private fxv = 0;
  private fy = 0;
  private fyv = 0;
  private prevRootY = 0;
  private layers = new Map<BoneId, Layers>();
  /** the stage outfit, built once per look (gear dress) */
  private garb: Garb | null = null;
  private covers = { torso: false, legs: false, boots: false, arms: false, back: false };
  private lastX = 0;
  private lastY = 0;
  private lastFacing: 1 | -1 = 1;
  private env: PaintEnv | null = null;
  readonly phase: number;

  constructor(look: HeroLook, private sprites?: SpriteSource, seed = 1) {
    this.rng = makeRng(seed * 977 + 13);
    this.phase = this.rng() * 6.283;
    this.nextBlink = 1 + this.rng() * 3;
    this.setLook(look);
    this.snapToClip();
  }

  setLook(look: HeroLook): void {
    this.look = look;
    this.pal = resolvePalette(look.palette, look.primaryFamily);
    const app = appearanceOf(look.appearance);
    this.dims = dimsFor(look.morphology, look.stage, app.frame, app.height);
    this.garb = null;
    this.style = moveStyleFor(look);
    const { size, definition } = muscleMorphOf(look.morphology);
    this.runnerStance = clamp((definition.calves - size.calves) * 2, 0, 1);
    this.layers.clear();
    this.covers = { torso: false, legs: false, boots: false, arms: false, back: false };
    // item layers belong to the gear dress; 'training' and 'minimal' paint the body alone
    const sorted = (look.dress ?? 'gear') === 'gear' ? [...look.layers].sort((a, b) => a.z - b.z) : [];
    for (const l of sorted) {
      let e = this.layers.get(l.bone);
      if (!e) this.layers.set(l.bone, (e = { behind: [], front: [] }));
      (l.z < 0 ? e.behind : e.front).push(l);
      if (l.bone === 'chest') this.covers.torso = true;
      if (l.bone === 'pelvis' || l.bone.startsWith('thigh')) this.covers.legs = true;
      if (l.bone.startsWith('shin') || l.bone.startsWith('foot')) this.covers.boots = true;
      if (l.bone.startsWith('forearm') || l.bone.startsWith('hand')) this.covers.arms = true;
      if (l.bone === 'cape') this.covers.back = true;
    }
    this.env = null;
    this.solveNow();
  }

  /** Start a clip. Non-looping clips return to idle at the end unless they hold their last pose. */
  play(id: ClipId, opts: PlayOptions = {}): void {
    if (id === 'blink') {
      this.blinkT = 0.15;
      return;
    }
    const clip = CLIPS[id];
    this.clip = clip;
    this.clipT = opts.startAt ?? 0;
    this.speed = opts.speed ?? 1;
    this.loopOverride = opts.loop;
    this.onEvent = opts.onEvent;
    this.ended = false;
    if (clip.snap) this.snapToClip();
  }

  get currentClip(): ClipId {
    return this.clip.id;
  }

  /** Force an expression, or null to follow the current clip. */
  setExpression(e: Expression | null): void {
    this.expressionOverride = e;
  }

  get expression(): Expression {
    return this.expressionOverride ?? autoExpression(this.clip.id);
  }

  get moveStyle(): MoveStyle {
    return this.style;
  }

  /** Remaining flash time in seconds (for tests and scenes). */
  flash(ms: number): void {
    this.flashFx.trigger(ms / 1000);
  }

  private snapToClip(): void {
    sampleClip(this.clip, this.clipT, this.target);
    this.pose.set(this.target);
    this.solveNow();
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.time += dt;
    const clip = this.clip;
    const loops = this.loopOverride ?? clip.loop;
    const t0 = this.clipT;
    this.clipT += dt * this.speed * (clip.id === 'idle' ? this.style.tempo : clip.id === 'walk' || clip.id === 'run' ? this.style.gait : 1);
    const evClip = loops ? clip : { ...clip, loop: false };
    const dur = clip.duration;
    if (loops) {
      eventsBetween({ ...clip, loop: true }, t0, this.clipT, (ev) => this.onEvent?.(ev.name, clip.id));
    } else {
      eventsBetween(evClip, t0, Math.min(this.clipT, dur), (ev) => this.onEvent?.(ev.name, clip.id));
      if (this.clipT >= dur && !this.ended) {
        this.ended = true;
        this.onEvent?.('end', clip.id);
        if (!clip.holds && this.clip === clip) {
          // hand back to idle (blend, never snap)
          this.clip = CLIPS.idle;
          this.clipT = 0;
          this.loopOverride = undefined;
          this.onEvent = undefined;
          this.speed = 1;
        }
      }
    }
    const cur = this.clip;
    sampleClip(cur, cur === clip && loops === (this.loopOverride ?? cur.loop) ? this.clipT : this.clipT, this.target);
    if (cur.loop || this.loopOverride) sampleClip({ ...cur, loop: true }, this.clipT, this.target);
    applyStyle(this.target, cur.id, this.style, this.time, this.phase, cur.duration > 0 ? (((this.clipT / cur.duration) % 1) + 1) % 1 : 0);
    // procedural breathing and a faint idle sway ride on top of any clip
    const breath = cur.breath * this.style.breath * (this.reducedMotion ? 0.5 : 1);
    this.target[CH.squash] += Math.sin(this.time * 2.3 + this.phase) * 0.35 * breath;
    blendPose(this.pose, this.target, cur.lambda, dt);
    // wind from motion: |rootX velocity| plus running
    const vx = Math.abs(this.pose[CH.rootX] - this.prevRoot.x) / dt;
    const wantGust = clamp(vx / 90, 0, 1) * 0.8 + (cur.id === 'run' ? 0.7 : cur.id === 'walk' ? 0.25 : 0);
    this.gust = damp(this.gust, clamp(wantGust, 0, 1), 8, dt);
    this.stepSprings(dt, cur.id, this.pose[CH.rootX], this.pose[CH.rootY]);
    this.prevRoot.x = this.pose[CH.rootX];
    // blink
    if (this.blinkT > 0) this.blinkT = Math.max(0, this.blinkT - dt);
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkT = 0.14;
      this.nextBlink = 2.2 + this.rng() * 2.8;
    }
    this.flashFx.update(dt);
    this.solveNow();
  }

  /**
   * Second-order springs driven by the body's velocity: hair, scarf and cape trail behind a lunge or a run, then
   * overshoot and settle (follow-through). Two floats of state, no allocation.
   */
  private stepSprings(dt: number, clip: ClipId, rootX: number, rootY: number): void {
    const vx = (rootX - this.prevRoot.x) / dt; // prevRoot.x is updated by the caller after this read
    const vy = (rootY - this.prevRootY) / dt;
    this.prevRootY = rootY;
    const move = clip === 'run' ? 0.9 : clip === 'walk' ? 0.3 : 0;
    const tx = clamp(vx / 70, -1.2, 1.6) + move;
    const ty = clamp(-vy / 55, -1.2, 1.2);
    const h = Math.min(dt, 1 / 30);
    const k = 110, c = 7;
    this.fxv += (k * (tx - this.fx) - c * this.fxv) * h;
    this.fx += this.fxv * h;
    this.fyv += (k * (ty - this.fy) - c * this.fyv) * h;
    this.fy += this.fyv * h;
    if (this.reducedMotion) { this.fx *= 0.5; this.fy *= 0.5; }
  }

  private solveNow(): void {
    const spin = this.reducedMotion ? 0 : flourishSpin(this.clip.id, this.style, this.time, this.phase, this.look.weaponKind);
    let pose = this.pose;
    if (this.clip.id === 'idle' && (this.look.dress === 'minimal' || this.look.dress === 'training')) {
      pose = this.inspectionPose;
      pose.set(this.pose);
      // Open the guard so both the chest and the arms can be inspected, even on a paused frame.
      const armLead = Math.max(0, this.dims.s.arms - this.dims.s.chest);
      pose[CH.armF0] += 0.25 + armLead * 0.26;
      pose[CH.armF1] = pose[CH.armF1] * 0.15 + this.runnerStance * 0.62 + armLead * 0.65;
      pose[CH.armB0] -= 0.85;
      pose[CH.armB1] *= 0.15;
      // Give thicker thighs room between the knees in the inspection stance.
      const legSpread = Math.min(0.27, this.dims.s.thighs * 0.46);
      // Lean, defined calves give a runner a staggered stance at rest.
      pose[CH.chest] += this.runnerStance * 0.16;
      pose[CH.legF0] += legSpread + this.runnerStance * 0.21;
      pose[CH.legB0] -= legSpread + this.runnerStance * 0.23;
      pose[CH.legB1] -= this.runnerStance * 0.12;
    }
    pose[CH.weapon] += spin;
    solve(this.bones, pose, this.dims, 0, 0);
    pose[CH.weapon] -= spin;
  }

  /** Joint positions relative to the feet point (x, y) of the last draw call (or 0,0), facing applied. */
  anchors(x = this.lastX, y = this.lastY, facing: 1 | -1 = this.lastFacing): Anchors {
    const b = this.bones;
    const d = this.dims;
    const P = (m: (typeof b)['root'], px: number, py: number): { x: number; y: number } => {
      const [wx, wy] = apply(m, px, py);
      return { x: x + wx * facing, y: y + wy };
    };
    const len = WEAPON_LEN[this.look.weaponKind] ?? 20;
    return {
      head: P(b.head, 0.5, -d.R - 1),
      aboveHead: P(b.head, 0.5, -d.R * 2.8),
      chest: P(b.chest, 0, d.torso * 0.45),
      hand: P(b.handF, 0, 0),
      weaponTip: P(b.weapon, 0, len),
      feet: { x, y },
    };
  }

  private makeEnv(ctx: CanvasRenderingContext2D): PaintEnv {
    return {
      ctx, t: this.time, gust: this.gust, stage: this.look.stage, appearance: this.look.appearance, morph: this.look.morphology,
      app: appearanceOf(this.look.appearance), phys: muscleMorphOf(this.look.morphology), dress: this.look.dress ?? 'gear',
      dims: this.dims, pal: this.pal, skin: skinFor(this.look.appearance), hair: hairFor(this.look.appearance), eye: eyeFor(this.look.appearance),
      weaponKind: this.look.weaponKind, headGear: headGearOf(this.look.layers, this.pal), blink: false, expr: 'determined', phase: this.phase, detail: 1, fx: 0, fy: 0,
    };
  }

  private layersAt(env: PaintEnv, bone: BoneId, z: 'behind' | 'front'): void {
    const l = this.layers.get(bone);
    if (!l) return;
    for (const layer of l[z]) this.drawLayer(env, bone, layer);
  }

  private drawLayer(env: PaintEnv, bone: BoneId, layer: PartLayer): void {
    const { ctx } = env;
    ctx.save();
    this.setBone(ctx, bone);
    if (layer.sprite.startsWith('png:')) {
      const s = this.sprites?.get(layer.sprite);
      if (s) {
        ctx.scale(layer.morph ? this.morphScale(bone) : 1, 1);
        ctx.drawImage(s.img, -s.pivot[0], -s.pivot[1], s.size[0], s.size[1]);
      }
    } else {
      paintProc(layer.sprite, env, { bone, tint: layer.tint });
    }
    ctx.restore();
  }

  private setBone(ctx: CanvasRenderingContext2D, bone: BoneId): void {
    const m = this.bones[bone];
    const D = this.detail;
    ctx.setTransform(m[0] * D, m[1] * D, m[2] * D, m[3] * D, (m[4] + BUF_OX) * D, (m[5] + BUF_OY) * D);
  }

  /** Thickness scale morphology applies to a bone (PNG layers with `morph`, and body-part overrides). */
  private morphScale(bone: BoneId): number {
    const d = this.dims;
    return bone.startsWith('upperArm') || bone.startsWith('hand') ? d.fArm
      : bone.startsWith('forearm') ? d.fFore
      : bone === 'chest' ? d.fChest
      : bone.startsWith('thigh') || bone.startsWith('foot') ? d.fLeg
      : bone.startsWith('shin') ? d.fCalf : 1;
  }

  /**
   * Paint one body part: item layers behind, the part, item layers in front. An artist's PNG from
   * characters/hero/parts.json (sprite id `body:<bone>`) replaces the painted part, scaled by morphology.
   */
  private part(env: PaintEnv, bone: BoneId, fn: () => void): void {
    this.layersAt(env, bone, 'behind');
    env.ctx.save();
    this.setBone(env.ctx, bone);
    const art = this.sprites?.get(ART_ID_FRAME[this.dims.frame][bone]) ?? this.sprites?.get(ART_ID[bone]);
    if (art) {
      env.ctx.scale(this.morphScale(bone), 1);
      env.ctx.drawImage(art.img, -art.pivot[0], -art.pivot[1], art.size[0], art.size[1]);
    } else fn();
    env.ctx.restore();
    this.layersAt(env, bone, 'front');
  }

  private paintAll(env: PaintEnv): void {
    // 'gear': the stage outfit and item layers over the body. 'training' / 'minimal': the base outfit (wear kit), no stage garb.
    const g = env.dress === 'gear' ? (this.garb ??= garbFor(env)) : null;
    const kit = g ? null : wearKit(env);
    const c = this.covers;
    env.expr = this.expression;
    env.blink = this.blinkT > 0;
    const arm = (side: 'F' | 'B'): void => {
      const f = side === 'F';
      this.part(env, `upperArm${side}` as BoneId, () => {
        paintArmSkin(env, 'upper', f);
        if (g) paintUpperArmOutfit(env, g, f);
      });
      this.part(env, `forearm${side}` as BoneId, () => {
        paintArmSkin(env, 'fore', f);
        if (g && !c.arms) paintForearmOutfit(env, g, f);
      });
      this.part(env, `hand${side}` as BoneId, () => {
        paintHandSkin(env, f);
        if (g && !c.arms) paintHandOutfit(env, g, f);
      });
    };
    const leg = (side: 'F' | 'B'): void => {
      const f = side === 'F';
      this.part(env, `thigh${side}` as BoneId, () => {
        if (!g || c.legs) paintLegSkin(env, 'thigh', f, null, null);
        else paintThighOutfit(env, g, f);
        if (kit) kit.bottom.thigh(env, f);
      });
      this.part(env, `shin${side}` as BoneId, () => {
        paintLegSkin(env, 'shin', f, null, null);
        if (g && (!c.legs || !c.boots)) paintShinOutfit(env, g, f);
        if (kit) kit.bottom.shin(env, f);
      });
      this.part(env, `foot${side}` as BoneId, () => {
        paintFootSkin(env, f);
        if (g && !c.boots) paintFootOutfit(env, g, f);
        if (kit) kit.foot(env, f);
      });
    };
    // cape layer (scarf tail, capes, tails, ribbons): stage garb only
    this.part(env, 'cape', () => {
      if (!g) return;
      paintScarfTail(env);
      if (!c.back) paintBack(env, g);
    });
    arm('B');
    leg('B');
    this.part(env, 'pelvis', () => {
      if (g) paintPelvis(env, c.legs ? env.pal.cloth : g.pants, c.legs ? env.pal.clothShade : g.pantsS);
      else kit!.bottom.pelvis(env);
    });
    this.part(env, 'chest', () => {
      paintTorsoSkin(env, !g);
      if (g) {
        if (!c.torso) paintTorsoOutfit(env, g);
        paintScarfWrap(env);
        if (!c.torso) paintShoulder(env, g, false);
      } else kit!.top.paint(env);
    });
    leg('F');
    if (g && !c.torso) {
      env.ctx.save();
      this.setBone(env.ctx, 'pelvis');
      paintSkirt(env, g);
      env.ctx.restore();
    }
    this.part(env, 'head', () => {
      paintHead(env);
    });
    if (g?.halo) this.drawHalo(env);
    arm('F');
    if (g && !c.torso) {
      env.ctx.save();
      this.setBone(env.ctx, 'chest');
      paintShoulder(env, g, true);
      env.ctx.restore();
    }
    this.layersAt(env, 'weapon', 'behind');
    this.layersAt(env, 'weapon', 'front');
  }

  private drawHalo(env: PaintEnv): void {
    const { ctx } = env;
    ctx.save();
    this.setBone(ctx, 'head');
    ctx.globalCompositeOperation = 'destination-over';
    ctx.translate(0.5 - 1.5, -2 - this.dims.R + 1);
    ctx.strokeStyle = this.pal.s;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -2, this.dims.R * 1.45, this.dims.R * 1.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = this.pal.a;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -2, this.dims.R * 1.45 - 2, this.dims.R * 1.45 - 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Renders the whole character (parts, threshold, ink outline, rim, flash) into its own offscreen canvas and
   * returns it with the feet/root point inside that canvas. Facing right; mirror when blitting. The canvas is
   * reused every call (one per HeroRig per density), so upload it to a texture each frame.
   *
   * `detail: 2` paints the same painters at 2x source density (inspection / character sheet): the canvas is twice
   * the size, originX/originY are in its pixels, and `scale` is 0.5 so a caller can draw it at source size. The
   * threshold + ink pass still runs, at the finer grid, so the outline is half a source pixel there.
   */
  renderToCanvas(opts: { detail?: 1 | 2 } = {}): { canvas: HTMLCanvasElement | OffscreenCanvas; originX: number; originY: number; scale: number } {
    const D = opts.detail === 2 ? 2 : 1;
    this.detail = D;
    const buf = D === 2 ? (this.bufHi ??= new PostBuffer(BUF_W * 2, BUF_H * 2)) : (this.buf ??= new PostBuffer(BUF_W, BUF_H));
    buf.clear();
    const env = (this.env ??= this.makeEnv(buf.ctx));
    env.ctx = buf.ctx;
    env.t = this.time;
    env.gust = clamp(this.gust + 0.35 * Math.max(0, this.fx), 0, 1.2);
    env.fx = this.fx;
    env.fy = this.fy;
    env.detail = D;
    env.stage = this.look.stage;
    flutter.lift = clamp(this.fy, -1.2, 1.2) * 1.6;
    this.paintAll(env);
    flutter.lift = 0;
    buf.ctx.setTransform(1, 0, 0, 1, 0, 0);
    const opt: PostOptions = { threshold: 128, ink: INK_RGB };
    if (this.rim !== 0) opt.rim = { color: [255, 240, 210], side: this.rim, strength: 0.28 };
    buf.process(opt);
    if (this.flashFx.active) {
      buf.ctx.globalCompositeOperation = 'source-atop';
      buf.ctx.fillStyle = '#ffffff';
      buf.ctx.fillRect(0, 0, buf.width, buf.height);
      buf.ctx.globalCompositeOperation = 'source-over';
    }
    this.detail = 1;
    return { canvas: buf.canvas, originX: BUF_OX * D, originY: BUF_OY * D, scale: 1 / D };
  }

  /** The inspection / character-sheet render: renderToCanvas at 2x density. Draw the result with `scale`. */
  renderPortrait(): { canvas: HTMLCanvasElement | OffscreenCanvas; originX: number; originY: number; scale: number } {
    return this.renderToCanvas({ detail: 2 });
  }

  /** Draw with the feet at (x, y) in the target context's pixels. Mirrors for facing -1. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, facing: 1 | -1 = 1): void {
    x = Math.round(x);
    y = Math.round(y);
    this.lastX = x;
    this.lastY = y;
    this.lastFacing = facing;
    const strength = (this.look.dress ?? 'gear') === 'gear' ? this.look.aura * (this.reducedMotion ? 0.4 : 1) : 0;
    if (this.shadow) {
      const lift = clamp(-this.bones.root[5] * 0, 0, 1);
      void lift;
      ctx.save();
      ctx.fillStyle = 'rgba(20,12,30,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 2 * facing, y + 1, 12 + this.dims.bulk, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    paintAura(ctx, this.pal, strength, this.time, x, y, false, Math.round(this.phase * 10));
    const buf2 = this.renderToCanvas();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf2.canvas as CanvasImageSource, -buf2.originX, -buf2.originY);
    ctx.restore();
    paintAura(ctx, this.pal, strength, this.time, x, y, true, Math.round(this.phase * 10));
  }
}
