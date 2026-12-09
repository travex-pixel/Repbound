// Tap targets in the Hearth. Pure (no Pixi, no DOM) so the mapping is unit-tested.
// Every object's zone is its own drawing (Hearth.objects); the hero's zone is the hero's drawn pixels.
import type { Rect } from '../env/scene';

/** Alpha mask of a drawn actor in world coordinates (see world.ts maskOf). */
export interface OpaqueMask { x0: number; y0: number; x1: number; y1: number; w: number; h: number; ox: number; oy: number; alpha: Uint8Array }

export type HearthTarget = 'hero' | 'fire' | 'dummy' | 'rack' | 'trophy' | 'floor' | null;

/** Smallest zone worth tapping, in internal px (2 CSS px each): a 40 × 44 CSS px target. */
export const MIN_TAP_W = 20;
export const MIN_TAP_H = 22;

/** The art's rect, grown around its centre to at least the minimum tap size. */
export function tapZone(r: Rect, minW = MIN_TAP_W, minH = MIN_TAP_H): Rect {
  const w = Math.max(r.w, minW), h = Math.max(r.h, minH);
  return { x: r.x - (w - r.w) / 2, y: r.y - (h - r.h) / 2, w, h };
}

export const inRect = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** True if a drawn pixel of the mask lies within `slop` px of the point. */
export function maskHit(m: OpaqueMask, x: number, y: number, slop = 2): boolean {
  if (x < m.x0 - slop || x >= m.x1 + slop || y < m.y0 - slop || y >= m.y1 + slop) return false;
  for (let yy = Math.floor(y) - slop; yy <= Math.floor(y) + slop; yy++) {
    for (let xx = Math.floor(x) - slop; xx <= Math.floor(x) + slop; xx++) {
      const lx = xx - m.ox, ly = yy - m.oy;
      if (lx >= 0 && ly >= 0 && lx < m.w && ly < m.h && m.alpha[ly * m.w + lx]) return true;
    }
  }
  return false;
}

export interface HearthHit {
  objects: Partial<Record<'fire' | 'dummy' | 'rack' | 'trophy', Rect>>;
  hero: OpaqueMask | null;
  floorY: number;
  hasTrophies: boolean;
}

/**
 * What a tap at world point (x, y) means. The hero's drawn pixels win, then the objects (smallest first, so a
 * dummy in front of a shelf is still reachable), then the floor strip.
 */
export function pickHearthTarget(h: HearthHit, x: number, y: number): HearthTarget {
  if (h.hero && maskHit(h.hero, x, y)) return 'hero';
  const ids = (['fire', 'dummy', 'rack', 'trophy'] as const)
    .filter((id) => h.objects[id] && (id !== 'trophy' || h.hasTrophies))
    .map((id) => ({ id, z: tapZone(h.objects[id]!) }))
    .filter((o) => inRect(o.z, x, y))
    .sort((a, b) => a.z.w * a.z.h - b.z.w * b.z.h);
  if (ids.length) return ids[0]!.id;
  if (Math.abs(y - h.floorY) < 30) return 'floor';
  return null;
}
