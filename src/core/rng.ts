// Seeded PRNG for all game rules. Ported from ASCEND: /home/user/Stickman/src/game/engine/rng.ts
// (mulberry32 core and the range/int/chance/pick/shuffle helpers are unchanged in behaviour).
// Additions for REPBOUND: `state` getter, `fork(label)` independent substreams, `hashSeed(...parts)`.
// Pure: no Math.random, no Date.now.

/** FNV-1a over the parts (strings by UTF-16 code unit, numbers by their decimal text), then a murmur-style avalanche. */
export function hashSeed(...parts: (string | number)[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const s = (typeof p === 'number' ? 'n' + String(p) : 's' + p) + '\u0000';
    for (let k = 0; k < s.length; k++) {
      h ^= s.charCodeAt(k);
      h = Math.imul(h, 0x01000193);
    }
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export class Rng {
  private s: number;
  constructor(seed = 0x9e3779b9) {
    this.s = seed >>> 0;
  }
  /** Current internal state (uint32). */
  get state(): number {
    return this.s;
  }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(arr: readonly T[]): T {
    const v = arr[Math.floor(this.next() * arr.length)];
    if (v === undefined) throw new Error('pick from empty array');
    return v;
  }
  shuffle<T>(arr: readonly T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const a = out[i] as T;
      out[i] = out[j] as T;
      out[j] = a;
    }
    return out;
  }
  /** Independent substream derived from the current state and a label. Does not advance this generator. */
  fork(label: string): Rng {
    return new Rng(hashSeed(this.s, label));
  }
}
