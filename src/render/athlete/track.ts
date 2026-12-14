import type { TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';
import { footwear } from './kit';

const ink = '#15172b',
  navy = '#252841',
  ash = '#47516b',
  milk = '#fff6e3',
  fog = '#a7adc0',
  gold = '#ffcf7f';

export const bottoms = [
  [ash, navy, ink],
  ['#fff0d9', '#ddceb6', '#988679'],
  ['#7c9687', '#425e58', '#2a4146'],
  ['#c8988d', '#835956', '#573e46'],
  ['#69647a', '#343344', '#1d1c2a'],
  ['#d29aa4', '#a56778', '#6c404e'],
  ['#c5d9b0', '#859e80', '#4a635d'],
  ['#fffefa', '#f4f0e8', '#a3aaba'],
  ['#bbcafd', '#7b96cd', '#47527b'],
  ['#bf7082', '#763348', '#451f3b'],
  ['#78768a', '#474452', '#232334'],
  ['#f6b19f', '#ce6257', '#893846'],
];

// The heel is the contact point used in standing, locomotion and floor work.
export function sneaker(
  ctx: Brush,
  w: TrainingWear,
  density: number,
  x: number,
  y: number,
  kx: number,
  ky: number,
  c: string,
  sign = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sign, 1);
  const { poly: p, rect: r } = paintTools(ctx, density);
  p(ink, -3.6, -1, -1, -0.33, 2, -2, 4, 0.66, 8, 2.66, 9, 4.66, 7, 6.66, -3, 6.66, -4, 5);
  p(milk, -3, 0, 0, 1, 2, -1, 4, 1.66, 7.66, 3.33, 8, 4.33, 6, 5, -3, 4.66);
  p(fog, -3, 1, -1, 3, 3, 4, 7, 3.66, 6, 5, -3, 5);
  p(c, -3, 0, -1, 1, 2, -0.66, 4, 2, 6, 3, 3, 3, -0.66, 2, -1, 4, -3, 4);
  p(ink, -1, 1, 1, 0.66, 0, 1.66, 3, 3, 0, 3);
  for (let i = 0; i < 3; i++) r(milk, 1 + i, 0.66 + i * 0.66, 1.66, 0.33);
  p(milk, -3.33, 4, 1, 4, 4, 4.66, 8, 4, 6.66, 5.66, 3, 6, -3, 5.66);
  r(c, -2, 4.66, 2.33, 0.66);
  r(fog, 3, 5, 3, 0.33);
  footwear(ctx, w, 0, 0, (kx - x) * sign, ky - y, c);
  if (!w.trainers && (w.shoeStyle ?? 0) >= 3) {
    const relay = w.shoeStyle === 5,
      high = w.shoeStyle === 4;
    const rim = relay ? '#ffc14a' : high ? '#fa84cb' : '#77ffe3';
    const body = relay ? '#9a411d' : high ? '#8147a7' : navy;
    if (high) {
      r(ink, -4, -5, 8, 8);
      r(body, -3, -4, 6, 6);
      r(rim, -3, -3, 6, 1);
      r(milk, 0, -2, 3, 1);
    }
    p(ink, -5, 0, -1, 1, 2, -2, 6, 2, 10, 3, 10, 6, 7, 7, -4, 7);
    p(body, -4, 1, 0, 2, 2, -1, 5, 2, 9, 4, 6, 6, -4, 5);
    p(rim, -4, 2, 0, 4, 3, 2, 6, 3, 2, 3, 0, 5, -4, 4);
    p(milk, -4, 5, 2, 5, 9, 4, 8, 6, -4, 6);
    r(c, -4, 5, 4, 1);
    r(rim, 4, 5, 4, 1);
    if (relay) {
      p(ink, -7, -4, -1, 0, 1, 3, -4, 3);
      p(rim, -6, -3, 0, 1, -1, 3, -4, 2);
      r(milk, -5, 0, 3, 1);
    }
    for (let j = 0; j < 3; j++) r(milk, j + 1, j * 0.72, 2, 0.5);
  }
  ctx.restore();
}

