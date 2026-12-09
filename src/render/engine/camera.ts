import { noise1, spring, type SpringState } from './math';

export const KICK_STIFFNESS = 240;
export const KICK_DAMPING = 22;
/** Trauma decay per second. */
export const TRAUMA_DECAY = 1.6;
/** Maximum shake offset in internal px at trauma 1 (ASCEND's 10 px, halved for the low-res canvas). */
export const SHAKE_PX = 5;
export const KICK_SCALE = 0.5;

/**
 * Screen-space camera for the low-res canvas: a spring-back kick plus trauma shake.
 * Magnitudes are halved relative to ASCEND because the canvas is half resolution.
 * Reduced motion: no shake, no kick.
 */
export class Camera {
  reduced = false;
  readonly offset = { x: 0, y: 0 };
  private readonly kx: SpringState = { x: 0, v: 0 };
  private readonly ky: SpringState = { x: 0, v: 0 };
  private trauma = 0;
  private time = 0;

  /** Displace the view by (dx, dy) internal px (before halving) and let the spring bring it back. */
  kick(dx: number, dy: number): void {
    if (this.reduced) return;
    this.kx.x += dx * KICK_SCALE;
    this.ky.x += dy * KICK_SCALE;
  }

  addTrauma(amount: number): void {
    if (this.reduced) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  get traumaLevel(): number {
    return this.trauma;
  }

  update(dt: number): void {
    if (this.reduced) {
      this.reset();
      return;
    }
    this.time += dt;
    spring(this.kx, 0, KICK_STIFFNESS, KICK_DAMPING, dt);
    spring(this.ky, 0, KICK_STIFFNESS, KICK_DAMPING, dt);
    this.trauma = Math.max(0, this.trauma - TRAUMA_DECAY * dt);
    const t2 = this.trauma * this.trauma;
    this.offset.x = this.kx.x + t2 * SHAKE_PX * noise1(this.time * 28);
    this.offset.y = this.ky.x + t2 * SHAKE_PX * noise1(this.time * 28 + 57.3);
  }

  /** True when displacement is under half a pixel and trauma is gone. */
  get settled(): boolean {
    return this.trauma === 0 && Math.abs(this.kx.x) < 0.05 && Math.abs(this.ky.x) < 0.05 && Math.abs(this.kx.v) < 0.5 && Math.abs(this.ky.v) < 0.5;
  }

  /** Apply to a context before drawing the world (rounded so pixels stay crisp). */
  apply(ctx: CanvasRenderingContext2D): void {
    ctx.translate(Math.round(this.offset.x), Math.round(this.offset.y));
  }

  reset(): void {
    this.kx.x = this.kx.v = this.ky.x = this.ky.v = 0;
    this.trauma = 0;
    this.offset.x = this.offset.y = 0;
  }
}
