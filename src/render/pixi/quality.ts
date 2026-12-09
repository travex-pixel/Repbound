// Quality presets and the Auto policy (directive 2 §10). Pure: no DOM, no Pixi, unit-tested.

export type QualityPreset = 'auto' | 'high' | 'balanced' | 'performance';
export type QualityLevelId = Exclude<QualityPreset, 'auto'>;

export interface QualityLevel {
  id: QualityLevelId;
  /** Multiplier applied to every particle emission count. */
  particleScale: number;
  /** Parallax drift and repainted (dynamic) environment layers. Off: those layers are drawn once. */
  dynamicLayers: boolean;
  /** Frame cap. Performance runs at 30 fps so frame pacing stays even on weak phones. */
  maxFps: 60 | 30;
}

export const QUALITY: Record<QualityLevelId, QualityLevel> = {
  high: { id: 'high', particleScale: 1, dynamicLayers: true, maxFps: 60 },
  balanced: { id: 'balanced', particleScale: 0.6, dynamicLayers: true, maxFps: 60 },
  performance: { id: 'performance', particleScale: 0.3, dynamicLayers: false, maxFps: 30 },
};

const ORDER: QualityLevelId[] = ['high', 'balanced', 'performance'];

/** Auto adapts on measured frame time only (never on a guessed device class). */
export const AUTO = {
  window: 90, // frames per evaluation
  /** p95 frame time above budget × this (ms) counts as a slow window. */
  slowFactor: 1.25,
  /** p95 below budget × this counts as a fast window. */
  fastFactor: 0.6,
  slowWindowsToDrop: 2,
  fastWindowsToRaise: 8,
} as const;

const budgetMs = (q: QualityLevel) => 1000 / q.maxFps;

function p95(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] ?? 0;
}

/**
 * Feed it every frame's CPU+GPU-submit time (ms). With a fixed preset it never changes level.
 * With 'auto' it drops a level after consecutive slow windows and climbs back (never above the
 * start level) after a long run of fast ones. Hysteresis keeps it from oscillating.
 */
export class AdaptiveQuality {
  private level: QualityLevel;
  private samples: number[] = [];
  private slow = 0;
  private fast = 0;
  private readonly ceiling: number;

  constructor(readonly preset: QualityPreset, start: QualityLevelId = 'high') {
    this.level = QUALITY[preset === 'auto' ? start : preset];
    this.ceiling = ORDER.indexOf(this.level.id);
  }

  get current(): QualityLevel { return this.level; }

  /** Returns the new level when it changed, otherwise null. */
  sample(frameMs: number): QualityLevel | null {
    if (this.preset !== 'auto' || !(frameMs >= 0)) return null;
    this.samples.push(frameMs);
    if (this.samples.length < AUTO.window) return null;
    const p = p95(this.samples);
    this.samples = [];
    const budget = budgetMs(this.level);
    const idx = ORDER.indexOf(this.level.id);
    if (p > budget * AUTO.slowFactor) { this.slow++; this.fast = 0; }
    else if (p < budget * AUTO.fastFactor) { this.fast++; this.slow = 0; }
    else { this.slow = 0; this.fast = 0; }
    if (this.slow >= AUTO.slowWindowsToDrop && idx < ORDER.length - 1) return this.set(ORDER[idx + 1]!);
    if (this.fast >= AUTO.fastWindowsToRaise && idx > this.ceiling) return this.set(ORDER[idx - 1]!);
    return null;
  }

  private set(id: QualityLevelId): QualityLevel {
    this.level = QUALITY[id];
    this.slow = 0;
    this.fast = 0;
    return this.level;
  }
}

/** Pixel scale S: internal resolution = floor(CSS size / S). DPR-independent by design (D13). */
export function pixelScale(cssWidth: number): 2 | 3 | 4 {
  return cssWidth < 600 ? 2 : cssWidth < 1000 ? 3 : 4;
}

export function internalSize(cssW: number, cssH: number): { w: number; h: number; s: 2 | 3 | 4 } {
  const s = pixelScale(cssW);
  return { w: Math.max(1, Math.floor(cssW / s)), h: Math.max(1, Math.floor(cssH / s)), s };
}
