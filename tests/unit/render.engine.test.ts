import { describe, expect, it } from 'vitest';
import { Camera, KICK_DAMPING, KICK_STIFFNESS } from '../../src/render/engine/camera';
import { HITSTOP_CAP_SHARE, HitStop } from '../../src/render/engine/feel';
import { clamp, damp, percentile, spring } from '../../src/render/engine/math';
import { ParticlePool, SPARK, PARTICLE_CAP } from '../../src/render/engine/particles';
import { CHARSET, glyph, textWidth } from '../../src/render/engine/pixelfont';
import { thresholdOutline } from '../../src/render/engine/post';
import { internalSize, PerfRing, pixelScale } from '../../src/render/engine/Stage';

describe('pixel scale rule', () => {
  it('uses S=2/3/4 by host width', () => {
    expect(pixelScale(390)).toBe(2);
    expect(pixelScale(599)).toBe(2);
    expect(pixelScale(600)).toBe(3);
    expect(pixelScale(999)).toBe(3);
    expect(pixelScale(1000)).toBe(4);
  });
  it('floors the internal size', () => {
    expect(internalSize(390, 844)).toEqual({ w: 195, h: 422, s: 2 });
    expect(internalSize(521, 701)).toEqual({ w: 260, h: 350, s: 2 });
  });
});

describe('perf ring', () => {
  it('reports percentiles over the last 120 frames', () => {
    const r = new PerfRing();
    for (let i = 1; i <= 200; i++) r.push(i);
    expect(r.count).toBe(120);
    expect(r.p50).toBeGreaterThan(130);
    expect(r.p95).toBeGreaterThan(r.p50);
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2);
  });
});

describe('damping and springs are frame-rate independent', () => {
  it('damp: two half steps equal one step', () => {
    const a = damp(10, 0, 8, 0.1);
    const b = damp(damp(10, 0, 8, 0.05), 0, 8, 0.05);
    expect(a).toBeCloseTo(b, 10);
  });
  it('spring settles to the same place at 30 and 144 fps', () => {
    const run = (fps: number) => {
      const s = { x: 10, v: 0 };
      for (let i = 0; i < fps; i++) spring(s, 0, KICK_STIFFNESS, KICK_DAMPING, 1 / fps);
      return s;
    };
    expect(Math.abs(run(30).x)).toBeLessThan(0.01);
    expect(Math.abs(run(144).x - run(30).x)).toBeLessThan(0.01);
  });
  it('clamp', () => expect(clamp(5, 0, 1)).toBe(1));
});

describe('camera', () => {
  it('kick springs back and settles; trauma decays', () => {
    const c = new Camera();
    c.kick(8, 4);
    c.addTrauma(1);
    c.update(0.016);
    expect(c.offset.x).not.toBe(0);
    for (let i = 0; i < 120; i++) c.update(1 / 60);
    expect(c.settled).toBe(true);
    expect(Math.abs(c.offset.x)).toBeLessThan(0.1);
  });
  it('halved magnitudes: shake never exceeds 5 px', () => {
    const c = new Camera();
    c.addTrauma(1);
    let max = 0;
    for (let i = 0; i < 20; i++) { c.update(1 / 240); max = Math.max(max, Math.abs(c.offset.x), Math.abs(c.offset.y)); }
    expect(max).toBeLessThanOrEqual(5);
  });
  it('reduced motion: no kick, no shake', () => {
    const c = new Camera();
    c.kick(8, 4);
    c.addTrauma(1);
    c.update(0.016);
    expect(c.offset.x).not.toBe(0);
    c.reduced = true;
    c.kick(10, 10);
    c.addTrauma(1);
    c.update(0.016);
    expect(c.offset.x).toBe(0);
    expect(c.offset.y).toBe(0);
    expect(c.traumaLevel).toBe(0);
  });
});

