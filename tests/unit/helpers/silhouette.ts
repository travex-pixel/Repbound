// Real-render silhouettes for tests: bundle HeroRig with esbuild, run it in headless Chromium (the rig needs a
// 2D canvas, which Node does not have), threshold the alpha and return one 0/1 mask per look. No dev server needed.
import { build } from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ClipId } from '../../../src/render/rig/clips';
import type { HeroLook } from '../../../src/core/types';

export interface SilSpec {
  look: HeroLook;
  clip: ClipId;
  /** frames of 1/60 s to run before sampling */
  frames: number;
  seed?: number;
}
export interface Mask { w: number; h: number; ox: number; oy: number; colourHash: number; bits: Uint8Array }

let bundle: string | null = null;
async function getBundle(): Promise<string> {
  if (bundle) return bundle;
  const entry = resolve(__dirname, '../../../src/render/rig/HeroRig.ts').replace(/\\/g, '/');
  const out = await build({
    stdin: {
      contents: `import { HeroRig } from '${entry}';
window.__sil = (specs) => specs.map((s) => {
  const r = new HeroRig(s.look, undefined, s.seed ?? 1);
  r.shadow = false; r.rim = 0; r.reducedMotion = true;
  r.play(s.clip, { loop: true });
  for (let i = 0; i < s.frames; i++) r.update(1 / 60);
  const c = r.renderToCanvas();
  const w = c.canvas.width, h = c.canvas.height;
  const d = c.canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let bits = '';
  let colourHash = 2166136261;
  for (const value of d) colourHash = Math.imul(colourHash ^ value, 16777619);
  for (let i = 0; i < w * h; i++) bits += d[i * 4 + 3] >= 128 ? '1' : '0';
  return { w, h, ox: c.originX, oy: c.originY, bits, colourHash };
});
window.__portrait = (look) => {
  const r = new HeroRig(look, undefined, 1);
  r.reducedMotion = true; r.setExpression('determined');
  for (let i = 0; i < 30; i++) r.update(1 / 60);
  const out = {};
  for (const D of [1, 2]) {
    const c = r.renderToCanvas({ detail: D });
    const w = c.canvas.width, h = c.canvas.height;
    const d = c.canvas.getContext('2d').getImageData(0, 0, w, h).data;
    let opaque = 0, partial = 0, ink = 0;
    for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3]; if (a === 255) opaque++; else if (a > 0) partial++; if (a === 255 && d[i*4] < 40 && d[i*4+1] < 30 && d[i*4+2] < 30) ink++; }
    out['d' + D] = { w, h, ox: c.originX, scale: c.scale, opaque, partial, ink };
  }
  return out;
};
window.__override = (look, part) => {
  const count = (sprites) => {
    const r = new HeroRig(look, sprites, 1);
    r.shadow = false; r.rim = 0; r.reducedMotion = true;
    r.play('idle', { loop: true });
    for (let i = 0; i < 10; i++) r.update(1 / 60);
    const c = r.renderToCanvas();
    const d = c.canvas.getContext('2d').getImageData(0, 0, c.canvas.width, c.canvas.height).data;
    let magenta = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] > 200 && d[i + 1] < 40 && d[i + 2] > 200) magenta++;
    return magenta;
  };
  const img = document.createElement('canvas'); img.width = 10; img.height = 12;
  const g = img.getContext('2d'); g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 10, 12);
  const src = { get: (id) => (id === 'body:' + part ? { img, pivot: [5, 0], size: [10, 12] } : null) };
  return { without: count(undefined), with: count(src) };
};`,
      resolveDir: resolve(__dirname, '../../..'),
      loader: 'ts',
    },
    bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
  });
  bundle = out.outputFiles[0].text;
  return bundle;
}

let browser: Browser | null = null;
export async function silhouettes(specs: SilSpec[]): Promise<Mask[]> {
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.setContent('<html><body></body></html>');
    await page.addScriptTag({ content: await getBundle() });
    const res = (await page.evaluate((s) => (window as unknown as { __sil: (x: unknown) => unknown }).__sil(s), specs as unknown)) as { w: number; h: number; ox: number; oy: number; bits: string; colourHash: number }[];
    return res.map((r) => ({ ...r, bits: Uint8Array.from(r.bits, (c) => (c === '1' ? 1 : 0)) }));
  } finally {
    await page.close();
  }
}
export async function closeSilhouetteBrowser(): Promise<void> {
  await browser?.close();
  browser = null;
}

/** Pixels in exactly one of the two silhouettes (aligned on the feet origin) as a fraction of the larger silhouette. */
export function silDiff(a: Mask, b: Mask): number {
  let xor = 0, ca = 0, cb = 0;
  for (let i = 0; i < a.bits.length; i++) {
    xor += a.bits[i] ^ b.bits[i];
    ca += a.bits[i]; cb += b.bits[i];
  }
  return xor / Math.max(ca, cb, 1);
}
/** Height in pixels from the feet origin to the topmost opaque pixel. */
export function silHeight(a: Mask): number {
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.bits[y * a.w + x]) return a.oy - y;
  return 0;
}
export function silArea(a: Mask): number {
  let n = 0;
  for (let i = 0; i < a.bits.length; i++) n += a.bits[i];
  return n;
}

export interface PortraitInfo { w: number; h: number; ox: number; scale: number; opaque: number; partial: number; ink: number }
export async function portraitInfo(look: HeroLook): Promise<{ d1: PortraitInfo; d2: PortraitInfo }> {
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.setContent('<html><body></body></html>');
    await page.addScriptTag({ content: await getBundle() });
    return await page.evaluate((l) => (window as unknown as { __portrait: (x: unknown) => never }).__portrait(l), look as unknown);
  } finally {
    await page.close();
  }
}

/** False where no Chromium is installed; the render-based tests skip instead of failing. */
export const hasChromium = ((): boolean => { try { return existsSync(chromium.executablePath()); } catch { return false; } })();

/** Magenta pixels in a hero render without and with a solid magenta PNG override for one body part. */
export async function overridePixels(look: HeroLook, part: string): Promise<{ without: number; with: number }> {
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.setContent('<html><body></body></html>');
    await page.addScriptTag({ content: await getBundle() });
    return await page.evaluate(([l, p]) => (window as unknown as { __override: (a: unknown, b: unknown) => never }).__override(l, p), [look, part] as unknown[]);
  } finally {
    await page.close();
  }
}
