// Graphics quality is a device setting, not part of the save: kept in its own local key.
import type { QualityPreset } from '../render/pixi/quality';

const KEY = 'repbound:quality';
const VALID: QualityPreset[] = ['auto', 'high', 'balanced', 'performance'];

export function readQualityPreset(): QualityPreset {
  try {
    const v = localStorage.getItem(KEY) as QualityPreset | null;
    return v && VALID.includes(v) ? v : 'auto';
  } catch { return 'auto'; }
}

export function writeQualityPreset(p: QualityPreset): void {
  try { localStorage.setItem(KEY, p); } catch { /* device storage blocked: session only */ }
}
