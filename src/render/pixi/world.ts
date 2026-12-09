// Shared building blocks for Pixi scenes: environment composition from EnvScene layers, hero and
// boss actors (Canvas2D rigs uploaded as textures), an FX canvas, camera feel and framing.
import { Container, Sprite } from 'pixi.js';
import type { EnvLayer, EnvScene } from '../env/scene';
import { CHAR_DEPTH } from '../env/scene';
import { HeroRig, BUF_H, BUF_OY, BUF_W, type SpriteSource } from '../rig/HeroRig';
import { AnvilheartRig } from '../boss/anvilheart';
import { Camera } from '../engine/camera';
import { ParticlePool } from '../engine/particles';
import type { HeroLook } from '../../core/types';
import type { SceneContext } from './GameCanvas';
import type { LiveCanvas, TextureOwner } from './textures';
import type { QualityLevel } from './quality';

// ── environment ──────────────────────────────────────────────────────────────────────────────

interface Run { layers: EnvLayer[]; kind: 'static' | 'dynamic'; blend: 'normal' | 'multiply'; depth: number; sprite: Sprite; live: LiveCanvas | null }

/**
 * Composes an EnvScene into a back container (behind characters) and a front container. Adjacent
 * layers of the same kind and blend are merged into one texture, so order is kept and uploads stay
 * few: static runs are baked once, dynamic runs are repainted every frame (or once, in Performance).
 */
export class EnvView {
  readonly back = new Container({ label: 'env-back' });
  readonly front = new Container({ label: 'env-front' });
  private runs: Run[] = [];
  private dynamic = true;
  private painted = false;
  private readonly owner: TextureOwner;

  constructor(ctx: SceneContext, readonly env: EnvScene) {
    this.owner = ctx.textures;
    const groups: Omit<Run, 'sprite' | 'live'>[] = [];
    for (const l of [...env.layers].sort((a, b) => a.depth - b.depth)) {
      const last = groups[groups.length - 1];
      const sameSide = last && (last.depth < CHAR_DEPTH) === (l.depth < CHAR_DEPTH);
      if (last && sameSide && last.kind === l.kind && last.blend === l.blend) last.layers.push(l);
      else groups.push({ layers: [l], kind: l.kind, blend: l.blend, depth: l.depth });
    }
    for (const g of groups) {
      let live: LiveCanvas | null = null;
      let sprite: Sprite;
      if (g.kind === 'static') {
        const tex = ctx.textures.bake(env.w, env.h, (c) => { for (const l of g.layers) l.draw(c, 0); });
        sprite = new Sprite(tex);
      } else {
        live = ctx.textures.live(env.w, env.h);
        sprite = new Sprite(live.texture);
      }
      if (g.blend === 'multiply') sprite.blendMode = 'multiply';
      (g.depth < CHAR_DEPTH ? this.back : this.front).addChild(sprite);
      this.runs.push({ ...g, sprite, live });
    }
    this.setQuality(ctx.quality);
  }

  setQuality(q: QualityLevel): void { this.dynamic = q.dynamicLayers; this.painted = false; }

  update(t: number): void {
    if (!this.dynamic && this.painted) return;
    for (const r of this.runs) {
      if (!r.live) continue;
      r.live.ctx.clearRect(0, 0, this.env.w, this.env.h);
      for (const l of r.layers) l.draw(r.live.ctx, t);
      r.live.refresh();
    }
    this.painted = true;
  }

  /** Remove the sprites and give their textures back (tier, time-of-day or size changes). */
  destroy(): void {
    for (const r of this.runs) this.owner.release(r.sprite.texture);
    this.runs = [];
    this.back.destroy({ children: true });
    this.front.destroy({ children: true });
  }

  /** Small parallax: far layers move less than the camera, near ones more. */
  parallax(camX: number, camY: number): void {
    for (const r of this.runs) {
      const k = 0.6 + (r.depth / CHAR_DEPTH) * 0.4;
      r.sprite.position.set(Math.round(camX * k), Math.round(camY * k));
    }
  }
}

// ── actors ───────────────────────────────────────────────────────────────────────────────────

