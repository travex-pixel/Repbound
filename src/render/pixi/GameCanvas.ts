// The one persistent Pixi application (directive 2 §11): a single WebGL context for the whole game,
// a scene manager with fades, pause when hidden, context-loss recovery, quality adaptation, texture
// ownership per scene and a deterministic frame-step mode for tests. Framework-agnostic; the React
// side is GameCanvasProvider.tsx.
import { Application, Container, Graphics, TextureStyle } from 'pixi.js';
import { AdaptiveQuality, internalSize, type QualityLevel, type QualityPreset } from './quality';
import { TextureOwner, liveTextureCount } from './textures';

export interface SceneContext {
  readonly app: Application;
  /** The scene's own container; destroyed with the scene. Coordinates are internal pixels. */
  readonly root: Container;
  readonly width: number;
  readonly height: number;
  /** CSS pixels per internal pixel. */
  readonly scale: number;
  readonly quality: QualityLevel;
  readonly reducedMotion: boolean;
  readonly textures: TextureOwner;
}

export interface PixiScene {
  readonly id: string;
  mount(ctx: SceneContext): void;
  /** dt in seconds (clamped, 0 while frozen); t is the scene's own clock. */
  update(dt: number, t: number): void;
  resize?(w: number, h: number): void;
  setQuality?(q: QualityLevel): void;
  setReducedMotion?(on: boolean): void;
  /** Pointer down in internal pixels. */
  tap?(x: number, y: number): void;
  /** The GPU context came back; Pixi re-uploads sources, re-bake anything not backed by a source. */
  contextRestored?(): void;
  destroy(): void;
}

export type SceneFactory = () => PixiScene;

export interface CanvasStats {
  scene: string | null;
  frames: number;
  fps: number;
  p50: number;
  p95: number;
  quality: QualityLevel['id'];
  preset: QualityPreset;
  width: number;
  height: number;
  scale: number;
  textures: number;
  sceneObjects: number;
  contextLost: boolean;
  contextLosses: number;
  paused: boolean;
  frozen: boolean;
}

const DT_MAX = 0.1;
const FADE_S = 0.22;
const RING = 120;

interface Active { scene: PixiScene; root: Container; textures: TextureOwner; t: number }

export class GameCanvas {
  readonly app = new Application();
  private host: HTMLElement | null = null;
  private ro: ResizeObserver | null = null;
  private active: Active | null = null;
  private leaving: Active | null = null;
  private fade: Graphics | null = null;
  private fadeT = 0;
  private pendingFactory: SceneFactory | null = null;
  private quality: AdaptiveQuality = new AdaptiveQuality('auto');
  private reduced = false;
  private size = { w: 1, h: 1, s: 2 as number };
  private frozen = false;
  private hidden = false;
  private lost = false;
  private losses = 0;
  private frames = 0;
  private readonly ring = new Float32Array(RING);
  private ringLen = 0;
  private ringHead = 0;
  private destroyed = false;
  /** Pixi's app.canvas / renderer / ticker getters throw until init() resolves. */
  private inited = false;
  private ready: Promise<void>;

  constructor() {
    this.ready = this.init();
  }

