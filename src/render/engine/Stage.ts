import { percentile } from './math';
import { Camera } from './camera';
import { HitStop } from './feel';
import { ParticlePool } from './particles';

/** A scene draws at internal resolution; coordinates are internal px. */
export interface Scene {
  enter(stage: Stage): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
  exit(): void;
  onTap?(x: number, y: number): void;
}

/** Pixel scale rule: hosts under 600 CSS px wide use 2, under 1000 use 3, else 4. */
export function pixelScale(cssWidth: number): 2 | 3 | 4 {
  return cssWidth < 600 ? 2 : cssWidth < 1000 ? 3 : 4;
}

/** Internal size = floor(css / S) per axis (at least 1). */
export function internalSize(cssW: number, cssH: number): { w: number; h: number; s: 2 | 3 | 4 } {
  const s = pixelScale(cssW);
  return { w: Math.max(1, Math.floor(cssW / s)), h: Math.max(1, Math.floor(cssH / s)), s };
}

export const DT_MAX = 0.1;
export const PERF_RING = 120;

/** Ring buffer of frame times (ms) with percentile readout. */
export class PerfRing {
  private readonly buf = new Float32Array(PERF_RING);
  private head = 0;
  private len = 0;
  push(ms: number): void {
    this.buf[this.head] = ms;
    this.head = (this.head + 1) % PERF_RING;
    if (this.len < PERF_RING) this.len++;
  }
  get count(): number {
    return this.len;
  }
  get p50(): number {
    return percentile(this.buf.subarray(0, this.len), 0.5);
  }
  get p95(): number {
    return percentile(this.buf.subarray(0, this.len), 0.95);
  }
  get samples(): number[] {
    return Array.from(this.buf.subarray(0, this.len));
  }
}

export interface StageOptions {
  /** Shared feel objects are owned by the stage so scenes use one policy. */
  reducedMotion?: boolean;
}

/**
 * One low-res pixelated canvas filling its host. rAF loop, dt clamped, paused when the document is hidden
 * (and resumed without a catch-up burst), tap -> internal coordinates, and a destroy() that cancels the
 * frame and removes every listener and reference.
 */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly perf = new PerfRing();
  readonly camera = new Camera();
  readonly hitStop = new HitStop();
  readonly particles = new ParticlePool();
  width = 1;
  height = 1;
  scale: 2 | 3 | 4 = 2;
  time = 0;
  /** Seconds of global freeze left (hit-stop); the scene update is skipped while it runs. */
  freeze = 0;

  private scene: Scene | null = null;
  private raf = 0;
  private last = -1;
  private running = false;
  private destroyed = false;
  private ro: ResizeObserver | null = null;
  private onResize = (): void => this.resize();
  private onVis = (): void => {
    if (document.hidden) this.pause();
    else this.resume();
  };
  private onPointer = (e: PointerEvent): void => {
    const p = this.toInternal(e.clientX, e.clientY);
    this.scene?.onTap?.(p.x, p.y);
  };

  constructor(readonly host: HTMLElement, opts: StageOptions = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated;image-rendering:crisp-edges;touch-action:manipulation';
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.setReducedMotion(opts.reducedMotion ?? false);
    this.resize();
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(this.onResize);
      this.ro.observe(host);
    }
    document.addEventListener('visibilitychange', this.onVis);
    this.canvas.addEventListener('pointerdown', this.onPointer);
  }

  setReducedMotion(on: boolean): void {
    this.camera.reduced = on;
    this.hitStop.reduced = on;
    this.particles.reduced = on;
  }

  resize(): void {
    if (this.destroyed) return;
    const r = this.host.getBoundingClientRect();
    const { w, h, s } = internalSize(r.width || 390, r.height || 844);
    this.scale = s;
    if (w !== this.canvas.width || h !== this.canvas.height) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.width = w;
    this.height = h;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** CSS client coordinates -> internal px. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / (r.width || 1)) * this.width, y: ((clientY - r.top) / (r.height || 1)) * this.height };
  }

  setScene(scene: Scene | null): void {
    this.scene?.exit();
    this.scene = scene;
    scene?.enter(this);
  }

  start(): void {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.last = -1;
    this.raf = requestAnimationFrame(this.frame);
  }

  pause(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resume(): void {
    if (this.destroyed) return;
    this.start();
  }

  private frame = (ts: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.last < 0) {
      this.last = ts;
      return; // first frame after (re)start: no catch-up burst
    }
    const dt = Math.min(DT_MAX, Math.max(0, (ts - this.last) / 1000));
    this.last = ts;
    this.step(dt);
  };

  /** One update+draw, exposed so tests and the perf harness can drive frames without rAF. */
  step(dt: number): void {
    const t0 = performance.now();
    this.time += dt;
    this.camera.update(dt);
    if (this.freeze > 0) {
      this.freeze = Math.max(0, this.freeze - dt);
    } else {
      this.scene?.update(dt);
      this.particles.update(dt);
    }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.scene?.draw(this.ctx);
    this.perf.push(performance.now() - t0);
  }

  /** Dev/test hook payload for window.__REPBOUND__. */
  perfSnapshot(): { p50: number; p95: number; frames: number } {
    return { p50: this.perf.p50, p95: this.perf.p95, frames: this.perf.count };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVis);
    this.canvas.removeEventListener('pointerdown', this.onPointer);
    this.ro?.disconnect();
    this.ro = null;
    this.scene?.exit();
    this.scene = null;
    this.particles.clear();
    this.canvas.remove();
  }
}
