import type { TrainingWear } from '../../core/types';
import type { proportions } from './portrait';
import { paintTools, type Brush } from './landscape';
import { stroke, disk } from './actions';
import { footwear, wrist } from './kit';

type Point = [number, number];
const ink = '#14162a',
  navy = '#282f4a',
  rim = '#7486a1',
  ivory = '#fff1d6';

// Side elevation with shallow depth. Both grips are points on the same projected shaft.
// A controlled eccentric, a brief hold and a quicker drive back toward the shoulder.
export function pressPath(frame: number, incline: boolean) {
  const t = frame % 32;
  const ease = (n: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, n)));
  const down = ease((t - 2) / 13) - ease((t - 17) / 11);
  const x = -22 + down * 8,
    y = 33 + down * 17 - (incline ? 13 : 0);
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
  function plate([x, y]: Point, front: boolean) {
    const n = front ? 10 : 9;
    disk(g, ink, x - 2, y, n);
    disk(g, navy, x, y, n);
    disk(g, front ? color : trim, x, y, n - 1);
    disk(g, ink, x, y, n - 3);
    disk(g, rim, x, y, 3);
    disk(g, ivory, x, y, 1);
    r(shine, x - 3, y - n + 1, 6);
  }
  if (press) {
    for (const x of [-39, 12]) {
      r(ink, x - 2, 82, 6, 22);
      r(rim, x, 84, 2, 18);
      r(ink, x - 9, 102, 20, 4);
      r(rim, x - 6, 102, 13);
    }
    const rise = incline ? 22 : 0;
    p(ink, -52, 78 - rise, 4, 78, 22, 78, 22, 86, 4, 86, -52, 86 - rise);
    stroke(g, rim, [-51, 80 - rise], [4, 80], 2);
    r(rim, 5, 79, 16, 2);
    stroke(g, trim, [-51, 83 - rise], [4, 83], 1);
    plate(grip(-21), false);
  } else {
    r(ink, -56, 105, 124, 3);
    r('#51c5b2', -56, 104, 124, 2);
  }
  function leg(near: boolean) {
    const hip: Point = [11, hy - (near ? 0 : 4)];
    const knee: Point = press ? [near ? 35 : 31, near ? 70 : 64] : [near ? 36 : 32, hy + (99 - hy) * 0.55];
    const ankle: Point = press ? [near ? 38 : 27, near ? 99 : 96] : [near ? 58 : 53, 98];
    tube(knee, ankle, Math.round(calf * 0.8), w.bottom === 'shorts' ? (near ? base : shade) : navy);
    tube(hip, knee, thigh - 1, w.bottom === 'shorts' ? (near ? base : shade) : navy);
    stroke(g, navy, hip, [knee[0] - 9, knee[1]], thigh - 1);
    if (near) {
      stroke(g, rim, [hip[0] + 1, hip[1] - 2], [knee[0] - 12, knee[1] - 2], 1);
      stroke(
        g,
        w.bottom === 'shorts' ? light : rim,
        [knee[0] + 2, knee[1] + 4],
        [ankle[0] + 2, ankle[1] - 7],
        2
      );
    }
    stroke(g, near ? color : rim, [hip[0], hip[1] - 4], [knee[0] - 9, knee[1] - 4], 2);
    const [x, y] = ankle;
    p(ink, x - 5, y - 2, x + 3, y - 2, x + 10, y + 3, x + 10, y + 7, x - 5, y + 7);
    r(shoe, x - 4, y, 8, 5);
    r(shoe, x + 3, y + 3, 6, 2);
    r(ivory, x - 4, y + 5, 14, 1);
    r(ivory, x, y + 1, 4);
    footwear(g, w, x, y, ...knee, shoe);
  }
  function limb(near: boolean) {
    const joint: Point = [near ? -17 : -23, sy + (near ? 1 : -4)];
    const hand: Point = press ? grip(near ? 7 : -7) : [near ? -16 : -26, 101];
    const elbow: Point = press
      ? [hand[0] + (near ? 2 : -1) + down * 2, hand[1] + 17]
      : [hand[0] + 15 * dip, 85 + dip * 2];
    const c = near ? base : shade;
    tube(joint, elbow, arm, c);
    tube(elbow, hand, Math.round(forearm), c);
    disk(g, c, ...elbow, Math.floor(arm * 0.48));
    if (near) {
      const mid: Point = [(joint[0] + elbow[0]) / 2, (joint[1] + elbow[1]) / 2];
      disk(g, base, ...mid, Math.round(arm / 2));
      stroke(g, light, [joint[0] - 1, joint[1] - 2], [mid[0], mid[1] - 3], 2);
      stroke(g, shade, [joint[0] - 2, joint[1] + 2], [mid[0], mid[1] + 2], 2);
    }
    if (near) stroke(g, light, [hand[0] + 1, hand[1] + 4], [elbow[0] + 1, elbow[1] - 3], 2);
    if (w.top === 'tee' || w.jacket)
      stroke(g, color, joint, [(joint[0] + elbow[0]) / 2, (joint[1] + elbow[1]) / 2], arm + 1);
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
    stroke(g, '#cfdef0', grip(-22), grip(23), 2);
    for (const o of [-7, 7]) {
      const [x, y] = grip(o);
      r(ink, x - 3, y - 3, 6, 6);
      r(base, x - 3, y - 2, 6, 4);
      r(light, x - 2, y - 2, 1, 3);
      r(shade, x + 1, y - 1, 1, 3);
    }
    plate(grip(21), true);
  }
}
