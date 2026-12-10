/**
 * Ported from ASCEND src/game/audio/mix.ts (same owner), reduced to REPBOUND's categories.
 *
 * The mix's density budget. Every sound belongs to a category; a category may start only so many
 * voices in a sliding window of real time, so a fast fight does not smear into a wall. Impacts (hits
 * and crits together) share one cap. Pure functions of an explicit time: no Date.now() in here.
 */
import type { BattleResult } from "../core/types";
import type { SfxName } from "./synth";

export const BATTLE_OUTCOME_SOUND = {
  a: "victory",
  b: "defeat",
  draw: "ui_confirm",
} as const satisfies Record<BattleResult["winner"], SfxName>;

export type SfxCategory = "ui" | "swing" | "hit" | "crit" | "boss" | "reward";

export interface Budget {
  /** Voices the category may start in any `windowMs` of real time. */
  max: number;
  windowMs: number;
}

export const BUDGETS: Record<SfxCategory, Budget> = {
  ui: { max: 4, windowMs: 300 },
  swing: { max: 3, windowMs: 600 },
  hit: { max: 4, windowMs: 400 },
  crit: { max: 2, windowMs: 700 },
  boss: { max: 2, windowMs: 900 },
  reward: { max: 2, windowMs: 1000 },
};

export const REDUCED_BUDGETS: Record<SfxCategory, Budget> = {
  ui: { max: 2, windowMs: 300 },
  swing: { max: 2, windowMs: 600 },
  hit: { max: 3, windowMs: 400 },
  crit: { max: 1, windowMs: 700 },
  boss: { max: 1, windowMs: 900 },
  reward: { max: 1, windowMs: 1000 },
};

/** Hits and crits together: at most this many impacts in the window, whatever their category. */
export const IMPACT_CATEGORIES: readonly SfxCategory[] = ["hit", "crit"];
export const IMPACT_BUDGET: Budget = { max: 5, windowMs: 400 };

/** Minimum ms between two plays of the same sound, by category (ASCEND's per-voice limiter). */
export const MIN_INTERVAL_MS: Record<SfxCategory, number> = {
  ui: 40,
  swing: 60,
  hit: 40,
  crit: 80,
  boss: 150,
  reward: 150,
};

/** Which budget each sound draws on. */
export const SFX_CATEGORY: Record<SfxName, SfxCategory> = {
  ui_tap: "ui",
  ui_confirm: "ui",
  ui_back: "ui",
  log_stamp: "ui",
  forge_ember: "ui",
  forge_gain: "reward",
  level_up: "reward",
  stage_evolve: "reward",
  item_unlock: "reward",
  equip: "reward",
  swing_light: "swing",
  swing_heavy: "swing",
  dodge: "swing",
  hit_light: "hit",
  hit_heavy: "hit",
  block: "hit",
  counter: "hit",
  stagger: "hit",
  crit: "crit",
  boss_roar: "boss",
  boss_slam: "boss",
  boss_quake: "boss",
  boss_phase: "boss",
  boss_death: "boss",
  victory: "reward",
  defeat: "ui",
  rest: "ui",
  hearth_loop: "ui",
};

export interface GateRequest {
  /** Per-voice limiter key (the sound's name). */
  key: string;
  category: SfxCategory;
  /** Minimum ms between two plays of this key. */
  minInterval: number;
}

export class MixGate {
  private lastByKey = new Map<string, number>();
  private starts = new Map<SfxCategory, number[]>();
  private reduced = false;

  setReduced(v: boolean): void {
    this.reduced = v;
  }

  /** Voices of `cat` started in the window ending at `now`. */
  count(cat: SfxCategory, now: number, windowMs: number): number {
    const list = this.starts.get(cat);
    if (!list) return 0;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      if (now - (list[i] as number) >= windowMs) break;
      n++;
    }
    return n;
  }

  /** Whether a voice may start now; if so it is counted. `now` is in ms of real time. */
  admit(req: GateRequest, now: number): boolean {
    const last = this.lastByKey.get(req.key) ?? -Infinity;
    if (now - last < req.minInterval) return false;
    const budget = (this.reduced ? REDUCED_BUDGETS : BUDGETS)[req.category];
    if (this.count(req.category, now, budget.windowMs) >= budget.max) return false;
    if (IMPACT_CATEGORIES.includes(req.category)) {
      const impacts = IMPACT_CATEGORIES.reduce((sum, c) => sum + this.count(c, now, IMPACT_BUDGET.windowMs), 0);
      if (impacts >= IMPACT_BUDGET.max) return false;
    }
    this.lastByKey.set(req.key, now);
    const list = this.starts.get(req.category) ?? [];
    list.push(now);
    // Keep only what any window can still see.
    while (list.length > 16) list.shift();
    this.starts.set(req.category, list);
    return true;
  }

  reset(): void {
    this.lastByKey.clear();
    this.starts.clear();
  }
}