  private async init(): Promise<void> {
    TextureStyle.defaultOptions.scaleMode = 'nearest';
    await this.app.init({
      width: 1, height: 1, resolution: 1, autoDensity: false, antialias: false,
      backgroundColor: 0x16110e, preference: 'webgl', powerPreference: 'low-power',
      autoStart: false, sharedTicker: false, preserveDrawingBuffer: false,
    });
    this.inited = true;
    if (this.destroyed) return;
    const c = this.app.canvas;
    c.className = 'pixel';
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'manipulation' });
    c.addEventListener('webglcontextlost', this.onLost, false);
    c.addEventListener('webglcontextrestored', this.onRestored, false);
    c.addEventListener('pointerdown', this.onPointer);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.app.ticker.add(this.tick);
    this.applyFpsCap();
    this.hidden = document.visibilityState === 'hidden';
    if (!this.hidden) this.app.ticker.start();
  }

  whenReady(): Promise<void> { return this.ready; }

  /** Put the canvas inside a host element (absolute, fills it). Re-attaching moves it; nothing is recreated. */
  attach(host: HTMLElement): void {
    if (this.destroyed) return;
    if (this.host === host) return;
    this.detach();
    this.host = host;
    void this.ready.then(() => {
      if (this.host !== host || this.destroyed) return;
      host.appendChild(this.app.canvas);
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
      this.resize();
    });
  }

  detach(): void {
    this.ro?.disconnect();
    this.ro = null;
    if (this.inited && this.host && this.app.canvas.parentElement === this.host) this.host.removeChild(this.app.canvas);
    this.host = null;
  }

  /** Swap scenes with a short fade (a cut when reduced motion is on). The old scene and its textures are destroyed. */
  show(factory: SceneFactory): void {
    if (this.destroyed) return;
    void this.ready.then(() => {
      if (this.destroyed) return;
      if (!this.active || this.reduced || this.frozen) { this.replace(factory); return; }
      this.pendingFactory = factory;
      if (!this.fade) this.fadeT = 0;
    });
  }

  currentScene(): PixiScene | null { return this.active?.scene ?? null; }

  setQualityPreset(preset: QualityPreset): void {
    this.quality = new AdaptiveQuality(preset);
    this.applyFpsCap();
    this.active?.scene.setQuality?.(this.quality.current);
  }

  setReducedMotion(on: boolean): void {
    this.reduced = on;
    this.active?.scene.setReducedMotion?.(on);
  }

  /** Test hook: stop the clock (dt = 0) so screenshots are stable. */
  setFrozen(on: boolean): void {
    this.frozen = on;
    if (!this.inited) return;
    if (on) this.app.ticker.stop();
    else if (!this.hidden && !this.lost) this.app.ticker.start();
  }

  /** Test hook: advance exactly `frames` frames of `dt` seconds and render. Works while frozen. */
  step(frames = 1, dt = 1 / 60): void {
    if (this.destroyed || this.lost || !this.inited) return;
    for (let i = 0; i < frames; i++) this.advance(dt);
    this.app.render();
  }

  /** Internal-pixel coordinates for a client point. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    if (!this.inited) return { x: 0, y: 0 };
    const r = this.app.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / Math.max(1, r.width)) * this.size.w, y: ((clientY - r.top) / Math.max(1, r.height)) * this.size.h };
  }

  stats(): CanvasStats {
    const vals = Array.from(this.ring.subarray(0, this.ringLen)).sort((a, b) => a - b);
    const pct = (p: number) => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))]! : 0);
    let objects = 0;
    const count = (c: Container) => { objects++; for (const ch of c.children) count(ch); };
    if (this.active) count(this.active.root);
    return {
      scene: this.active?.scene.id ?? null, frames: this.frames, fps: this.inited ? this.app.ticker.FPS : 0,
      p50: pct(0.5), p95: pct(0.95), quality: this.quality.current.id, preset: this.quality.preset,
      width: this.size.w, height: this.size.h, scale: this.size.s, textures: liveTextureCount(), sceneObjects: objects,
      contextLost: this.lost, contextLosses: this.losses, paused: this.hidden || this.lost, frozen: this.frozen,
    };
  }

  /** Test hook: lose and restore the WebGL context through the real browser extension. */
  simulateContextLoss(restoreAfterMs = 200): boolean {
    if (!this.inited) return false;
    const gl = (this.app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
    const ext = gl?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), restoreAfterMs);
    return true;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    void this.ready.then(() => {
      document.removeEventListener('visibilitychange', this.onVisibility);
      const c = this.app.canvas;
      c?.removeEventListener('webglcontextlost', this.onLost);
      c?.removeEventListener('webglcontextrestored', this.onRestored);
      c?.removeEventListener('pointerdown', this.onPointer);
      this.detach();
      this.teardown(this.leaving);
      this.teardown(this.active);
      this.leaving = this.active = null;
      this.app.ticker?.remove(this.tick);
      this.app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
    }).catch(() => { /* init failed: nothing to release */ });
  }

  // ── internals ──────────────────────────────────────────────────────────────────────────────

  private tick = (): void => {
    const t0 = performance.now();
    const dt = this.frozen ? 0 : Math.min(DT_MAX, this.app.ticker.deltaMS / 1000);
    this.advance(dt);
    const ms = performance.now() - t0;
    this.ring[this.ringHead] = ms;
    this.ringHead = (this.ringHead + 1) % RING;
    if (this.ringLen < RING) this.ringLen++;
    const changed = this.quality.sample(this.app.ticker.deltaMS);
    if (changed) { this.applyFpsCap(); this.active?.scene.setQuality?.(changed); }
  };

  private advance(dt: number): void {
    this.frames++;
    if (this.pendingFactory || this.fade) this.advanceFade(dt);
    const a = this.active;
    if (a) { a.t += dt; a.scene.update(dt, a.t); }
  }

  private advanceFade(dt: number): void {
    if (!this.fade) {
      this.fade = new Graphics().rect(0, 0, 1, 1).fill(0x16110e);
      this.fade.alpha = 0;
      this.app.stage.addChild(this.fade);
    }
    this.fade.scale.set(this.size.w, this.size.h);
    this.fade.position.set(0, 0);
    this.app.stage.setChildIndex(this.fade, this.app.stage.children.length - 1);
    this.fadeT += dt;
    if (this.pendingFactory) {
      this.fade.alpha = Math.min(1, this.fadeT / FADE_S);
      if (this.fadeT >= FADE_S) {
        const f = this.pendingFactory;
        this.pendingFactory = null;
        this.replace(f);
        this.fadeT = 0;
      }
    } else {
      this.fade.alpha = Math.max(0, 1 - this.fadeT / FADE_S);
      if (this.fade.alpha <= 0) { this.fade.destroy(); this.fade = null; }
    }
  }

  private replace(factory: SceneFactory): void {
    const old = this.active;
    this.active = null;
    this.teardown(old);
    const root = new Container({ label: 'scene' });
    const textures = new TextureOwner();
    const scene = factory();
    this.app.stage.addChildAt(root, 0);
    const active: Active = { scene, root, textures, t: 0 };
    this.active = active;
    try {
      scene.mount(this.context(active));
    } catch (e) {
      console.error(`[GameCanvas] scene "${scene.id}" failed to mount`, e);
    }
    if (this.fade) this.app.stage.setChildIndex(this.fade, this.app.stage.children.length - 1);
  }

  private teardown(a: Active | null): void {
    if (!a) return;
    try { a.scene.destroy(); } catch (e) { console.error('[GameCanvas] scene destroy failed', e); }
    a.root.destroy({ children: true });
    a.textures.destroyAll();
  }

  private context(a: Active): SceneContext {
    const read = { size: () => this.size, quality: () => this.quality.current, reduced: () => this.reduced };
    return {
      app: this.app, root: a.root, textures: a.textures,
      get width() { return read.size().w; },
      get height() { return read.size().h; },
      get scale() { return read.size().s; },
      get quality() { return read.quality(); },
      get reducedMotion() { return read.reduced(); },
    };
  }

  private resize(): void {
    if (!this.host || this.destroyed) return;
    const r = this.host.getBoundingClientRect();
    const next = internalSize(Math.max(1, r.width), Math.max(1, r.height));
    if (next.w === this.size.w && next.h === this.size.h && next.s === this.size.s) return;
    this.size = next;
    this.app.renderer.resize(next.w, next.h);
    this.active?.scene.resize?.(next.w, next.h);
    if (this.frozen) this.app.render();
  }

  private applyFpsCap(): void {
    if (!this.inited) return;
    this.app.ticker.maxFPS = this.quality.current.maxFps === 30 ? 30 : 0;
  }

  private onVisibility = (): void => {
    this.hidden = document.visibilityState === 'hidden';
    if (this.hidden) this.app.ticker.stop();
    else if (!this.frozen && !this.lost) this.app.ticker.start();
  };

  private onLost = (e: Event): void => {
    e.preventDefault(); // tells the browser we intend to restore
    this.lost = true;
    this.losses++;
    this.app.ticker.stop();
  };

  private onRestored = (): void => {
    this.lost = false;
    try { this.active?.scene.contextRestored?.(); } catch (err) { console.error('[GameCanvas] contextRestored failed', err); }
    if (!this.frozen && !this.hidden) this.app.ticker.start();
    else this.app.render();
  };

  private onPointer = (e: PointerEvent): void => {
    const p = this.toInternal(e.clientX, e.clientY);
    this.active?.scene.tap?.(p.x, p.y);
  };
}

// ── one instance for the page, Strict-Mode safe ──────────────────────────────────────────────
// React 19 dev mounts, unmounts and remounts effects. Release is deferred so the remount picks up
// the same instance instead of creating (and leaking) a second WebGL context.

let instance: GameCanvas | null = null;
let refs = 0;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let createCount = 0;

export function acquireGameCanvas(make: () => GameCanvas = () => new GameCanvas()): GameCanvas {
  if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null; }
  refs++;
  if (!instance) { instance = make(); createCount++; }
  return instance;
}

export function releaseGameCanvas(delayMs = 1000): void {
  refs = Math.max(0, refs - 1);
  if (refs > 0 || !instance) return;
  if (releaseTimer) clearTimeout(releaseTimer);
  releaseTimer = setTimeout(() => {
    releaseTimer = null;
    if (refs === 0 && instance) { instance.destroy(); instance = null; }
  }, delayMs);
}

/** How many GameCanvas instances this page has created (should stay 1). */
export const gameCanvasCreations = (): number => createCount;
export const peekGameCanvas = (): GameCanvas | null => instance;
