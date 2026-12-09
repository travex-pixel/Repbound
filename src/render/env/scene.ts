import { bakeMultiply, bakeMultiplyLayer, type LightSpec } from './light';
import { makeLayer, type Ctx, type Layer } from './px';

export interface Spot { x: number; y: number }
/** A rectangle in internal px (x, y = top-left). */
export interface Rect { x: number; y: number; w: number; h: number }

/**
 * One parallax layer. depth: 0 far ... 1 front. Characters belong between CHAR_DEPTH layers:
 * layers with depth < CHAR_DEPTH are "back", the rest are "front". Static layers are painted once
 * (the renderer can bake them into a texture); dynamic layers are repainted every frame.
 */
export interface EnvLayer {
  id: string;
  depth: number;
  kind: 'static' | 'dynamic';
  blend: 'normal' | 'multiply';
  draw(ctx: Ctx, t: number): void;
}
export const CHAR_DEPTH = 0.7;

/** Common surface of every environment scene (hearth, arena). */
export interface EnvScene {
  readonly w: number;
  readonly h: number;
  /** y of the line the hero and boss stand on */
  readonly floorY: number;
  /** Separable layers, sorted by depth, for the Pixi renderer (or any compositor). */
  readonly layers: EnvLayer[];
  /** Paints (and caches) the unlit static back layers. Cheap to call every frame. */
  drawStatic(ctx: Ctx): void;
  /** Static back layers + back-layer animation. Draw characters after this. */
  drawBack(ctx: Ctx, t: number): void;
  /** Foreground occluders, light overlay, emissive animation, embers, motes. Draw after characters. */
  drawFront(ctx: Ctx, t: number): void;
  /** Warm-light strength 0..1 at an internal-pixel point (for hero rim light). */
  lightAt(x: number, y: number): number;
  /** Total light (ambient + pools, vignette) at a point, per channel 0..~1.5: tints a character that stands there. */
  lightColor?(x: number, y: number): [number, number, number];
}

export interface StaticDef { id: string; depth: number; paint: (c: Ctx) => void }
export interface DynamicDef { id: string; depth: number; draw: (c: Ctx, t: number) => void }

/** Assemble layers from static painters (cached once) plus dynamic painters; adds the baked multiply light layer. */
export function assemble(w: number, h: number, spec: LightSpec, statics: StaticDef[], dynamics: DynamicDef[]): {
  layers: EnvLayer[]; drawStatic(ctx: Ctx): void; drawBack(ctx: Ctx, t: number): void; drawFront(ctx: Ctx, t: number): void;
} {
  const cache = new Map<string, Layer | null>();
  let mult: Layer | null | undefined;
  const staticLayer = (d: StaticDef): EnvLayer => ({
    id: d.id, depth: d.depth, kind: 'static', blend: 'normal',
    draw(ctx) {
      if (!cache.has(d.id)) {
        const L = makeLayer(w, h);
        if (L) d.paint(L.ctx);
        cache.set(d.id, L);
      }
      const L = cache.get(d.id);
      if (L) ctx.drawImage(L.canvas, 0, 0);
      else d.paint(ctx);
    },
  });
  const lightLayer: EnvLayer = {
    id: 'light', depth: 0.95, kind: 'static', blend: 'multiply',
    draw(ctx) {
      if (mult === undefined) mult = bakeMultiplyLayer(spec, w, h);
      if (mult) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(mult.canvas, 0, 0); ctx.restore(); }
      else bakeMultiply(spec, w, h);
    },
  };
  const layers: EnvLayer[] = [
    ...statics.map(staticLayer),
    lightLayer,
    ...dynamics.map((d): EnvLayer => ({ id: d.id, depth: d.depth, kind: 'dynamic', blend: 'normal', draw: d.draw })),
  ].sort((a, b) => a.depth - b.depth);
  const run = (ctx: Ctx, t: number, back: boolean): void => {
    for (const l of layers) if ((l.depth < CHAR_DEPTH) === back) l.draw(ctx, t);
  };
  return {
    layers,
    drawStatic: (ctx) => { for (const l of layers) if (l.kind === 'static' && l.depth < CHAR_DEPTH) l.draw(ctx, 0); },
    drawBack: (ctx, t) => run(ctx, t, true),
    drawFront: (ctx, t) => run(ctx, t, false),
  };
}
