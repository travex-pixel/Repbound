import { describe, expect, it } from 'vitest';
import { DOCK_FLOOR_GAP, dockedFloorY, frameOffset } from '../../src/render/pixi/framing';

// Mirror of the dock in src/styles/app.css: 46dvh (50dvh at ≤ 700 px) above a 64 px nav and the safe area.
const dockTop = (cssH: number, inset: number) => cssH - 64 - inset - (cssH <= 700 ? 0.5 : 0.46) * cssH;

describe('docked framing', () => {
  for (const [w, h] of [[360, 800], [390, 844], [430, 932], [375, 667], [768, 1024]] as const) {
    for (const inset of [0, 34]) {
      it(`${w}x${h} inset ${inset}: the floor sits just above the dock`, () => {
        const scale = w < 600 ? 2 : 3;
        const ih = Math.floor(h / scale);
        const floorCss = dockedFloorY(ih, scale, inset) * scale;
        const top = dockTop(ih * scale, inset);
        expect(floorCss).toBeLessThanOrEqual(top - DOCK_FLOOR_GAP);
        expect(floorCss).toBeGreaterThan(top - DOCK_FLOOR_GAP - scale - 1);
      });
    }
  }
  it('never pushes the world down, and full framing is untouched', () => {
    expect(frameOffset('docked', 10, 422, 2)).toBe(0);
    expect(frameOffset('full', 400, 422, 2)).toBe(0);
    expect(frameOffset('docked', 330, 422, 2)).toBeLessThan(0);
  });
});
