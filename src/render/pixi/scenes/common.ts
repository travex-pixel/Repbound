// Small shared helpers for the Pixi scenes.
import type { FamilyId, HeroLook } from '../../../core/types';
import type { TimeOfDay } from '../../env/hearth';
import { drawText, textWidth } from '../../engine/pixelfont';
import type { FloatWord } from '../world';

export const FAMILY_FX: Record<FamilyId | 'hybrid', readonly string[]> = {
  iron: ['#ffd08a', '#e2703a', '#b8743a'],
  gale: ['#d8fff9', '#3fb8b0', '#c9d3d8'],
  flow: ['#fff3d0', '#d9a945', '#8e6fc4'],
  hybrid: ['#fff1c9', '#e8b75a', '#e2703a'],
};

export function familyOf(look: HeroLook): FamilyId | 'hybrid' {
  const f = look.primaryFamily as string;
  return f === 'iron' || f === 'gale' || f === 'flow' ? f : 'hybrid';
}

/** Hour of an ISO timestamp in its own offset ('2026-12-09T21:10:00+10:00' → 21). */
export function hourOf(iso: string): number {
  const h = Number(iso.slice(11, 13));
  return Number.isFinite(h) ? h : 12;
}

export function timeOfDayFor(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

/** Floating pixel word: rises and fades; big words get a size-5 font. */
export function drawFloatWord(c: CanvasRenderingContext2D, w: FloatWord): void {
  const k = w.age / w.life;
  const size = w.big ? 5 : 3;
  const tw = textWidth(w.text, size);
  const y = Math.round(w.y - k * (w.big ? 14 : 10));
  if (k > 0.75) c.globalAlpha = Math.max(0, 1 - (k - 0.75) / 0.25);
  drawText(c, w.text, Math.round(w.x - tw / 2), y, w.color, size, 1, '#16110e');
  c.globalAlpha = 1;
}

export const EMBER_SPEC = {
  speed: [8, 26] as const, angle: [-Math.PI * 0.95, -Math.PI * 0.05] as const, life: [0.5, 1.3] as const,
  size: [1, 2] as const, gravity: -12, drag: 0.6, additive: true,
};
