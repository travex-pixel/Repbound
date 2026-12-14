import type { GrowthStyle, TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';

// Only the illustration changes. These factors never enter a workout or its ledger.
export const shape: Record<GrowthStyle, { width: number; contour: number; lines: number }> = {
  Natural: { width: 0, contour: 0, lines: 0.46 },
  Toned: { width: 0.24, contour: 0.18, lines: 1.55 },
  Athletic: { width: 1, contour: 1, lines: 1 },
  Muscular: { width: 1.22, contour: 1.3, lines: 1.35 },
  Powerful: { width: 1.55, contour: 1.2, lines: 0.77 },
};
const ink = '#16182a',
  ivory = '#fff6db',
  gold = '#efb769';

export function hemDetail(
  g: Brush,
  w: TrainingWear,
  density: number,
  foot: number,
  knee: number,
  pants: string[]
) {
  const { rect: r, poly: p } = paintTools(g, density);
  const [shine, body, shadow] = pants;
  if (w.hem === 'flare' || w.hem === 'track') {
    const width = w.hem === 'track' ? 6 : 7;
    const outside = foot + width,
      inside = foot - width + 0.75;
    p(ink, knee - 4, 78, knee + 4, 78, outside - 1, 92, outside, 100, inside, 100, inside + 1, 92);
    p(body, knee - 3.3, 78, knee + 3.3, 78, outside - 2, 92, outside - 1, 99, inside + 1, 99, inside + 2, 92);
    p(shadow, knee - 3, 80, knee, 85, inside + 4, 94, foot, 98, inside + 1, 99);
    p(shine, knee + 2, 80, outside - 2, 98, foot + 2, 97);
    p(shadow, foot, 93, foot + 1, 99, foot - 2, 99);
    r(shadow, inside + 1, 98, outside - inside - 2, 0.66);
    if (w.hem === 'track') {
      p(ivory, knee + 2, 78, knee + 3, 78, outside - 1, 98, outside - 2, 98);
      r(ivory, outside - 4, 94, 2, 0.66);
    }
  }
  if (w.warmers) {
    p(ink, foot - 4, 88, foot + 4, 88, foot + 3.66, 98, foot - 3.66, 98);
    p(
      ivory,
      foot - 3.33,
      88.66,
      foot + 3.33,
      88.66,
      foot + 2.66,
      94,
      foot + 3.66,
      97,
      foot + 2.66,
      98,
      foot - 3,
      98,
      foot - 3.66,
      96,
      foot - 2.66,
      94
    );
    p('#bfb4bb', foot - 3, 89, foot - 1, 90, foot - 1, 97, foot - 3, 97);
    for (let i = 0; i < 4; i++)
      p('#c7b8b3', foot - 3.25, 89 + i * 2, foot + 3.25, 90 + i * 2, foot - 3.25, 91 + i * 2);
    r(body, foot + 1, 89, 1, 2);
    r(shadow, foot - 2, 91, 1, 0.66);
  }
}

// Shapes are cut against the current shoulder, rib and hip anchors.
export function finishKit(
  g: Brush,
  w: TrainingWear,
  density: number,
  x: number,
  waist: number,
  hip: number,
  outer: number,
  skin: string[],
  fabric: string[],
  pants: string[],
  rear: boolean,
  sway: number,
  legSpread: number
) {
  const { rect: r, poly: p } = paintTools(g, density);
  const [, base, shade] = skin,
    [shine, body, seam] = fabric,
    [panel, bottom, fold] = pants;
  const { cut, hem } = w;
  if (hem === 'high' || hem === 'flare' || hem === 'pleats' || hem === 'track') {
    p(ink, -hip, 57, -waist - 1, 50, 0, 51, waist + 1, 50, hip, 57, hip, 62, -hip, 62);
    p(
      bottom,
      -hip + 0.66,
      60,
      -waist - 0.3,
      51,
      0,
      52,
      waist + 0.3,
      51,
      hip - 0.66,
      60,
      hip - 0.66,
      62,
      -hip + 0.66,
      62
    );
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      p(panel, 0, 52, waist, 51, waist, 51.66, 0, 53);
      p(fold, 0, 57, waist, 54, hip - 0.75, 57, 4, 59);
      p(bottom, 0, 58, waist, 55, hip - 1, 60, 0, 63);
      if (hem === 'track') p(ivory, hip - 2, 56, hip - 1, 56, outer - 1, 69, outer - 2, 69);
      g.restore();
    }
    r(rear ? panel : ivory, -1, 54, 2, 0.66);
  }
  if (hem === 'pleats') {
    const end = Math.max(outer + 2, hip + 4, legSpread + 5);
    p(ink, -hip, 54, hip, 54, end, 70, 0, 72, -end, 70);
    p(bottom, -hip + 0.66, 55, hip - 0.66, 55, end - 1, 69, 0, 71, 1 - end, 69);
    for (let i = -4; i <= 4; i++) {
      const root = (i * hip) / 5,
        tip = (i * end) / 5 + sway;
      const h = 70 - Math.abs(i) * 0.4;
      p(fold, root, 56, tip - 1.66, h, tip + 1, h + 0.33);
      p(panel, root + 0.33, 56, tip + 1, h + 0.33, tip + 2, h - 0.33);
    }
    p(body, 1 - end, 67, 0, 69, end - 1, 67, end - 1, 68, 0, 70, 1 - end, 68);
    r(panel, 1 - hip, 55, 2 * hip - 2, 1);
  }
  if (hem === 'liner') {
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      const end = Math.max(outer, legSpread + 3);
      p(ink, 0, 57, hip, 57, end + 1, 68, 3, 70, 0, 67);
      p(bottom, 0, 58, hip - 0.5, 58, end, 67, 3, 69, 0, 66);
      p(panel, hip - 4, 58, hip - 1, 58, end, 67, end - 3, 67);
      p(ivory, hip - 2, 58, hip - 1, 58, end, 67, 3, 69, end - 1, 66);
      p(fold, 1, 61, 6, 65, 1, 64);
      g.restore();
    }
  }
  if (cut === 'wrap' || cut === 'rib' || cut === 'shrug') {
    const rib = waist + (x - waist) * 0.46;
    // Smooth high waist and a curved underband, with separate front and back cuts.
    p(
      body,
      -x + 1,
      35,
      -x + 2,
      31,
      -7,
      29,
      -5,
      34,
      0,
      37,
      5,
      34,
      7,
      29,
      x - 2,
      31,
      x - 1,
      35,
      x,
      40,
      rib,
      45,
      0,
      46,
      -rib,
      45,
      -x,
      40
    );
    p(seam, -rib, 42, 0, 44, rib, 42, rib, 45, 0, 46, -rib, 45);
    p(shine, -rib, 43, 0, 44, rib, 43, rib, 43.66, 0, 44.66, -rib, 43.66);
    if (rear) {
      p(shade, -6, 30, 6, 30, 5, 38, 0, 41, -5, 38);
      p(base, -5, 31, 5, 31, 4, 37, 0, 39, -4, 37);
    }
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      p(seam, x - 2, 33, x, 39, rib - 1, 44, rib - 3, 43, x - 3, 39);
      p(shine, 2, 38, 6, 35, x - 2, 36, 6, 36.66);
      if (rear) {
        p(body, -6, 30, -4.5, 30, 6, 40, 4, 40);
        p(shine, -6, 30, -5.5, 30, 6, 40, 5, 40);
      }
      if (cut === 'rib') {
        p(shine, 0, 37, 5, 34, 6.66, 29, 7.5, 29, 6, 35, 0, 38);
        for (let j = 1; j < rib - 1; j += 1.6) r(seam, j, 39, 0.33, 4);
      }
      if (cut === 'shrug') {
        p(ink, 5, 27, x, 30, x + 1, 37, x - 1, 42, 7, 39, 3, 32);
        p(body, 5.33, 28, x - 1, 30, x, 36, x - 1, 41, 8, 39, 4, 32);
        p(shine, 5, 28, 8, 31, 9, 38, 6, 32);
        p(seam, 5, 32, 7, 34, 9, 39, 8, 39);
        p('#302a40', 0, 37, 5, 35, 8, 39, 7, 43, 0, 44);
        r('#53495f', 1, 40, 5, 0.66);
      }
      g.restore();
    }
    if (!rear && cut === 'wrap') {
      p(seam, -8, 29, -1, 36, 7, 40, -4, 40, -9, 33);
      p(shine, -8, 29, -2, 36, 3, 38, -2, 37, -8, 31);
      p(body, 6, 30, x - 1, 33, 3, 41, -rib, 45, -rib, 40, 1, 36);
      p(shine, 6, 29, 7, 30, 2, 36, -rib, 42, -rib, 40, 1, 36);
      p(seam, 6, 37, 1, 41, -7, 44, -6, 42);
      p(body, -rib + 1, 43, -rib - 1, 51, -rib + 1, 50, -rib + 2, 43);
      r(gold, -rib, 43, 2, 1.5);
    }
  }
  if (cut === 'tank' || cut === 'pace' || cut === 'drop' || cut === 'club') {
    const box = cut === 'drop',
      collar = cut === 'club',
      edge = box ? Math.max(hip + 2, x - 1) : hip;
    const length = box ? 60 : 55;
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      const neck = rear ? 30 : collar || box ? 32 : 35;
      p(body, 0, neck, 5, 29, x - 1, 31, x, 40, edge, 49, edge, length, 0, length + 1);
      p(seam, x - 2, 35, x, 39, edge, 51, edge, length, edge - 3, length, edge - 1, 50, x - 4, 43);
      p(seam, x - 2, 40, 6, 43, 1, 42, 6, 42);
      p(shine, 0, neck, 5, 29, 6, 29, 2, neck + 1, 0, neck + 1);
      p(seam, 0, length - 1, edge - 1, length - 3, edge, length, 0, length + 1);
      if (cut === 'pace') {
        p(ivory, 7, 30, x - 1, 31, x, 40, edge, 54, edge - 2, 53, x - 3, 36);
        p(ink, x - 3, 32, x - 2, 32, edge - 2, 52, edge - 3, 49);
        p(shine, 0, 46, x - 2, 41, edge - 2, 45, 0, 50);
      }
      if (cut === 'tank') {
        p(shine, x - 3, 31, x - 1, 31, x, 38, edge - 1, 46, x - 1, 38);
        p(seam, 0, 48, edge - 2, 44, 5, 48, 2, 49);
      }
      if (collar) {
        p(ink, 0, 32, 5, 26, 8, 31, 4, 35);
        p(ivory, 0, 32, 5, 27, 7, 31, 4, 34);
        p(ivory, 0, 42, x, 40, x, 41, 0, 43);
        p(shine, 0, 44, x, 42, x, 42.66, 0, 44.66);
      }
      if (box) {
        p(seam, 0, 54, edge - 1, 46, edge - 2, 50);
        p(shine, 0, 34, x - 1, 33, x - 2, 36, 0, 37);
        p(ink, 0, 35, x - 1, 34, x - 2, 35, 0, 36);
      }
      g.restore();
    }
    if (collar && !rear) {
      r(ink, -0.5, 32, 1, 6);
      r(ivory, 0, 34, 0.66);
      r(ivory, 0, 36, 0.66);
    }
    if (!rear) {
      p(ivory, 4, 39, 6, 37, 7, 37, 5, 39);
      p(ivory, 6, 39, 8, 37, 9, 37, 7, 39);
    }
  }
}