let gameSprites: SpriteSource | undefined;
/** Artist PNG sprites for every hero drawn by the game (set once the asset registry has loaded). */
export function setGameSprites(s: SpriteSource | undefined): void { gameSprites = s; }

const HERO_PAD_X = 28;
const HERO_PAD_TOP = 14;

/** A HeroRig drawn (shadow, aura, post pass) into its own canvas and shown as one sprite. */
export class HeroActor {
  readonly rig: HeroRig;
  readonly sprite: Sprite;
  private readonly live: LiveCanvas;
  private readonly ox: number;
  private readonly oy: number;
  x = 0;
  y = 0;
  facing: 1 | -1 = 1;
  /** Seconds this actor is held still by local hit-stop. */
  hold = 0;
  /** A 1 px light separation halo (CSS colour), for dark-on-dark moments such as boss fights. */
  halo: string | null = null;
  private haloCanvas: HTMLCanvasElement | null = null;
  /** Tween target for movement (battle); null when idle. */
  private tween: { x0: number; x1: number; t: number; dur: number } | null = null;

  constructor(ctx: SceneContext, look: HeroLook, seed = 1, sprites?: SpriteSource) {
    this.rig = new HeroRig(look, sprites ?? gameSprites, seed);
    this.rig.reducedMotion = ctx.reducedMotion;
    const w = BUF_W + HERO_PAD_X * 2;
    const h = BUF_H + HERO_PAD_TOP + 6;
    this.live = ctx.textures.live(w, h);
    this.ox = Math.round(w / 2);
    this.oy = BUF_OY + HERO_PAD_TOP;
    this.sprite = new Sprite(this.live.texture);
    this.sprite.label = 'hero';
  }

  moveTo(x: number, dur: number): void {
    if (dur <= 0) { this.x = x; this.tween = null; return; }
    this.tween = { x0: this.x, x1: x, t: 0, dur };
  }

  get moving(): boolean { return this.tween !== null; }

  update(dt: number): void {
    if (this.hold > 0) { this.hold = Math.max(0, this.hold - dt); return; }
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      this.x = tw.x0 + (tw.x1 - tw.x0) * k;
      if (k >= 1) this.tween = null;
    }
    this.rig.update(dt);
  }

  render(): void {
    const c = this.live.ctx;
    const { width: w, height: h } = this.live.canvas;
    c.clearRect(0, 0, w, h);
    this.rig.draw(c, this.ox, this.oy, this.facing);
    if (this.halo) this.paintHalo(c, w, h, this.halo);
    this.live.refresh();
    this.sprite.position.set(Math.round(this.x) - this.ox, Math.round(this.y) - this.oy);
  }

  private paintHalo(c: CanvasRenderingContext2D, w: number, h: number, colour: string): void {
    // silhouette of the drawn hero in the halo colour, stamped 1 px around it, behind the hero
    const hc = (this.haloCanvas ??= Object.assign(document.createElement('canvas'), { width: w, height: h }));
    const x = hc.getContext('2d');
    if (!x) return;
    x.globalCompositeOperation = 'copy';
    x.drawImage(this.live.canvas, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = colour;
    x.fillRect(0, 0, w, h);
    c.save();
    c.globalCompositeOperation = 'destination-over';
    c.drawImage(hc, 1, 0); c.drawImage(hc, -1, 0); c.drawImage(hc, 0, 1); c.drawImage(hc, 0, -1);
    c.restore();
  }

  /** Rough hit box in world pixels for taps. */
  contains(px: number, py: number): boolean {
    return Math.abs(px - this.x) <= 16 && py <= this.y + 4 && py >= this.y - 58;
  }
}

const BOSS_W = 200;
const BOSS_H = 150;
const BOSS_OX = 100;
const BOSS_OY = 140;

export class BossActor {
  readonly rig = new AnvilheartRig();
  readonly sprite: Sprite;
  private readonly live: LiveCanvas;
  x = 0;
  y = 0;
  facing: 1 | -1 = -1;
  hold = 0;
  /**
   * The boss's body is drawn this far behind its simulated position, so at melee range the hero
   * stands clear of the torso and only the fists reach across (the hero must never be lost).
   */
  standoff = 18;
  private tween: { x0: number; x1: number; t: number; dur: number } | null = null;

