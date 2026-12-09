// Adapter from the asset registry to the rig's SpriteSource (artist PNG sprites). Shared by the
// game and the Artist Studio.
import type { HeroLook } from '../core/types';
import type { SpriteSource } from '../render/rig/HeroRig';
import type { AssetRegistry } from './registry';

/** Sprite ids ("png:...") used by a look, to preload before drawing. */
export function pngSpriteIds(look: HeroLook): string[] {
  return [...new Set(look.layers.map((l) => l.sprite).filter((s) => s.startsWith('png:')))];
}

/** Adapter from the asset registry to the rig's SpriteSource. Call `preload` before drawing; get() is synchronous. */
export interface PreloadedSprites extends SpriteSource {
  preload(ids: string[]): Promise<string[]>;
  loadedCount(): number;
}
export function spriteSourceFromRegistry(registry: AssetRegistry, loader?: (id: string) => Promise<CanvasImageSource>): PreloadedSprites {
  const load = loader ?? ((id: string) => registry.loadImage(id));
  const images = new Map<string, CanvasImageSource>();
  return {
    get(id) {
      const img = images.get(id);
      const meta = registry.spriteMeta(id);
      return img && meta ? { img, pivot: meta.pivot, size: meta.size } : null;
    },
    loadedCount: () => images.size,
    async preload(ids) {
      const failed: string[] = [];
      await Promise.all(ids.map(async (id) => {
        if (images.has(id)) return;
        try { images.set(id, await load(id)); } catch (e) { failed.push(`${id}: ${(e as Error).message}`); }
      }));
      return failed;
    },
  };
}
