import type { TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';
import { segment } from './track';

const ink = '#15182d',
  milk = '#fff8e6',
  apricot = '#fe844e',
  sea = '#3cf1c8',
  gold = '#ffc463';

// The seams use the live rib cage, waist and hip anchors. Keep the two
// legs separate for split shorts, with one overlapping panel for the skort.
export function coast(
  g: Brush,
  w: TrainingWear,
  density: number,
  x: number,
  waist: number,
  hip: number,
  outer: number,
  fabric: string[],
  pants: string[],
  rear: boolean,
  sway: number,
  spread: number
) {
  const { rect: r, poly: p } = paintTools(g, density);
  const [shine, body, seam] = fabric,
    [panel, base, fold] = pants;
  const { hem, cut } = w;
  const edge = Math.max(hip + 1, outer, spread + 4);
  const piping = w.color === 10 ? ink : milk;
  function mirror(draw: () => void) {
    for (const dir of [-1, 1]) {
      g.save();
      g.scale(dir, 1);
      draw();
      g.restore();
    }
  }
  if (hem === 'wrap') {
    const e = edge + 2;
    p(ink, -waist - 1, 50, waist + 1, 50, e, 69, 0, 72, -e, 69);
    p(base, -waist, 51, waist, 51, e - 1, 68, 0, 71, 1 - e, 68);
    p(fold, -e + 1, 68, -hip + 2, 56, hip - 1, 56, 3, 66, 0, 71);
    for (let i = -3; i <= 3; i++) {
      const t = (i * e) / 4 + sway;
      p(panel, (i * waist) / 4, 54, t - 2, 69 - Math.abs(i), t + 1, 70 - Math.abs(i));
    }
    if (!rear) {
      p(fold, -hip, 56, hip, 54, 4, 66, -e + 1, 69);
      p(base, -hip + 1, 54, hip, 54, 3, 65, -e + 1, 68);
      p(panel, -hip + 1, 54, hip, 54, 4, 56, -hip + 2, 57);
      p(body, -e + 2, 66, 3, 63, hip - 1, 54, 4, 64, -e + 2, 67);
      r(ink, waist - 2, 53, 3, 2);
      r(gold, waist - 1.5, 53.5, 2, 1);
    }
    r(fold, -waist, 52, 2 * waist, 0.66);
  }
  if (hem === 'mesh' || hem === 'split') {
    const stripe = cut === 'courtline' ? '#3964bb' : apricot;
    const long = hem === 'mesh',
      y = long ? 74 : 68,
      e = edge + (long ? 2 : 0);
    mirror(() => {
      p(ink, 0, 53, hip, 53, e + 1, y - 1, 2, y + 2, 0, 66);
      p(base, 0, 54, hip - 1, 54, e, y - 2, 2, y + 1, 0, 65);
      p(fold, 0, 60, 5, 65, 10, 64, 4, 67, 2, y, 0, 65);
      p(panel, hip - 4, 56, hip - 2, 55, e - 3, y - 4, hip - 4, 63, 5, 60);
      p(long ? stripe : cut === 'speed' ? sea : milk, hip - 1, 55, e, y - 2, e - 3, y - 4, hip - 3, 56);
      p(milk, e - 1, y - 3, 2, y, 2, y + 1, e, y - 2);
      if (long) {
        p(stripe, e - 1, y - 5, 3, y - 2, 3, y - 1, e - 1, y - 4);
        p(ink, hip - 2, 57, e - 2, 67, e - 4, 65);
      }
      r(fold, 0, 54, hip - 1, 2);
    });
    if (!rear) {
      r(milk, -1.5, 54, 3, 1);
      p(milk, 0, 55, 0.66, 55, 2, 60, 1, 60);
      r(milk, -1, 55, 0.66, 4);
    }
  }

  const rib = waist + (x - waist) * 0.46;
  if (cut === 'halo' || cut === 'surf') {
    const zip = cut === 'surf',
      trim = zip ? ink : piping;
    mirror(() => {
      p(body, 0, zip || rear ? 30 : 36, 5, 29, x - 1, 31, x, 40, rib, 45, 0, 46);
      p(seam, 0, 43, 6, 42, x, 38, rib, 45, 0, 46);
      p(trim, 0, 44, rib, 43, rib, 44, 0, 45);
      if (zip) {
        p(ink, 0, 31, 4, 26, 7, 29, x, 32, x, 40, rib, 44, 3, 43, 1, 38);
        p(body, 2, 32, 5, 28, x - 1, 31, 6, 33, 3, 38);
        p(milk, 3, 38, 6, 33, x, 31, x, 32, 7, 34);
        p(sea, 2, 43, x, 37, x, 39, rib, 42);
      } else {
        p(shine, 0, 37, 4, 35, 6, 30, 8, 30, 6, 36, 2, 38);
        p(trim, 0, 36, 4, 34, 6, 29, 7, 29, 5, 35, 0, 37);
        p(seam, x - 2, 33, x, 39, 6, 42, x - 2, 39);
        p(shine, 0, 39, 4, 38, 7, 38, 4, 39);
        if (rear) p(seam, 0, 31, 7, 32, x - 2, 35, 6, 34, 0, 33);
      }
    });
    if (zip && !rear) {
      r(milk, -0.5, 31, 1, 13);
      r(gold, -1, 31, 2, 3);
    } else {
      r(ink, -1.5, 36, 3, 2.7);
      r(gold, -1.25, 36.25, 2.5, 2.1);
      r(milk, -1, 36.33, 1, 0.66);
    }
  }
  // Four coordinated cuts share the existing skeleton, textile palette
  // and lower-body anchors. All are independently mixable in Tops.
  if (cut === 'studio') {
    const contrast = w.color === 11 ? '#832e50' : seam;
    mirror(() => {
      p(contrast, 0, 41, x - 2, 38, x - 1, 40, waist, 45, 0, 46);
      p(body, 0, 42, x - 3, 39, waist, 43, 0, 45);
      p(milk, 0, 44, waist, 42, waist, 43, 0, 45);
      p(milk, 0, 35, 5, 31, 6, 28, 7.5, 29, 6, 32, 0, 36.5);
      p(shine, 2, 38, x - 3, 35, x - 2, 36, 6, 38);
      if (rear) {
        p(contrast, 6, 29, 8, 29, -4, 42, -6, 42);
        p(milk, 6, 29, 7, 29, -5, 42, -6, 42);
      }
    });
    r(milk,-1,42,2,1);
  }
  if (cut === 'contour') {
    mirror(() => {
      p(seam, 0, 33, 4, 26, 7, 28, 6, 32, 0, 36);
      p(body, 0, 33, 4, 27, 6, 28, 5, 31, 0, 35);
      p(shine, 1, 32, 4, 27, 6, 28, 4, 28);
      p(seam, x-2, 32, x-4, 38, waist-3, 46, waist, 53, waist-1.5, 53, waist-4, 46, x-5, 38);
      p(shine, x-4, 39, waist-4, 46, waist-1, 53, waist-2, 53, waist-5, 46);
      p(seam, 0, 53, waist, 51, waist, 52, 0, 54);
      if (rear) p(milk, 0, 37, x-2, 33, x-2, 34, 0, 38);
    });
    if (!rear) {
      r(seam,-.75,33,1.5,20);
      r(milk,0,33,.5,20);
      r(ink,-1,33,2,3);
      r(milk,-.5,33,1,1.5);
    } else {
      p(ink, -1.5, 32, 0, 30.5, 1.5, 32, 0, 33.5);
    }
  }
  if (cut === 'speed') {
    const lime='#d7ff46';
    mirror(() => {
      p(seam, x-2, 31, x, 40, waist, 50, waist-3, 49, x-3, 39);
      p(lime, x-3, 31, x-1, 32, x, 40, x-2, 37);
      p(shine, 0, 35, 6, 29, 7, 29, 0, 36);
    });
    if (!rear) {
      p(lime,-x+1,39,-2,40,x-2,34,x-1,38,1,43,-waist,45);
      p(sea,-waist,46,3,43,x-2,40,1,46,-waist,48);
      r(milk,-7,36,3,1);
      r(milk,-5,35,1,3);
    } else {
      for(let i=0;i<3;i++) p(i===2?sea:lime,-4,34+3*i,4,34+3*i,0,36+3*i);
    }
  }
  if (cut === 'courtline') {
    mirror(() => {
      p(ink, 0,35, 5,29, 8,29, 0,38);
      p(milk, 0,36, 6,29, 7,29, 0,37);
      p(ink,x-3,30,x-1,31,x,40,waist,47,hip-1,55,waist-2,54,x-3,40);
      p(milk,x-2,31,x-1,32,x-1,40,waist-1,46,waist-1,42);
      r(ink,0,53,waist,2);
      r(milk,0,53,waist,.75);
    });
    // Original outlined block numerals with a larger print on the back.
    const unit=rear?1.75:1.25;
    for(const [row,pattern] of ['1110111','1010001','1010111','1010100','1110111'].entries()){
      for (const [col,bit] of [...pattern].entries()){
        if(bit==='0') continue;
        const left=(col-3.5)*unit,top=39+row*unit;
        r(ink,left+.5,top+.5,unit,unit);
        r(milk,left,top,unit,unit);
      }
    }
    r(ink,-3,49,6,1);
    r(milk,-2,49,4,.5);
  }
  if (cut === 'varsity') {
    const e = Math.max(hip + 1, x - 1);
    mirror(() => {
      p(ink, 0, 35, 6, 28, x, 30, x + 1, 41, e, 57, 0, 59);
      p(body, 0, 36, 6, 29, x - 1, 30, x, 41, e - 1, 56, 0, 58);
      p(apricot, 0, 35, 6, 28, 8, 29, 0, 37);
      p(milk, 0, 37, 8, 29, 8, 30, 0, 38);
      p(seam, x - 3, 35, x, 40, e - 1, 56, 4, 57, e - 4, 53);
      p(apricot, x - 1, 31, x, 40, e - 1, 54, e - 3, 52, x - 2, 38, x - 3, 31);
      p(milk, x - 2, 32, x - 2, 39, e - 2, 48, e - 3, 48, x - 3, 38);
      p(shine, 1, 54, e - 5, 51, 4, 54);
    });
    // Original stitched double zero, wider back print.
    const d = rear ? 1.85 : 1.4;
    for (const left of [-3.5, 0.5]) {
      const px = left * d;
      r(apricot, px + 0.6, 40, 3 * d, 5 * d);
      r(milk, px, 39, 3 * d, 5 * d);
      r(ink, px + d, 39 + d, d, 3 * d);
    }
    r(milk, -e + 2, 54, 4, 1.5);
    r(apricot, -e + 3, 54, 1, 1.5);
  }
  if (cut === 'flight') {
    mirror(() => {
      p(body, 0, 32, 5, 28, x, 31, x - 1, 42, hip - 1, 54, 0, 54);
      p(ink, 0, 32, 5, 27, 8, 30, 5, 30, 0, 34);
      p(sea, 0, 34, 5, 30, 0, 35);
      p(ink, x - 3, 31, x, 32, x - 1, 42, hip, 54, hip - 3, 54, x - 3, 41);
      p(seam, 0, 53, hip - 3, 48, hip - 3, 50);
    });
    for (let i = 0; i < 4; i++) {
      const a = -x + 2 + i * 3;
      p(i === 0 ? sea : ink, a, 50 - i, a + 2, 41 - i, x - 2, 34 + i, a + 4, 42 - i);
    }
    r(sea, -x + 2, 37, 4, 1.4);
  }
  if (cut === 'racer') {
    mirror(() => {
      p(body, 4, 29, 7, 28, x, 35, x, 41, 0, 43, 0, 34);
      p(seam, 0, 38, x, 34, x, 42, 0, 44);
      p(shine, 0, 39, x, 35, x, 36, 0, 40);
      p(milk, 4, 29, 6, 28, x, 35, x - 1, 36);
      p(milk, 0, 42, x, 40, x, 42, 0, 44);
      if (rear) p(seam, 6, 28, 8, 30, -5, 39, -6, 38);
    });
    r(milk, -1, 37, 2, 3);
  }
  if (cut === 'sash') {
    p(ink, -x, 35, x, 43, waist, 52, -x, 39);
    p(sea, -x, 32, x, 42, x, 46, -x, 36);
    p(shine, -x, 37, x - 1, 47, waist, 49, -x, 39);
    for (let i = 0; i < 3; i++)
      p(milk, x - 8 + i * 2, 34, x - 6 + i * 2, 33, x - 7 + i * 2, 37, x - 9 + i * 2, 38);
    r(sea, -waist, 52, waist * 2, 1);
  }
  if (w.pearls) {
    for (let j = -4; j <= 4; j++) {
      const y = (rear ? 28 : 31) - Math.abs(j) ** 2 * 0.14;
      r(ink, 1.35 * j - 1, y, 2, 2);
      r(j === 0 ? gold : milk, 1.35 * j - 0.55, y, 1.2, j ? 1.3 : 2.6);
    }
  }
  if (w.pendant && !rear) {
    mirror(() => {
      p(ink, 5, 28, 5, 31, 0, 35, 0, 34, 4, 30);
      p(gold, 4, 28, 5, 29, 4, 31, 0, 34, 0, 33, 3.5, 30);
    });
    p(gold, 0, 32, 1, 34, 3, 35, 1, 36, 0, 38, -1, 36, -3, 35, -1, 34);
    r(milk, -0.5, 34, 1, 2);
  }
  if (w.sling) {
    g.save();
    if (rear) g.scale(-1, 1);
    p(ink, -x, 30, 4 - x, 29, hip + 1, 51, hip - 1, 54);
    p('#625968', -x + 1, 30, 3 - x, 30, hip, 51, hip - 1, 52);
    p(milk, -x + 2, 30, 3 - x, 30, 0, 40);
    const k = rear ? 38 : 41;
    const bag = w.color === 7 ? '#6f7f86' : '#945335';
    p(ink, -6, k, -2, k - 4, 11, k + 2, 10, k + 8, 6, k + 10, -7, k + 4);
    p(bag, -5, k, -2, k - 3, 10, k + 3, 8, k + 8, 5, k + 9, -6, k + 3);
    p(ink, -5, k, -1, k - 2, 9, k + 3, 7, k + 6, 2, k + 6, -6, k + 3);
    p('#48404d', -5, k, -1, k - 1, 7, k + 3, 4, k + 4);
    r(gold, 6, k + 3, 1.66, 2.6);
    r(milk, -2, k + 1, 3, 0.66);
    g.restore();
  }
}

type Point = [number, number];
export function sleeve(g: Brush, density: number, e: Point, w: Point, width: number) {
  const at = (t: number): Point => [e[0] + (w[0] - e[0]) * t, e[1] + (w[1] - e[1]) * t];
  const fabric = ['#fffcef', '#e2e6ee', '#9096b1'];
  segment(g, density, e, at(0.94), width + 1, 5, fabric, true);
  segment(g, density, e, at(0.94), width + 1, 5, fabric, false);
  segment(g, density, at(0.12), at(0.2), width, width, [ink, ink, ink], false);
}
