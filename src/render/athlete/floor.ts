import { bumper } from './equipment';
import type { TrainingWear } from '../../core/types';
import type { proportions } from './portrait';
import { paintTools, type Brush } from './landscape';
import { stroke, disk } from './actions';
import { bottoms, sneaker, segment } from './track';
import { sleeve } from './coast';
import { wrist } from './kit';

type Point = [number, number];
const ink = '#14162a',
  rim = '#7486a1',
  ivory = '#fff1d6';

// Side elevation with shallow depth. Both grips are points on the same projected shaft.
// A controlled eccentric, a brief hold and a quicker drive back toward the shoulder.
export function pressPath(frame: number, incline: boolean) {
  const t = frame % 32;
  const ease = (n: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, n)));
  const rack = 1 - ease(t/4) + ease((t-27)/4);
  const down = ease((t - 4) / 11) - ease((t - 17) / 10);
  const x = -22 - 7*rack + down * 6,
    y = 38 + rack*1.5 + down * 17 - (incline ? 13 : 0);
  const grip = (offset: number): Point => [x + offset, y + offset * 0.32];
  return { down, grip };
}

export function floorPose(
  g: Brush,
  action: 'bench' | 'incline' | 'brace' | 'pushup',
  frame: number,
  w: TrainingWear,
  dims: ReturnType<typeof proportions>,
  skin: string[],
  kit: string[],
  shoe: string,
  head: () => void
) {
  const { rect: r, poly: p } = paintTools(g, 2);
  const [light, base, shade] = skin,
    [shine, color, trim] = kit;
  const pants = bottoms[w.trouserColor ?? 0] ?? bottoms[0];
  const { arm, forearm, thigh, calf, shoulder, waist } = dims;
  const incline = action === 'incline',
    press = incline || action === 'bench';
  const { down, grip } = pressPath(frame, incline);
  const dip = action === 'brace' ? 0.28 : down;
  const lift = incline ? 15 : 0;
  const sy = press ? 69 - lift : 68 + 18 * dip;
  const hy = press ? 71 : 80 + 11 * dip;
  const chest = 9 + Math.round((shoulder - 10) * 0.3);
  const h = 6 + Math.round(waist * 0.26);
  function tube(a: Point, b: Point, width: number, c: string) {
    const n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2));
    for (const outline of [1, 0]) {
      const radius = Math.round(width / 2) + outline;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        disk(g, outline ? ink : c, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, radius);
      }
    }
  }
  if (press) {
    // Rear upright sits behind the head. The J-hook catches the far collar.
    const hook = 35 - (incline ? 13 : 0);
    r(ink,-50,hook-9,6,109-hook);
    r(rim,-49,hook-7,2,103-hook);
    r(ink,-50,hook+2,11,4);
    r(ivory,-49,hook+2,9,1);
    r(ink,-41,hook-1,2,4);
    for (const x of [-39, 12]) {
      const support = incline && x < 0 ? 16 : 0;
      r(ink, x - 2, 82 - support, 6, 22 + support);
      r(rim, x, 84 - support, 2, 18 + support);
      r(ink, x - 9, 102, 20, 4);
      r(rim, x - 6, 102, 13);
    }
    const rise = incline ? 22 : 0;
    p(ink, -52, 78 - rise, 4, 78, 22, 78, 22, 86, 4, 86, -52, 86 - rise);
    stroke(g, rim, [-51, 80 - rise], [4, 80], 2);
    r(rim, 5, 79, 16, 2);
    stroke(g, trim, [-51, 83 - rise], [4, 83], 1);
    bumper(g, grip(-21), false);
  } else {
    r(ink, -56, 105, 124, 3);
    r('#51c5b2', -56, 104, 124, 2);
  }
  function leg(near: boolean) {
    const hip: Point = [11, hy - (near ? 0 : 4)];
    const knee: Point = press ? [near ? 35 : 31, near ? 70 : 64] : [near ? 36 : 32, hy + (99 - hy) * 0.55];
    const ankle: Point = press ? [near ? 38 : 27, near ? 99 : 96] : [near ? 58 : 53, 98];
    const bare = near ? skin : [base, shade, shade];
    const shorts = w.bottom === 'shorts';
    const hem: Point = [knee[0] - 9, knee[1]];
    const jog = w.bottom === 'trousers' ? 2 : 0;
    for (const border of [true, false]) {
      segment(
        g,
        2,
        knee,
        ankle,
        calf + jog,
        w.hem === 'flare' || w.hem === 'track' ? 10 : 4 + jog,
        shorts ? bare : pants,
        border
      );
      segment(g, 2, hip, knee, thigh + jog, calf + jog, shorts && !w.halfTights ? bare : pants, border);
      disk(g, border ? ink : shorts ? bare[1] : pants[1], ...knee, Math.floor(calf / 2) + (border ? 1 : 0));
      if (shorts && !w.halfTights) segment(g, 2, hip, hem, thigh, thigh, pants, border);
    }
    stroke(g, near ? color : rim, [hip[0], hip[1] - 3], [knee[0] - 9, knee[1] - 3], 1);
    if (w.hem === 'pleats' || w.hem === 'wrap' || w.hem === 'mesh' || w.hem === 'liner') {
      segment(g, 2, hip, hem, thigh + 1, thigh + 4, pants, false);
      stroke(g, shine, hip, hem, 1);
      if (w.hem === 'pleats') stroke(g, pants[2], [hip[0], hip[1] + 3], [hem[0], hem[1] + 5], 2);
    }
    const [x, y] = ankle;
    if (w.warmers)
      segment(
        g,
        2,
        [(knee[0] + x) / 2, (knee[1] + y) / 2],
        ankle,
        7,
        7,
        ['#fff6db', '#fff6db', '#cabec5'],
        false
      );
    sneaker(g, w, 2, x, y, ...knee, shoe);
  }
  function limb(near: boolean) {
    const joint: Point = [near ? -17 : -23, sy + (near ? 1 : -4)];
    const hand: Point = press ? grip(near ? 7 : -7) : [near ? -16 : -26, 101];
    const elbow: Point = press
      ? [hand[0] + (near ? 1 : -1) + down * (near ? 2 : 1), hand[1] + 14 + down * 2]
      : [hand[0] + 15 * dip, 85 + dip * 2];
    const c = near ? base : shade;
    const long = w.cut === 'contour' || w.cut === 'surf' || w.cut === 'shrug' || w.cut === 'zip' || w.cut === 'hood' || w.cut === 'compression';
    const fabric = long ? kit : near ? skin : [base, shade, shade];
    for (const border of [true, false]) {
      segment(g, 2, joint, elbow, arm, forearm, fabric, border);
      segment(g, 2, elbow, hand, forearm, 4, fabric, border);
      disk(g, border ? ink : fabric[1], ...elbow, Math.floor(forearm / 2) + (border ? 1 : 0));
      disk(g, border ? ink : fabric[1], ...joint, Math.floor(arm / 2) + (border ? 1 : 0));
      if (!long && (w.top === 'tee' || w.jacket))
        segment(
          g,
          2,
          joint,
          [(joint[0] + elbow[0]) / 2, (joint[1] + elbow[1]) / 2],
          arm + 1,
          arm + 1,
          kit,
          border
        );
    }
    if (near && w.gauntlet) sleeve(g, 2, elbow, hand, forearm);
    wrist(g, w, hand[0], hand[1] + (press ? 5 : -5), near, color);
    disk(g, ink, ...hand, 4);
    disk(g, c, ...hand, 3);
  }
  leg(false);
  limb(false);
  tube([-35, sy], [-20, sy], 9, shade);
  p(
    ink,
    -29,
    sy - 4,
    -20,
    sy - chest - 1,
    -9,
    sy - chest,
    9,
    hy - h,
    17,
    hy - h,
    18,
    hy + 8,
    0,
    hy + 8,
    -16,
    sy + 10,
    -27,
    sy + 6
  );
  p(
    color,
    -28,
    sy - 3,
    -20,
    sy - chest,
    -10,
    sy - chest + 1,
    9,
    hy - h + 1,
    15,
    hy - h + 1,
    16,
    hy + 7,
    0,
    hy + 7,
    -17,
    sy + 9,
    -26,
    sy + 5
  );
  p(trim, -24, sy, -12, sy + 4, 8, hy + 3, 8, hy + 7, -17, sy + 9);
  if (w.top === 'sports-top' && !w.jacket) p(base, -6, sy - 5, 9, hy - h + 1, 9, hy + 6, -6, sy + 7);
  stroke(g, shine, [-18, sy - chest + 1], [-10, sy - chest + 2], 2);
  if (w.cut === 'wrap' || w.cut === 'asymmetric') stroke(g, shine, [-20, sy - 4], [-6, sy + 4], 2);
  if (w.cut === 'pace' || w.cut === 'club') stroke(g, '#fff6db', [-22, sy], [7, hy + 3], 2);
  if (w.hem === 'high' || w.hem === 'flare')
    p(pants[1], 3, hy - h + 2, 13, hy - h + 1, 13, hy + 6, 3, hy + 6);
  if (w.cut === 'zip' || w.cut === 'hood') {
    stroke(g, trim, [-25, sy - 5], [-17, sy - 1], 3);
    stroke(g, shine, [-23, sy - 5], [-14, sy - 7], 1);
  }
  if (w.cut === 'speed' || w.cut === 'courtline') {
    const stripe = w.cut === 'speed' ? '#d3fd4f' : ivory;
    p(stripe, -23, sy + 1, -12, sy - 1, 5, hy - 6, -7, hy + 1);
    stroke(g, '#17223c', [-21, sy + 4], [6, hy + 2], 2);
  }
  if (w.cut === 'studio') stroke(g, '#fff2d9', [-8, sy - 4], [-8, hy + 4], 2);
  if (w.cut === 'contour') stroke(g, '#986863', [-22, sy + 3], [4, hy + 4], 1);
  if (w.belt) {
    r(ink, 1, hy - h, 6, h + 7);
    r('#cb9653', 2, hy, 4, 4);
  }
  leg(true);
  g.save();
  g.translate(-39, press ? 68 - (incline ? 20 : 0) : sy + 3);
  g.rotate(press ? (incline ? -0.77 : -1.15) : 1.19);
  g.translate(0, -16);
  head();
  g.restore();
  limb(true);
  if (press) {
    stroke(g, ink, grip(-22), grip(23), 4);
    stroke(g, '#869bb6', grip(-22), grip(23), 2);
    stroke(g, '#f3faff', grip(-22), grip(23));
    for (const o of [-7, 7]) {
      const [x, y] = grip(o);
      r(ink, x - 3, y - 3, 6, 6);
      r(base, x - 3, y - 2, 6, 4);
      r(light, x - 2, y - 2, 1, 3);
      r(shade, x + 1, y - 1, 1, 3);
    }
    bumper(g, grip(21), true);
  }
}
