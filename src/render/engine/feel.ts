// Feel layer, tuned from ASCEND (docs/ASCEND_REUSE_AUDIT.md): hit-stop table with a global cap, and flash.

export type HitClass = 'normal' | 'crit' | 'heavy' | 'kill' | 'phase';

/** Seconds. `local` holds only the bodies involved; `global` freezes the whole loop. */
export const HITSTOP_TABLE: Record<HitClass, { local: number; global: number }> = {
  normal: { local: 0.033, global: 0 },
  crit: { local: 0.035, global: 0 },
  heavy: { local: 0.06, global: 0.033 },
  kill: { local: 0.05, global: 0.033 },
  phase: { local: 0.1, global: 0.1 },
};
export const HITSTOP_CAP_SHARE = 0.12;
export const HITSTOP_WINDOW = 1;
export const LOCAL_REDUCED_MAX = 0.033;

export const FLASH_NORMAL = 0.04;
export const FLASH_CRIT = 0.06;

const LEDGER = 64;

/**
 * The one hit-stop policy. Local holds are never capped (they stop only two bodies). Global freezes are
 * granted by `request` and the total granted in any one second never exceeds 12% (120 ms).
 */
export class HitStop {
  reduced = false;
  private readonly at = new Float64Array(LEDGER);
  private readonly amount = new Float64Array(LEDGER);
  private head = 0;
  /** Out record for resolve (reused; read before the next call). */
  readonly out = { local: 0, global: 0 };

  resolve(cls: HitClass, now: number): { local: number; global: number } {
    const row = HITSTOP_TABLE[cls];
    this.out.local = this.reduced ? Math.min(row.local, LOCAL_REDUCED_MAX) : row.local;
    this.out.global = this.reduced || row.global <= 0 ? 0 : this.request(row.global, now);
    return this.out;
  }

  spent(now: number): number {
    let sum = 0;
    for (let i = 0; i < LEDGER; i++) {
      const a = this.amount[i];
      if (a > 0 && now - this.at[i] < HITSTOP_WINDOW && now >= this.at[i]) sum += a;
    }
    return sum;
  }

  /** Seconds granted (0 when refused). Never takes the trailing one-second window over the cap. */
  request(seconds: number, now: number): number {
    if (seconds <= 0 || this.reduced) return 0;
    const room = HITSTOP_CAP_SHARE * HITSTOP_WINDOW - this.spent(now);
    const s = Math.min(seconds, room);
    if (s < 0.008) return 0;
    this.at[this.head] = now;
    this.amount[this.head] = s;
    this.head = (this.head + 1) % LEDGER;
    return s;
  }

  reset(): void {
    this.amount.fill(0);
    this.head = 0;
  }
}

/** A white flash with a remaining time; read `level()` to drive a source-atop white overlay. */
export class Flash {
  private left = 0;
  private total = 0.04;
  trigger(seconds = FLASH_NORMAL): void {
    this.total = Math.max(0.001, seconds);
    this.left = this.total;
  }
  update(dt: number): void {
    if (this.left > 0) this.left = Math.max(0, this.left - dt);
  }
  /** 0..1 white amount (full for the whole of the flash; the engine ends it by time, not frames). */
  level(): number {
    return this.left > 0 ? 1 : 0;
  }
  get active(): boolean {
    return this.left > 0;
  }
  get remaining(): number {
    return this.left;
  }
}
