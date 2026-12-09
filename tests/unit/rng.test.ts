import { describe, expect, it } from 'vitest';
import { Rng, hashSeed } from '../../src/core/rng';

describe('rng', () => {
  it('is deterministic per seed and in [0,1)', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 1000; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('matches the ASCEND mulberry32 stream', () => {
    // Reference values computed from ASCEND's published algorithm (src/game/engine/rng.ts) for seed 1.
    const r = new Rng(1);
    expect(r.next()).toBeCloseTo(0.6270739405881613, 15);
    expect(r.next()).toBeCloseTo(0.002735721180215478, 15);
  });
  it('state getter tracks the stream and can resume it', () => {
    const a = new Rng(7);
    a.next();
    const b = new Rng(a.state);
    expect(b.next()).toBe(a.next());
  });
  it('fork gives independent, reproducible substreams and does not advance the parent', () => {
    const a = new Rng(99);
    const before = a.state;
    const f1 = a.fork('loot');
    const f2 = a.fork('loot');
    const f3 = a.fork('crit');
    expect(a.state).toBe(before);
    const s1 = [f1.next(), f1.next(), f1.next()];
    expect([f2.next(), f2.next(), f2.next()]).toEqual(s1);
    expect([f3.next(), f3.next(), f3.next()]).not.toEqual(s1);
  });
  it('hashSeed is a stable uint32 sensitive to order and type', () => {
    expect(hashSeed('a', 1)).toBe(hashSeed('a', 1));
    expect(hashSeed('a', 1)).not.toBe(hashSeed(1, 'a'));
    expect(hashSeed('1')).not.toBe(hashSeed(1));
    const h = hashSeed('repbound', 'duel', 12345);
    expect(Number.isInteger(h) && h >= 0 && h <= 0xffffffff).toBe(true);
  });
  it('int stays in range and pick throws on empty', () => {
    const r = new Rng(3);
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
    expect(() => r.pick([])).toThrow();
  });
});
