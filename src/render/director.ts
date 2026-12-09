// Contract between the React UI and the canvas. The UI asks for scenes; the director draws them.
// The real implementation lives in src/render/scenes/ (orchestrator integration); createStubDirector()
// keeps the UI runnable and testable before and without it.

import type { BattleResult, BattleSetup, HeroLook, VitalityState } from '../core/types';
import type { RewardEvent } from '../state/store';

import type { ForgeBeat } from './scenes/sequence';

export type ForgeMilestone = Extract<ForgeBeat, { kind: 'level' | 'item' }>;

export interface BattleHud {
  t: number; // seconds into the battle
  duration: number; // total seconds
  hpA: number; hpB: number; maxHpA: number; maxHpB: number;
  staA: number; staB: number; maxStaA: number; maxStaB: number;
  phase: number; // boss phase (1 for duels)
  callout: string | null; // e.g. "COUNTER!", "PHASE 2"
  done: boolean;
}

export type SceneRequest =
  | { kind: 'title' } // the Camp at night, a hero asleep by the fire
  | {
      kind: 'hearth';
      look: HeroLook;
      tier: number; // sanctuary tier 0..3
      trophies: string[];
      vitality: VitalityState;
      mood?: 'idle' | 'prepare' | 'inspect' | 'cheer';
    }
  | { kind: 'forge'; reward: RewardEvent; reducedMotion: boolean; onMilestone?: (beat: ForgeMilestone) => void; onDone: () => void }
  | { kind: 'arena'; look: HeroLook; bossTier: 1 | 2 | 3; defeated: boolean }
  | {
      kind: 'battle';
      setup: BattleSetup;
      result: BattleResult;
      speed: 1 | 2 | 4;
      reducedMotion: boolean;
      onHud: (hud: BattleHud) => void;
      onDone: () => void;
    }
  | { kind: 'rivals'; looks: { id: string; look: HeroLook; name: string }[]; selected?: string }
  | { kind: 'preview'; look: HeroLook; clip?: string };

export interface Director {
  mount(host: HTMLElement): void;
  show(req: SceneRequest): void;
  setSpeed(speed: 1 | 2 | 4): void;
  /** Jump the current sequence (forge or battle) to its end. */
  skip(): void;
  /** Called when the player taps the hero in a scene (Hearth reactions). */
  onHeroTap(cb: (() => void) | null): void;
  /** Called when the player taps a rival in the rivals scene. */
  onRivalTap(cb: ((id: string) => void) | null): void;
  /** Graphics quality preset (device setting). Optional: the stub ignores it. */
  setQuality?(preset: 'auto' | 'high' | 'balanced' | 'performance'): void;
  /** Player's reduced-motion choice (settings or system). */
  setReducedMotion?(on: boolean): void;
  destroy(): void;
}

/** A minimal director: a dark canvas with the scene name. Used in tests and before scenes exist. */
export function createStubDirector(): Director {
  let canvas: HTMLCanvasElement | null = null;
  let done: (() => void) | null = null;
  const paint = (label: string) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = 195; canvas.height = 422;
    ctx.fillStyle = '#16110e'; ctx.fillRect(0, 0, 195, 422);
    ctx.fillStyle = '#b5a48d'; ctx.font = '10px sans-serif'; ctx.fillText(label, 8, 16);
  };
  return {
    mount(host) {
      canvas = document.createElement('canvas');
      canvas.style.cssText = 'width:100%;height:100%;image-rendering:pixelated;display:block';
      host.appendChild(canvas);
    },
    show(req) {
      paint(req.kind);
      done = null;
      if (req.kind === 'forge' || req.kind === 'battle') {
        done = req.onDone;
        if (req.kind === 'battle') {
          const last = req.result.events[req.result.events.length - 1];
          req.onHud({ t: 0, duration: req.result.ticks / 20, hpA: last?.hpA ?? 0, hpB: last?.hpB ?? 0,
            maxHpA: req.setup.a.stats.hp, maxHpB: req.setup.b.stats.hp, staA: 0, staB: 0,
            maxStaA: req.setup.a.stats.stamina, maxStaB: req.setup.b.stats.stamina, phase: 1, callout: null, done: false });
        }
      }
    },
    setSpeed() {},
    skip() { const d = done; done = null; d?.(); },
    onHeroTap() {},
    onRivalTap() {},
    destroy() { canvas?.remove(); canvas = null; },
  };
}
