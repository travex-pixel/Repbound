import { makeRng } from './math';

export const PARTICLE_CAP = 600;
export const REDUCED_COUNT_SCALE = 0.4;

/** Range [min, max]. */
export type Range = readonly [number, number];

export interface EmitSpec {
  count: number;
  x: number;
  y: number;
  /** px per second */
  speed: Range;
  /** radians; 0 = +x, -PI/2 = up */
  angle: Range;
  /** seconds */
  life: Range;
  /** px (1 or 2 recommended) */
  size: Range;
  /** px/s^2 downward */
  gravity: number;
  /** velocity retained per second (0..1); 1 = none */
  drag: number;
  colors: readonly string[];
  additive: boolean;
}

/**
 * One typed-array pool, hard cap 600. Emits beyond the cap are dropped; dead slots are reused (a free
 * list keeps emit O(count)). Draw 1-2 px rects; additive particles use the 'lighter' composite.
 */
export class ParticlePool {
  readonly cap: number;
  /** Reduced motion scales counts by 0.4. */
  reduced = false;
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly life: Float32Array;
  private readonly total: Float32Array;
  private readonly size: Float32Array;
  private readonly grav: Float32Array;
  private readonly drag: Float32Array;
  private readonly color: Uint16Array;
  private readonly add: Uint8Array;
  private readonly alive: Uint8Array;
  private readonly free: Uint16Array;
  private freeTop = 0;
  private palette: string[] = [];
  private paletteIndex = new Map<string, number>();
  private rng: () => number;
  private n = 0;

  constructor(cap = PARTICLE_CAP, seed = 1) {
    this.cap = cap;
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vy = new Float32Array(cap);
    this.life = new Float32Array(cap);
    this.total = new Float32Array(cap);
    this.size = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.color = new Uint16Array(cap);
    this.add = new Uint8Array(cap);
    this.alive = new Uint8Array(cap);
    this.free = new Uint16Array(cap);
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
    this.freeTop = cap;
    this.rng = makeRng(seed);
  }

  seed(seed: number): void {
    this.rng = makeRng(seed);
  }

  get count(): number {
    return this.n;
  }

  /** Emits up to spec.count (scaled when reduced); returns how many were actually spawned. */
  emit(spec: EmitSpec): number {
    const want = this.reduced ? Math.max(1, Math.round(spec.count * REDUCED_COUNT_SCALE)) : spec.count;
    let made = 0;
    for (let k = 0; k < want && this.freeTop > 0; k++) {
      const i = this.free[--this.freeTop];
      const r = this.rng;
      const ang = spec.angle[0] + r() * (spec.angle[1] - spec.angle[0]);
      const sp = spec.speed[0] + r() * (spec.speed[1] - spec.speed[0]);
      this.x[i] = spec.x;
      this.y[i] = spec.y;
      this.vx[i] = Math.cos(ang) * sp;
      this.vy[i] = Math.sin(ang) * sp;
      this.total[i] = this.life[i] = spec.life[0] + r() * (spec.life[1] - spec.life[0]);
      this.size[i] = spec.size[0] + r() * (spec.size[1] - spec.size[0]);
      this.grav[i] = spec.gravity;
      this.drag[i] = spec.drag;
      this.color[i] = this.colorIndex(spec.colors[k % spec.colors.length]);
      this.add[i] = spec.additive ? 1 : 0;
      this.alive[i] = 1;
      this.n++;
      made++;
    }
    return made;
  }

  private colorIndex(c: string): number {
    let v = this.paletteIndex.get(c);
    if (v === undefined) {
      v = this.palette.length;
      this.palette.push(c);
      this.paletteIndex.set(c, v);
    }
    return v;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    for (let i = 0; i < this.cap; i++) {
      if (!this.alive[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.alive[i] = 0;
        this.free[this.freeTop++] = i;
        this.n--;
        continue;
      }
      this.vy[i] += this.grav[i] * dt;
      const d = Math.pow(this.drag[i], dt);
      this.vx[i] *= d;
      this.vy[i] *= d;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
    }
  }

  /** Normal particles first, then additive ones under 'lighter'. Fade by remaining life. */
  draw(ctx: CanvasRenderingContext2D): void {
    for (let pass = 0; pass < 2; pass++) {
      if (pass === 1) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.cap; i++) {
        if (!this.alive[i] || this.add[i] !== pass) continue;
        const k = this.life[i] / this.total[i];
        ctx.globalAlpha = k < 0.35 ? k / 0.35 : 1;
        ctx.fillStyle = this.palette[this.color[i]];
        const s = Math.max(1, Math.round(this.size[i]));
        ctx.fillRect(Math.round(this.x[i]), Math.round(this.y[i]), s, s);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  clear(): void {
    this.alive.fill(0);
    for (let i = 0; i < this.cap; i++) this.free[i] = this.cap - 1 - i;
    this.freeTop = this.cap;
    this.n = 0;
  }
}

/** Ready-made specs. Positions are filled by the caller. */
export const SPARK: Omit<EmitSpec, 'x' | 'y'> = {
  count: 10, speed: [60, 150], angle: [-Math.PI, Math.PI], life: [0.18, 0.4], size: [1, 2],
  gravity: 220, drag: 0.15, colors: ['#ffffff', '#ffe9a8', '#ffb04a'], additive: true,
};
export const CHIP: Omit<EmitSpec, 'x' | 'y'> = {
  count: 6, speed: [40, 110], angle: [-Math.PI, 0], life: [0.3, 0.6], size: [1, 2],
  gravity: 320, drag: 0.4, colors: ['#8a7a66', '#b0a08a', '#5b4d40'], additive: false,
};
export const EMBER: Omit<EmitSpec, 'x' | 'y'> = {
  count: 3, speed: [6, 22], angle: [-Math.PI * 0.8, -Math.PI * 0.2], life: [0.8, 1.6], size: [1, 1],
  gravity: -14, drag: 0.7, colors: ['#e2703a', '#ffb04a', '#ffd98a'], additive: true,
};
