// Texture ownership: every texture a scene creates goes through its TextureOwner, and the owner is
// destroyed with the scene, so 30 Hearth↔Arena round trips leave no GPU textures behind.
import { CanvasSource, Texture } from 'pixi.js';

export type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export interface LiveCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: Texture;
  /** Upload the canvas again after drawing into it. */
  refresh(): void;
}

let live = 0;
/** Textures created through owners and not yet destroyed (all owners). For leak checks. */
export const liveTextureCount = (): number => live;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export class TextureOwner {
  private readonly owned = new Set<Texture>();
  private destroyed = false;

  get size(): number { return this.owned.size; }

  /** Paint once into a canvas and turn it into a texture (static layers, props, UI glyphs). */
  bake(w: number, h: number, paint: Paint): Texture {
    const { canvas, ctx } = makeCanvas(w, h);
    paint(ctx, canvas.width, canvas.height);
    return this.track(new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) }));
  }

  /** A canvas that is redrawn and re-uploaded (characters, dynamic layers). */
  live(w: number, h: number): LiveCanvas {
    const { canvas, ctx } = makeCanvas(w, h);
    const texture = this.track(new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) }));
    return { canvas, ctx, texture, refresh: () => texture.source.update() };
  }

  /** Wrap an existing canvas (for example a rig's post buffer). The owner destroys the texture, not the canvas. */
  wrap(canvas: HTMLCanvasElement): { texture: Texture; refresh(): void } {
    const texture = this.track(new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'nearest' }) }));
    return { texture, refresh: () => texture.source.update() };
  }

  release(t: Texture): void {
    if (this.owned.delete(t)) { t.destroy(true); live--; }
  }

  destroyAll(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const t of this.owned) { t.destroy(true); live--; }
    this.owned.clear();
  }

  private track(t: Texture): Texture {
    if (this.destroyed) throw new Error('TextureOwner used after destroy');
    this.owned.add(t);
    live++;
    return t;
  }
}
