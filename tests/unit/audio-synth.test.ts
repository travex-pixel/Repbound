import { describe, expect, it } from 'vitest';
import { renderSfx, SFX_NAMES, SFX_SAMPLE_RATE } from '../../src/audio/synth';

describe('synthesised sounds', () => {
  it('has the 28 REPBOUND sounds at 22,050 Hz', () => {
    expect(SFX_NAMES.length).toBe(28);
    expect(SFX_SAMPLE_RATE).toBe(22050);
  });

  for (const name of SFX_NAMES) {
    it(`${name} renders finite, audible, normalised PCM of plausible length`, () => {
      const s = renderSfx(name);
      expect(s).toBeInstanceOf(Float32Array);
      const seconds = s.length / SFX_SAMPLE_RATE;
      expect(seconds).toBeGreaterThanOrEqual(0.03);
      expect(seconds).toBeLessThanOrEqual(12);
      let peak = 0;
      let sq = 0;
      let bad = 0;
      for (let i = 0; i < s.length; i++) {
        const v = s[i] as number;
        if (!Number.isFinite(v)) bad++;
        peak = Math.max(peak, Math.abs(v));
        sq += v * v;
      }
      expect(bad).toBe(0);
      expect(peak).toBeLessThanOrEqual(1.0);
      expect(Math.sqrt(sq / s.length)).toBeGreaterThan(0.001);
    });
  }

  it('hearth_loop is 8 to 12 seconds with a continuous seam', () => {
    const s = renderSfx('hearth_loop');
    const seconds = s.length / SFX_SAMPLE_RATE;
    expect(seconds).toBeGreaterThanOrEqual(8);
    expect(seconds).toBeLessThanOrEqual(12);
    const first = s[0] as number;
    const last = s[s.length - 1] as number;
    expect(Math.abs(first - last)).toBeLessThan(0.05);
  });

  it('rendering is deterministic: the same name gives identical samples', () => {
    for (const name of ['crit', 'boss_slam', 'hearth_loop'] as const) {
      const a = renderSfx(name);
      const b = renderSfx(name);
      expect(a.length).toBe(b.length);
      let same = true;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { same = false; break; }
      expect(same).toBe(true);
    }
  });
});
