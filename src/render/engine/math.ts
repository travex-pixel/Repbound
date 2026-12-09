// Small pure helpers shared by the engine and the rig. No DOM.

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Frame-rate independent smoothing: remaining distance shrinks by e^(-lambda dt). Two dt steps equal one 2dt step. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return target + (current - target) * Math.exp(-lambda * dt);
}

export interface SpringState {
  x: number;
  v: number;
}

/** Damped spring toward `target`, semi-implicit Euler in substeps of at most 1/240 s (frame-rate independent). */
export function spring(s: SpringState, target: number, stiffness: number, damping: number, dt: number): void {
  if (dt <= 0) return;
  const steps = Math.max(1, Math.ceil(dt * 240));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.v += (-stiffness * (s.x - target) - damping * s.v) * h;
    s.x += s.v * h;
  }
}

export const easeInOut = (k: number): number => k * k * (3 - 2 * k);
export const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
export const easeIn = (k: number): number => k * k;
export const easeOutBack = (t: number, o = 1.70158): number => {
  const u = t - 1;
  return 1 + (o + 1) * u * u * u + o * u * u;
};
export type EaseName = 'linear' | 'in' | 'out' | 'inOut' | 'back';
export function applyEase(name: EaseName, k: number): number {
  switch (name) {
    case 'in': return easeIn(k);
    case 'out': return easeOut(k);
    case 'inOut': return easeInOut(k);
    case 'back': return easeOutBack(k);
    default: return k;
  }
}

function hash(n: number): number {
  let x = Math.imul(n | 0, 374761393);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return ((x >>> 0) / 4294967295) * 2 - 1;
}

/** Smooth 1D value noise in [-1, 1]. */
export function noise1(t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash(i);
  return a + (hash(i + 1) - a) * u;
}

/** Deterministic pseudo-random in [0,1) from an integer. */
export function rand01(n: number): number {
  return (hash(n) + 1) / 2;
}

/** Seeded generator (mulberry32) for particles and effects. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(c: string): [number, number, number] {
  const h = c.startsWith('#') ? c.slice(1) : c;
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}

const HEX = (v: number): string => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
export function rgbToHex(r: number, g: number, b: number): string {
  return `#${HEX(r)}${HEX(g)}${HEX(b)}`;
}

const mixCache = new Map<string, string>();
/** Blend colour a toward b by k (0..1). Memoised: painters call it every frame. */
export function mix(a: string, b: string, k: number): string {
  const key = `${a}|${b}|${Math.round(k * 100)}`;
  let v = mixCache.get(key);
  if (v) return v;
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  v = rgbToHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
  if (mixCache.size > 4000) mixCache.clear();
  mixCache.set(key, v);
  return v;
}

/** Percentile of a numeric array (p in 0..1), nearest-rank on a sorted copy. */
export function percentile(values: ArrayLike<number>, p: number): number {
  const n = values.length;
  if (n === 0) return 0;
  const a = Array.from(values).sort((x, y) => x - y);
  return a[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
}