describe('hit-stop', () => {
  it('table values and local holds', () => {
    const h = new HitStop();
    expect(h.resolve('normal', 0).local).toBeCloseTo(0.033);
    expect(h.resolve('heavy', 10).local).toBeCloseTo(0.06);
  });
  it('global freezes never exceed 12% of any second', () => {
    const h = new HitStop();
    let granted = 0;
    for (let i = 0; i < 100; i++) granted += h.resolve('phase', i * 0.01).global; // hammer it for 1 second
    expect(granted).toBeLessThanOrEqual(HITSTOP_CAP_SHARE + 1e-9);
    // and in every sliding one-second window
    const h2 = new HitStop();
    const log: [number, number][] = [];
    for (let i = 0; i < 400; i++) {
      const now = i * 0.02;
      const g = h2.resolve(i % 2 ? 'heavy' : 'phase', now).global;
      if (g > 0) log.push([now, g]);
    }
    for (const [t0] of log) {
      const sum = log.filter(([t]) => t >= t0 && t < t0 + 1).reduce((a, [, g]) => a + g, 0);
      expect(sum).toBeLessThanOrEqual(HITSTOP_CAP_SHARE + 1e-9);
    }
  });
  it('reduced motion: local <= 0.033, no global', () => {
    const h = new HitStop();
    h.reduced = true;
    const r = h.resolve('phase', 0);
    expect(r.local).toBeLessThanOrEqual(0.033);
    expect(r.global).toBe(0);
  });
});

describe('particles', () => {
  it('caps at 600 and reuses dead slots', () => {
    const p = new ParticlePool();
    expect(p.cap).toBe(PARTICLE_CAP);
    for (let i = 0; i < 20; i++) p.emit({ ...SPARK, count: 100, x: 0, y: 0 });
    expect(p.count).toBe(600);
    p.update(5); // all dead
    expect(p.count).toBe(0);
    expect(p.emit({ ...SPARK, count: 50, x: 0, y: 0 })).toBe(50);
    expect(p.count).toBe(50);
  });
  it('reduced motion scales counts by 0.4', () => {
    const p = new ParticlePool();
    p.reduced = true;
    expect(p.emit({ ...SPARK, count: 100, x: 0, y: 0 })).toBe(40);
  });
  it('is deterministic for a seed', () => {
    const a = new ParticlePool(50, 7), b = new ParticlePool(50, 7);
    a.emit({ ...SPARK, x: 1, y: 2 }); b.emit({ ...SPARK, x: 1, y: 2 });
    a.update(0.1); b.update(0.1);
    expect(a.count).toBe(b.count);
  });
});

describe('pixel font', () => {
  it('covers digits, A-Z and symbols in both sizes', () => {
    for (const ch of CHARSET) {
      for (const size of [3, 5] as const) {
        const g = glyph(ch, size);
        expect(g.w).toBe(size === 3 ? 3 : 5);
        expect(g.h).toBe(size === 3 ? 5 : 7);
      }
    }
    for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.,!?:-+%/x\' ') expect(CHARSET.includes(ch)).toBe(true);
  });
  it('glyphs for different characters differ; width is 4px per 3x5 char', () => {
    expect(Array.from(glyph('A', 3).rows)).not.toEqual(Array.from(glyph('B', 3).rows));
    expect(textWidth('ABC', 3)).toBe(11);
  });
});

describe('post pass', () => {
  it('thresholds alpha at 0.5 and adds a 1 px ink outline outside the shape', () => {
    const w = 5, h = 5;
    const d = new Uint8ClampedArray(w * h * 4);
    const put = (x: number, y: number, a: number): void => { const o = (y * w + x) * 4; d[o] = 200; d[o + 1] = 100; d[o + 2] = 50; d[o + 3] = a; };
    put(2, 2, 200); put(1, 2, 100); // opaque, below threshold
    thresholdOutline(d, w, h, { ink: [1, 2, 3] });
    const a = (x: number, y: number): number => d[(y * w + x) * 4 + 3];
    expect(a(2, 2)).toBe(255);
    expect(d[(2 * w + 1) * 4]).toBe(1); // (1,2) became ink, not art
    expect(a(2, 1)).toBe(255); expect(a(2, 3)).toBe(255); expect(a(3, 2)).toBe(255);
    expect(a(0, 0)).toBe(0);
    expect(d[(2 * w + 2) * 4]).toBe(200); // art colour preserved
  });
  it('rim colour tints only the lit edge', () => {
    const w = 4, h = 1;
    const d = new Uint8ClampedArray(w * h * 4);
    for (let x = 1; x <= 2; x++) { const o = x * 4; d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 255; }
    thresholdOutline(d, w, h, { rim: { color: [255, 255, 255], side: 1, strength: 1 } });
    expect(d[2 * 4]).toBe(255); // right edge lit
    expect(d[1 * 4]).toBe(0);
  });
});
