// The real Director (D13): UI scene requests → Pixi scenes on the one persistent GameCanvas.
// Requests that the current scene can show are applied in place (no fade): Hearth ↔ Forge ↔ preview,
// Arena ↔ battle ↔ rivals. Anything else cross-fades to a new scene.
import type { Director, SceneRequest } from '../director';
import type { TimeOfDay } from '../env/hearth';
import { acquireGameCanvas, releaseGameCanvas, type GameCanvas, type PixiScene } from './GameCanvas';
import type { QualityPreset } from './quality';
import { ArenaScene, type ArenaMode } from './scenes/arena';
import { HearthScene, type HearthMode } from './scenes/hearth';
import { hourOf, timeOfDayFor } from './scenes/common';

export interface PixiDirectorOptions {
  /** Game clock (ISO with offset) for the Hearth's time of day; tests control it. */
  now?: () => string;
  quality?: QualityPreset;
  reducedMotion?: boolean;
}

export interface PixiDirector extends Director {
  /** The shared canvas (re-acquired if a Strict Mode remount released it). */
  readonly canvas: GameCanvas;
  setQuality(p: QualityPreset): void;
  setReducedMotion(on: boolean): void;
}

function hearthMode(req: SceneRequest): HearthMode | null {
  switch (req.kind) {
    case 'title': return { kind: 'title' };
    case 'preview': return { kind: 'preview', look: req.look, clip: req.clip };
    case 'forge': return { kind: 'forge', reward: req.reward, reducedMotion: req.reducedMotion, onDone: req.onDone };
    case 'hearth': return { kind: 'hearth', look: req.look, tier: req.tier, trophies: req.trophies, vitality: req.vitality, mood: req.mood ?? 'idle' };
    default: return null;
  }
}

function arenaMode(req: SceneRequest): ArenaMode | null {
  switch (req.kind) {
    case 'arena': return { kind: 'arena', look: req.look, bossTier: req.bossTier, defeated: req.defeated };
    case 'rivals': return { kind: 'rivals', looks: req.looks, selected: req.selected };
    case 'battle': return { kind: 'battle', setup: req.setup, result: req.result, speed: req.speed, reducedMotion: req.reducedMotion, onHud: req.onHud, onDone: req.onDone };
    default: return null;
  }
}

export function createPixiDirector(opts: PixiDirectorOptions = {}): PixiDirector {
  // The canvas is held between mount() and destroy(). React Strict Mode runs mount → destroy → mount;
  // the deferred release in GameCanvas keeps the same WebGL context across that.
  let canvas = acquireGameCanvas();
  let held = true;
  let heroTap: (() => void) | null = null;
  let rivalTap: ((id: string) => void) | null = null;
  let current: HearthScene | ArenaScene | null = null;
  const now = opts.now ?? (() => new Date().toISOString());
  const tod = (): TimeOfDay => {
    const iso = now();
    // ISO from toISOString is UTC; game clocks carry the player's offset. Use local hours for UTC strings.
    return timeOfDayFor(iso.endsWith('Z') ? new Date(iso).getHours() : hourOf(iso));
  };
  if (opts.quality) canvas.setQualityPreset(opts.quality);
  if (opts.reducedMotion !== undefined) canvas.setReducedMotion(opts.reducedMotion);

  const hooks = {
    heroTap: () => heroTap?.(),
    rivalTap: (id: string) => rivalTap?.(id),
    timeOfDay: tod,
  };

  const swap = (make: () => HearthScene | ArenaScene) => {
    const scene = make();
    current = scene;
    canvas.show(() => scene as PixiScene);
  };

  return {
    get canvas() { return canvas; },
    mount(host) {
      if (!held) { canvas = acquireGameCanvas(); held = true; current = null; }
      canvas.attach(host);
    },
    show(req) {
      const hm = hearthMode(req);
      if (hm) {
        if (current instanceof HearthScene) { current.accept(hm); return; }
        swap(() => new HearthScene(hm, hooks));
        return;
      }
      const am = arenaMode(req);
      if (am) {
        if (current instanceof ArenaScene) { current.accept(am); return; }
        swap(() => new ArenaScene(am, hooks));
      }
    },
    setSpeed(s) { if (current instanceof ArenaScene) current.setSpeed(s); },
    skip() { current?.skip(); },
    onHeroTap(cb) { heroTap = cb; },
    onRivalTap(cb) { rivalTap = cb; },
    setQuality(p) { canvas.setQualityPreset(p); },
    setReducedMotion(on) { canvas.setReducedMotion(on); },
    destroy() {
      if (!held) return;
      held = false;
      canvas.detach();
      current = null;
      releaseGameCanvas();
    },
  };
}