export function tailoring(
  ctx: Brush,
  w: TrainingWear,
  density: number,
  x: number,
  hip: number,
  waist: number,
  skin: string[],
  fabric: string[],
  rear: boolean,
  phase: number
) {
  const { poly: p, rect: r } = paintTools(ctx, density);
  const [light, base, shade] = skin,
    [shine, color, seam] = fabric;
  const { cut } = w;
  const loose = cut === 'loose' || cut === 'hood';
  if (cut === 'asymmetric') {
    p(base, -x + 1, 32, -6, 29, -3, 28, 2, 29, 6, 29, 4, 38, -x + 1, 38);
    p(shade, -x + 1, 33, -x + 4, 36, 3, 34, 0, 40, -x, 40);
    p(light, -6, 31, -2, 32, -4, 32.66);
    p(color, -x, 39, -5, 37, 1, 34, 6, 28, x - 1, 31, x, 40, 6, 43, -x + 1, 43);
    p(shine, -x, 39, -5, 37, 1, 34, 6, 28, 7, 29, 1, 35, -5, 38);
    p(seam, -x, 40, -5, 42, 0, 41, 5, 42, x, 39, x - 2, 43, -x + 1, 43);
    p(shine, 2, 37, 7, 33, 8, 34, 6, 36);
    r(milk, 5, 39, 2.33, 0.66);
  }
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    if (loose) {
      const h = 58 + d * phase;
      p(ink, 0, 35, x, 32, x + 1, 41, hip + 1, 50, hip + 2, h, 5, 60, 0, 60);
      p(color, 0, 36, x - 1, 32, x, 40, hip, 49, hip + 1, h - 1, 4, 59, 0, 59);
      p(
        seam,
        x - 2,
        37,
        x,
        42,
        hip - 1,
        51,
        hip + 1,
        h - 1,
        0,
        59,
        7,
        56,
        2,
        56,
        hip - 3,
        53,
        5,
        53,
        hip - 3,
        48
      );
      p(shine, hip - 2, 48, hip, 46, hip - 1, 50, 2, 54);
      p(seam, x - 1, 41, x - 3, 44, 2, 47, x - 5, 44);
      if (d === 1) r(milk, 4, 38, 4, 0.66);
    }
    if (cut === 'zip' || cut === 'compression') {
      p(color, 0, 32, 5, 28, x, 32, x - 1, 38, 0, 37);
      p(seam, 0, 33, 4, 29, 5, 30, 2, 35, 0, 35);
      p(milk, 4, 29, x - 1, 31, x + 1, 35, x - 1, 32, 4, 30);
      p(shine, x - 2, 33, x, 36, x - 2, 42, waist - 1, 47, x - 1, 39);
    }
    if (cut === 'zip') {
      p(ink, 0, 33, 5, 25, 6, 29, 4, 33, 0, 36);
      p(color, 0, 33, 4.33, 26.66, 5, 29, 3, 32, 0, 35);
      p(shine, 0, 33, 4, 27, 4, 28, 0, 34);
    }
    if (cut === 'hood') {
      p(ink, 0, 33, 4, 25, 10, 26, x, 30, 7, 36, 0, 38);
      p(seam, 0, 33, 4, 26, 10, 27, x - 1, 30, 5, 36, 0, 37);
      p(color, 0, 35, 7, 27, 10, 28, 6, 33);
      p(shine, 3, 34, 9, 27, 10, 28, 6, 32);
      if (!rear) {
        r(milk, 3, 34, 0.66, 8 + d);
        r(ink, 3, 42 + d, 0.66, 2);
        p(seam, 0, 49, 4, 48, 8, 54, 6, 56, 0, 56);
        p(color, 0, 50, 4, 49, 7, 55, 0, 55);
      }
    }
    if (w.chain && !rear) {
      p(ink, 5, 29, 4, 33, 0, 38, 0, 37, 3, 33);
      p(gold, 5, 28.66, 4, 32.66, 0, 37.66, 0, 36.66, 3.33, 32.66);
      r(milk, 0, 37, 1, 2);
    }
    if (w.towel) {
      const end = 47 + 3 * d + d * phase;
      p(ink, 3, 28, 6, 25, 10, 29, 8, 36, 10, end, 4, end + 1, 4, 32);
      p(fog, 4, 28, 6, 26, 9, 29, 7, 36, 9, end - 1, 5, end, 5, 32);
      p(milk, 5, 28, 6, 26, 8, 29, 6, 34, 8, end - 2, 5, end, 5, 34);
      r(ash, 5, end - 3, 4, 0.66);
    }
    ctx.restore();
  }
  if (cut === 'zip' && !rear) {
    r(ink, -0.66, 33, 1.33, 10);
    r(shine, 0, 33, 0.33, 9);
    r(milk, -0.66, 34, 1.33, 2);
  }
  if (w.bag) {
    const b = -hip;
    p(ink, 7, 29, 10, 30, b, 56, b - 4, 55);
    p(ash, 8, 29, 9, 30, b, 55, b - 3, 55);
    p(ink, b - 6, 51, b + 6, 53, b + 9, 57, b + 7, 66, b - 9, 64, b - 10, 56);
    p(navy, b - 6, 52, b + 6, 54, b + 8, 57, b + 6, 65, b - 8, 63, b - 9, 56);
    p(ash, b - 6, 52, b + 6, 54, b + 7, 57, b - 5, 56, b - 9, 60, b - 9, 56);
    p(ink, b - 6, 57, b + 4, 58, b + 3, 64, b - 7, 62);
    r(color, b - 5, 58, 8, 0.66);
    r(milk, b, 60, 2, 0.66);
    r(fog, b + 5, 56, 0.66, 6);
  }
}

// Swept silhouette in the local bone basis. Taper into the joint independently
// of rotation, so the same cloth seam follows a bent arm or a straight leg.
type Point = [number, number];
export function segment(
  ctx: Brush,
  density: number,
  from: Point,
  to: Point,
  width: number,
  end: number,
  palette: string[],
  outline: boolean
) {
  const [highlight, body, shadow] = palette;
  const { poly: p } = paintTools(ctx, density);
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    length = Math.max(1, Math.hypot(dx, dy));
  const at = (u: number, v: number): Point => [
    from[0] + u * dx + (v * dy) / length,
    from[1] + u * dy - (v * dx) / length,
  ];
  const radius = width / 2 + (outline ? 0.85 : 0),
    tip = end / 2 + (outline ? 0.85 : 0);
  const over = (outline ? 1.25 : 0.5) / length;
  p(
    outline ? ink : body,
    ...at(-over, -radius * 0.8),
    ...at(0.35, -radius),
    ...at(0.84, -tip),
    ...at(1 + over, -tip * 0.8),
    ...at(1 + over, tip * 0.8),
    ...at(0.85, tip),
    ...at(0.36, radius),
    ...at(-over, radius * 0.8)
  );
  if (outline) return;
  p(
    shadow,
    ...at(0, -radius * 0.8),
    ...at(0.34, -radius * 0.98),
    ...at(0.9, -tip),
    ...at(0.67, -tip * 0.35),
    ...at(0.33, -radius * 0.55)
  );
  p(
    highlight,
    ...at(0.08, radius * 0.4),
    ...at(0.34, radius * 0.85),
    ...at(0.8, tip * 0.64),
    ...at(0.42, radius * 0.24)
  );
}
