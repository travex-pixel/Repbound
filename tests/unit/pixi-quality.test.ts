import { describe, expect, it } from 'vitest';
import { AdaptiveQuality, AUTO, QUALITY, internalSize } from '../../src/render/pixi/quality';

const feed = (q: AdaptiveQuality, ms: number, windows: number) => {
  let last = null;
  for (let i = 0; i < AUTO.window * windows; i++) last = q.sample(ms) ?? last;
  return last;
};

describe('quality presets', () => {
  it('fixed presets never change', () => {
    const q = new AdaptiveQuality('balanced');
    expect(feed(q, 80, 10)).toBeNull();
    expect(q.current.id).toBe('balanced');
  });

  it('auto drops a level after consecutive slow windows, then to performance (30 fps)', () => {
    const q = new AdaptiveQuality('auto');
    feed(q, 16.7, 4);
    expect(q.current.id).toBe('high');
    feed(q, 30, AUTO.slowWindowsToDrop);
    expect(q.current.id).toBe('balanced');
    feed(q, 30, AUTO.slowWindowsToDrop);
    expect(q.current).toEqual(QUALITY.performance);
    expect(q.current.maxFps).toBe(30);
  });

  it('auto climbs back only after a long fast run and never above the start level', () => {
    const q = new AdaptiveQuality('auto');
    feed(q, 30, AUTO.slowWindowsToDrop);
    expect(q.current.id).toBe('balanced');
    feed(q, 5, AUTO.fastWindowsToRaise - 1);
    expect(q.current.id).toBe('balanced');
    feed(q, 5, 1);
    expect(q.current.id).toBe('high');
    feed(q, 1, 50);
    expect(q.current.id).toBe('high');
  });

  it('a single slow window (a GC pause) does not drop quality', () => {
    const q = new AdaptiveQuality('auto');
    feed(q, 40, 1);
    feed(q, 16, 1);
    feed(q, 40, 1);
    expect(q.current.id).toBe('high');
  });

  it('internal size is CSS/S and independent of device pixel ratio', () => {
    expect(internalSize(390, 844)).toEqual({ w: 195, h: 422, s: 2 });
    expect(internalSize(768, 1024)).toEqual({ w: 256, h: 341, s: 3 });
    expect(internalSize(1440, 900)).toEqual({ w: 360, h: 225, s: 4 });
  });
});
