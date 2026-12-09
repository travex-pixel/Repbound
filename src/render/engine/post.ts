// Per-character post pass: alpha threshold (crisp pixel art from rotated antialiased limbs), 1 px ink
// outline, optional 1 px rim colour on one side. The pure part runs on raw RGBA so it is unit-testable.

export interface PostOptions {
  /** Alpha at or above this (0..255) becomes opaque. Default 128 (0.5). */
  threshold?: number;
  /** Ink outline colour as [r,g,b]; omit for no outline. */
  ink?: readonly [number, number, number];
  /** Rim light colour and the side it lights: 1 = right edge, -1 = left edge. Applied to the first inner pixel row. */
  rim?: { color: readonly [number, number, number]; side: 1 | -1; strength?: number };
}

const scratch = { w: 0, h: 0, mask: new Uint8Array(0) };

/**
 * Mutates `data` (RGBA, w*h). 1) alpha < threshold -> transparent, else opaque. 2) transparent pixels 4-adjacent
 * to an opaque one become ink (the outline sits outside the shape, so it never eats the art). 3) rim: opaque
 * pixels whose neighbour on `side` is transparent/ink blend toward the rim colour.
 */
export function thresholdOutline(data: Uint8ClampedArray, w: number, h: number, opt: PostOptions = {}): void {
  const th = opt.threshold ?? 128;
  const n = w * h;
  if (scratch.mask.length < n) scratch.mask = new Uint8Array(n);
  const mask = scratch.mask;
  for (let i = 0; i < n; i++) {
    const on = data[i * 4 + 3] >= th ? 1 : 0;
    mask[i] = on;
    data[i * 4 + 3] = on ? 255 : 0;
  }
  const rim = opt.rim;
  if (rim) {
    const s = rim.strength ?? 0.6;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const nx = x + rim.side;
        if (nx >= 0 && nx < w && mask[y * w + nx]) continue;
        const o = i * 4;
        data[o] += (rim.color[0] - data[o]) * s;
        data[o + 1] += (rim.color[1] - data[o + 1]) * s;
        data[o + 2] += (rim.color[2] - data[o + 2]) * s;
      }
    }
  }
  if (opt.ink) {
    const [r, g, b] = opt.ink;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i]) continue;
        if ((x > 0 && mask[i - 1] === 1) || (x < w - 1 && mask[i + 1] === 1) || (y > 0 && mask[i - w] === 1) || (y < h - 1 && mask[i + w] === 1)) {
          const o = i * 4;
          data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
        }
      }
    }
  }
}

/** Offscreen canvas wrapper: one per character, willReadFrequently so getImageData stays on the CPU. */
export class PostBuffer {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  readonly ctx: CanvasRenderingContext2D;
  constructor(readonly width: number, readonly height: number) {
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      this.canvas = c;
    } else {
      this.canvas = new OffscreenCanvas(width, height);
    }
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    this.ctx.imageSmoothingEnabled = false;
  }
  clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
  }
  /** Run the threshold/outline pass in place on the current canvas contents. */
  process(opt: PostOptions): void {
    const img = this.ctx.getImageData(0, 0, this.width, this.height);
    thresholdOutline(img.data, this.width, this.height, opt);
    this.ctx.putImageData(img, 0, 0);
  }
}