  constructor(ctx: SceneContext) {
    this.live = ctx.textures.live(BOSS_W, BOSS_H);
    this.sprite = new Sprite(this.live.texture);
    this.sprite.label = 'boss';
  }

  moveTo(x: number, dur: number): void {
    if (dur <= 0) { this.x = x; this.tween = null; return; }
    this.tween = { x0: this.x, x1: x, t: 0, dur };
  }

  get moving(): boolean { return this.tween !== null; }

  update(dt: number): void {
    if (this.hold > 0) { this.hold = Math.max(0, this.hold - dt); return; }
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      this.x = tw.x0 + (tw.x1 - tw.x0) * k;
      if (k >= 1) this.tween = null;
    }
    this.rig.update(dt);
  }

  render(): void {
    const c = this.live.ctx;
    c.clearRect(0, 0, BOSS_W, BOSS_H);
    this.rig.draw(c, BOSS_OX, BOSS_OY, this.facing);
    this.live.refresh();
    this.sprite.position.set(Math.round(this.visX) - BOSS_OX, Math.round(this.y) - BOSS_OY);
  }

  /** Where the body is drawn (simulated x pushed back by the standoff). */
  get visX(): number { return this.x - this.facing * this.standoff; }
}

// ── FX canvas: particles, telegraphs, floating words ─────────────────────────────────────────

export interface FloatWord { text: string; x: number; y: number; color: string; life: number; age: number; big: boolean }

export class FxLayer {
  readonly sprite: Sprite;
  readonly particles: ParticlePool;
  readonly words: FloatWord[] = [];
  private readonly live: LiveCanvas;
  private readonly owner: TextureOwner;
  /** Extra drawing before particles (telegraph lanes, rings). Reset every frame by the scene. */
  under: ((c: CanvasRenderingContext2D) => void) | null = null;
  private particleScale = 1;

  constructor(ctx: SceneContext, seed = 7) {
    this.owner = ctx.textures;
    this.live = ctx.textures.live(ctx.width, ctx.height);
    this.sprite = new Sprite(this.live.texture);
    this.sprite.label = 'fx';
    this.particles = new ParticlePool(600, seed);
    this.setQuality(ctx.quality);
  }

  setQuality(q: QualityLevel): void { this.particleScale = q.particleScale; }

  destroy(): void {
    this.owner.release(this.live.texture);
    this.sprite.destroy();
  }

  emit(spec: Parameters<ParticlePool['emit']>[0]): void {
    const count = Math.max(1, Math.round(spec.count * this.particleScale));
    this.particles.emit({ ...spec, count });
  }

  word(text: string, x: number, y: number, color: string, big = false, life = 0.9): void {
    if (this.words.length > 12) this.words.shift();
    this.words.push({ text, x, y, color, life, age: 0, big });
  }

  update(dt: number): void {
    this.particles.update(dt);
    for (let i = this.words.length - 1; i >= 0; i--) {
      const w = this.words[i]!;
      w.age += dt;
      if (w.age >= w.life) this.words.splice(i, 1);
    }
  }

  render(drawWord: (c: CanvasRenderingContext2D, w: FloatWord) => void): void {
    const c = this.live.ctx;
    c.clearRect(0, 0, this.live.canvas.width, this.live.canvas.height);
    this.under?.(c);
    this.particles.draw(c);
    for (const w of this.words) drawWord(c, w);
    this.live.refresh();
  }
}

/** Camera feel shared by scenes (kick spring + trauma shake), reduced-motion aware. */
export function makeCamera(reduced: boolean): Camera {
  const cam = new Camera();
  cam.reduced = reduced;
  return cam;
}

/**
 * Where the world sits vertically. 'full': as painted. 'docked': the floor line is raised to sit
 * just above the UI dock that covers the lower ~46% of the screen (Train, Arena, Friends tabs).
 */
export function frameOffset(mode: 'full' | 'docked', floorY: number, height: number): number {
  if (mode === 'full') return 0;
  return Math.round(Math.min(0, height * 0.47 - floorY));
}
