import {cloth,print,tailored,trimLeg} from './collections';
import { edition } from './seasons';
import { floorPose } from './floor';
import { headgear, wrist as wristwear, footwear } from './kit';
import { stroke, disk, choreography } from './actions';
import type { Move } from '../../ui/athlete/director';
// A front elevation of the same saved athlete. Coordinates are in a local 80 x 112
// cell, relative to the centre line. Shapes share anchors with the clothing.
import type { HeroAppearance, Morphology } from '../../core/types';
import { appearanceOf } from '../../core/character/appearance';
import { muscleMorphOf } from '../../core/character/physique';
import { paintTools, type Brush } from './landscape';

export const skin = [
  ['#ffdeaf', '#efaf81', '#c67458', '#803e3a'],
  ['#fff0cf', '#ffcca0', '#db9171', '#88433e'],
  ['#ffcf8f', '#db8f5b', '#ae5d42', '#743639'],
  ['#ecaa74', '#bd704d', '#884733', '#542d33'],
  ['#ce9364', '#96583b', '#6e372e', '#462634'],
  ['#ad7356', '#784233', '#562d2b', '#341e29'],
  ['#8f5f50', '#643c36', '#462831', '#301d29'],
  ['#ffd3b6', '#e99b82', '#be685d', '#873d42'],
];
export const kits = [
  ['#ffe6ab', '#ff873e', '#c44b28'],
  ['#c6fff0', '#45d6bf', '#137484'],
  ['#fff7db', '#ffda5f', '#d18e37'],
  ['#ffe2e3', '#fc6a80', '#ac3657'],
  ['#ebf7ff', '#77acff', '#485ca4'],
  ['#fff9ff', '#c998fa', '#7c56ac'],
];
export const hair = [
  ['#211e35', '#403552', '#6c5876'],
  ['#3e2431', '#703831', '#9c5d3c'],
  ['#884a2e', '#c37740', '#ffa855'],
  ['#975e3e', '#e4aa5a', '#ffde8c'],
  ['#7d3131', '#b34a2e', '#f47a3d'],
  ['#54506a', '#85859d', '#cfced4'],
  ['#392949', '#623971', '#a667a4'],
  ['#20374a', '#335b6d', '#55939d'],
];
export type Action = Move | 'idle' | 'proud' | 'stride' | 'wave' | 'rest' | 'smile';

// Early changes survive rounding. Later development tapers without a cut-off.
// These are visual proportions, never estimates of actual body composition.
// A muscle can be near the top of the game curve after a year of
// specialisation. Spread that last part across more drawing increments.
const contour = (size: number) => Math.sqrt(1 - (1 - size) ** 0.35);
export function proportions(a: HeroAppearance, m: Morphology) {
  const { size: s } = muscleMorphOf(m);
  const f = a.frame === 'female',
    b = (a.build - 0.5) * 5;
  const growth = (v: number, max: number) => Math.round(2 * max * Math.pow(v, 0.52)) / 2;
  return {
    shoulder: Math.round((f ? 11 : 13) + b) + growth(0.62 * s.shoulders + 0.25 * s.back + 0.13 * s.chest, f ? 6 : 7),
    waist: Math.round((f ? 8 : 11) + b) + growth(s.core, 3),
    hip: Math.round((f ? 13 : 12) + b) + growth(s.glutes, 4.5),
    arm: Math.round((f ? 6 : 7) + b * 0.4) + Math.round(5 * contour(s.arms)),
    forearm: Math.round((f ? 5.5 : 6.5) + b * 0.35) + growth(s.forearms, 5),
    thigh: Math.round((f ? 12 : 11) + b * 0.6) + Math.round(5 * contour(s.thighs)),
    calf: Math.round((f ? 8 : 9) + b * 0.4) + growth(s.calves, 4.5),
  };
}

const ink = '#17172b',
  navy = '#272b45',
  slate = '#424e6b',
  cream = '#fff2d2';

export function portrait(
  ctx: Brush,
  appearance: HeroAppearance,
  morphology: Morphology,
  action: Action = 'idle',
  frame = 0,
  miss: boolean | 'long' = false,
  rear = false,
  sourceDensity?: number
) {
  const a = appearanceOf(appearance);
  a.wear=tailored(a.wear);
  const f = a.frame === 'female';
  const [light, base, shade, dark] = skin[a.skinTone % skin.length];
  const season = a.wear.lakeKit && edition(a.wear.lakeKit);
  const [shine, accent, seam] = a.wear.jersey ? cloth[a.wear.jersey] : season
    ? [season.light, season.main, season.shadow]
    : kits[a.wear.color % kits.length];
  const trainer = a.wear.trainers ? cloth[a.wear.trainers][4] :
    season && a.wear.shoes === undefined
      ? season.trim
      : kits[(a.wear.shoes ?? a.wear.color) % kits.length][1];
  const [locks, tuft, glint] = hair[a.hairColor % hair.length];
  const density = sourceDensity ?? Math.max(1, Math.abs(ctx.getTransform().a));
  const tools = paintTools(ctx, density);
  const { rect: r, poly: p } = tools;
  const detail = morphology.muscles?.detail;
  const bump = (v = 0) => Math.round(10 * contour(v)) / 2;
  const bi = bump(detail?.biceps),
    tri = bump(detail?.triceps),
    quad = bump(detail?.quads),
    ham = bump(detail?.hamstrings);
  const wings = bump(detail?.lats),
    scap = bump(detail?.upperBack),
    trap = bump(detail?.traps);
  const { shoulder, waist, hip, arm, forearm, thigh, calf } = proportions(a, morphology);
  const { size, definition } = muscleMorphOf(morphology);
  const pec = Math.round((f ? 4 : 5) * Math.sqrt(size.chest));
  const lat = Math.round((f ? 5 : 6) * Math.sqrt(size.back));
  const phase = Math.sin((frame * Math.PI) / 8);
  const stride = action === 'stride' ? Math.round(phase * 3) : 0;
  const cheer = action === 'proud' || action === 'wave';
  const dip = action === 'rest' ? 2 : Math.round(phase * 0.8);
  const bob = Math.max(-1, dip + Math.round((0.5 - a.height) * 2));
  const shortHem = f && !a.wear.shorts && !a.wear.lakeKit ? 66 : 69;
  const sides = (draw: (right: boolean) => void) => {
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      draw(sign === 1);
      ctx.restore();
    }
  };
  const head = () => {
    // Keep the crown and kit anchors intact while tapering the temples and jaw.
    // Snap to the portrait grid so the same face survives the smaller camp scale.
    const faceX = (x: number) => x * (f ? 0.91 : 0.93);
    const faceY = (y: number) => 26.5 + (y - 28) * 0.91;
    const r = (c: string, x: number, y: number, w = 1, h = 1) =>
      tools.rect(c, faceX(x), faceY(y), faceX(w), h);
    const p = (c: string, ...points: number[]) =>
      tools.poly(c, ...points.map((value, i) => i % 2 ? faceY(value) : faceX(value)));
    // A common head anchor keeps the eyes, jaw and hairline registered on every pose.
    ctx.translate(action === 'wave' ? 1 : 0, action === 'rest' ? 1 : 0);
    const style = a.hairStyle % 6;
    const long = f && [0, 1, 3, 5].includes(style);
    const jaw = (f ? 4 : 5) + [0, 1, 1.5, 0.5][a.faceShape % 4];
    const blush = ['#fc9979', '#ed9277', '#d47a5c', '#ae5643', '#9b4f43', '#834333', '#672f29', '#d57c6a'][
      a.skinTone % 8
    ];
    const blink = action === 'sleep' || action === 'rest' || frame % 49 === 38;
    const surprised=miss&&action==='smile';
    const joy = cheer || action === 'smile';
    const iris = ['#744333', '#30818a', '#4779ac', '#5e8241', '#ae6333', '#866aa7'][a.eyeColor % 6];
    if (style === 4 || (style === 2 && f)) {
      const swing = Math.round(phase * (action === 'idle' ? 0.75 : 2));
      if (style === 4) {
        // A high tied tail with wind-swept tips.
        p(
          ink,
          -5,
          10,
          -6,
          5,
          -11,
          5,
          -16,
          9,
          -18,
          17,
          -17 + swing,
          23,
          -21 + swing,
          30,
          -15 + swing,
          28,
          -13 + swing,
          31,
          -10,
          23,
          -12,
          15
        );
        p(
          locks,
          -7,
          9,
          -10,
          6,
          -15,
          10,
          -17,
          16,
          -16 + swing,
          24,
          -19 + swing,
          28,
          -15 + swing,
          26,
          -14 + swing,
          28,
          -11,
          23,
          -13,
          15
        );
        p(tuft, -7, 7, -12, 8, -16, 14, -15, 20, -13, 14);
        r(glint, -15, 12, 2, 2);
        r(tuft, -16 + swing, 22, 2, 4);
        p(ink, -9, 7, -16, 5, -20, 11, -17, 9, -18, 16, -13, 12);
        p(locks, -10, 7, -15, 6, -18, 10, -15, 9, -16, 13);
        p(glint, -17, 10, -15, 6.5, -12, 7, -15, 8);
        p(locks, -16 + swing, 21, -15 + swing, 27, -21 + swing, 32, -18 + swing, 27);
        r(accent, -11, 6, 4, 3);
        r(shine, -10.5, 6.5, 2.5, 1);
      } else {
        p(ink, -7, 10, -7, 6, -4, 3, 4, 3, 7, 5, 7, 10);
        r(locks, -6, 6, 12, 5);
        r(tuft, -4, 4, 8, 3);
        r(glint, -3, 4, 3);
        r(accent, -6, 8, 12, 2);
      }
    }
    sides((right) => {
      if (long) {
        const end = style === 3 ? 25 : style === 0 ? 34 : 28;
        p(ink, 3, 10, 10, 12, 12, 20, 14, end - 1, 10, end - 2, 9, end, 5, 23);
        p(locks, 6, 12, 10, 15, 11, 20, 12, end - 3, 8, end - 5);
        r(tuft, 10, 17, 1, end - 20);
      }
      p(ink, 0, 8, 8, 10, 10, 14, 10, 18, 11, 18, 11, 22, 9, 22, jaw, 26, 3, 28, 0, 28);
      p(shade, 0, 9, 7, 10, 9, 15, 9, 19, 10, 19, 10, 21, 8, 21, jaw - 1, 25, 3, 27, 0, 27);
      p(base, 0, 11, 7, 11, 8, 16, 8, 21, jaw - 1, 24, 3, 26, 0, 26);
      r(light, 1, 15, 2, 1);
      // Temple shadow, ear and cheekbone share a jaw anchor on every pose.
      p(shade, 0, 11, 8, 12, 8, 19, 7, 16, 5, 14, 1, 16, 2, 14, 0, 15);
      p(light, 7, 19, 7.5, 22, jaw - 1, 24, 4, 25, 6, 22);
      r(blush, 8.5, 19, 1, 1.5);
      if(surprised){
        r(ink,2,15,5);r(cream,3,17,4,4);r(ink,4,18,2,3);
      }else if (blink || joy) {
        p(locks, 2, 16, 5, 15, 7, 16, 4, 16, 2, 17);
        const y = joy ? 18 : 20;
        r(ink, 2.5, y, 4, 1.2);
        r(ink, 2, y + (joy ? 1 : -1), 1);
        r(ink, 6, y + (joy ? 1 : -1), 1);
        r(blush, 5, 21, 2);
      }
      if (a.mark === 2) {
        r(dark, 5, 22);
        r(dark, 7, 21);
      }
      if (a.facialHair) {
        p(locks, 8, 21, jaw, 26, 3, 28, 0, 28, 0, 26, 4, 25);
        if (a.facialHair > 1) r(locks, 0, 23, 4);
      }
      if (right && a.wear.band === 2) {
        r('#ffe899', 9, 21, 2, 2);
        r(cream, 10, 21);
      }
    });
    r(shade, 0, 21, 1, 1.5);
    r(light, -1, 21, 1);
    if (!blink) r(light, -1, 25, 2, 0.5);
    r(dark, -2, 23.5, 4.5, 1);
    if (!blink) {
      r(dark, 1.5, 23, 1.5);
      r(cream, -1.5, 23.5, 3, 0.5);
      if (f) r(blush, -1.5, 24.5, 3, 0.5);
    }
    if(surprised){
      r(ink,-1.5,22,3,4);r(blush,-1,24,2,1);
    }else if (joy) {
      p(ink, -3, 23, 3, 23, 2, 25.5, -1.5, 25.5);
      r(cream, -2, 23, 4, 1);
      r(blush, -1, 25, 2, 0.5);
    }
    if (f && style === 1) {
      for (let i = 0; i < 5; i++) {
        const x = 9 + (i % 2),
          y = 22 + i * 3;
        r(ink, x - 2, y, 6, 5);
        r(tuft, x - 1, y + 1, 4, 3);
        r(glint, x, y + 1, 2);
      }
      r(accent, 8, 36, 5, 2);
    }
    if (!f && style === 3) {
      p(ink, -10, 19, -11, 12, -8, 8, 7, 8, 11, 11, 10, 19, 8, 18, 7, 13, -7, 13, -8, 19);
      r(locks, -9, 11, 18, 2);
      r(tuft, -7, 9, 14, 2);
      r(glint, -6, 9, 4);
    } else {
      const y = f && style === 2 ? 8 : 6;
      p(
        ink,
        -10,
        19,
        -12,
        13,
        -10,
        9,
        -6,
        y,
        3,
        y - 1,
        8,
        y + 1,
        11,
        11,
        10,
        19,
        8,
        18,
        6,
        13,
        2,
        14,
        3,
        12,
        -4,
        15,
        -3,
        13,
        -7,
        16,
        -8,
        20
      );
      p(
        locks,
        -10,
        17,
        -11,
        13,
        -9,
        10,
        -6,
        y + 1,
        3,
        y,
        7,
        y + 2,
        10,
        11,
        9,
        17,
        6,
        12,
        2,
        13,
        3,
        10,
        -4,
        14,
        -3,
        12,
        -8,
        15
      );
      p(tuft, -10, 13, -7, 9, -3, y + 1, 4, y + 1, 0, 10, -5, 12, -3, 10);
      p(tuft, 4, y + 1, 8, 10, 9, 14, 5, 11);
      r(glint, -7, 10, 3);
      r(glint, -4, 9, 2);
      r(glint, 7, 10);
      if (!f && style === 1) {
        p(ink, -10, 11, -12, 7, -7, 8, -8, 4, -2, 6, 2, 4, 5, 6, 10, 5, 9, 9, 12, 10, 10, 13, 6, 9, -3, 9);
        p(locks, -9, 10, -10, 8, -6, 9, -6, 6, -2, 7, 2, 5, 5, 8, 9, 6, 8, 10);
        r(tuft, 0, 7, 3);
        r(glint, -4, 8, 2);
      }
      if (!f && style === 2) {
        for (const x of [-9, -5, -1, 3, 7]) {
          r(ink, x, 5 + ((x + 9) % 3), 4, 5);
          r(tuft, x, 6 + ((x + 9) % 3), 3, 2);
        }
      }
      if (style === 5) {
        r(ink, -10, 11, 20, 4);
        r(accent, -10, 12, 20, 2);
        r(shine, 3, 12, 5);
      }
    }
    if (style !== 3 && style !== 5) {
      p(tuft, -8, 14, -3, 9, 3, 8, -2, 12, -1, 11, -6, 16);
      p(locks, -7, 15, -3, 12, -6, 17);
      r(glint, -5, 11, 2);
      r(glint, 2, 8, 2);
      p(ink, 5, 11, 9, 12, 9, 19, 7, 15);
    }
    if (rear) {
      p(ink, -10, 12, 10, 12, 10, 22, 6, 27, -6, 27, -10, 22);
      p(locks, -9, 12, 9, 12, 9, 21, 4, 26, -5, 25, -9, 22);
      for (const x of [-7, -3, 1, 5]) p(tuft, x, 12, x + 3, 12, x + 1, 20, x - 1, 17);
      if (long || style === 4) {
        p(ink, -4, 14, 4, 14, 8, 27, 6, 38, 1, 43, -4, 37, -6, 29);
        p(locks, -3, 15, 3, 15, 7, 27, 5, 38, 1, 41, -4, 30);
        p(tuft, 0, 17, 4, 23, 4, 33, 1, 26);
        r(accent, -4, 16, 9, 2);
      }
    } else if (!joy && !blink) {
      const glance = action === 'idle' && frame % 48 >= 27 && frame % 48 < 33;
      sides((right) => {
        // Paint the tiny eye glints directly on the half-pixel grid.
        const { rect, poly } = tools;
        const y = f ? 16 : 16.5;
        const irisX = 2.5 + (glance ? (right ? 0.5 : -0.5) : 0);
        const brow = y - 2 + (a.eyeShape === 1 ? -0.5 : a.eyeShape === 2 ? 0.5 : 0);
        poly(locks, 1.5, brow + 0.5, 5, brow - 0.5, 7, brow, 5, brow + 0.5, 2, brow + (f ? 1 : 1.5));
        poly(cream, 1.5, y + 1, 6.5, y, 6.5, y + 3, 5, 20, 2, 20);
        rect(ink, irisX, y + 0.5, 3, 19.5 - y);
        rect(iris, irisX + 0.5, 18.5, 2.5, 1.5);
        rect(ink, irisX + 1, y + 1, 1, 2);
        poly(ink, 1.5, y + 1, 4, y - 0.5, 7, y - 0.5, 6.5, y + 0.5, 2, y + 1.5);
        if (f) {
          poly(ink, 5, y, 7.5, y - 1, 6.5, y + 1.5);
          rect(blush, 4.5, 20.5, 2.5, 0.5);
        }
        rect('#fffdf2', irisX + 0.5, y + 0.5, 1, 1);
        rect(light, irisX + 2, 19, 0.5, 0.5);
      });
    }
    if (style !== 3 && style !== 5) {
      // A cool crown and a warm rim catch the light from the lake.
      p(tuft, -10, 13, -7, 8.5, -2, 7, 2, 8, -3, 9, -6, 12, -5, 10);
      p(glint, -8, 11, -5, 8, -2, 8, -5, 9.5);
      p(tuft, 2, 8, 5, 7, 9, 11, 5, 9, 7, 12);
      p(glint, 3, 8, 5, 8, 7, 10);
      p('#ffb578', 7, 8, 10, 11, 10, 14, 9, 11);
      r(glint, -8, 12, 1, 0.5);
      // Separated, swept locks with a broken rim light.
      p(locks, -10, 13, -7, 9, -8, 12, -6, 11, -8, 14);
      p(glint, -7, 9, -4, 7, 0, 7, -3, 8, -5, 8);
      p(locks, 0, 9, 4, 6, 8, 8, 5, 8, 7, 11, 3, 8);
      p(tuft, -3, 10, 1, 7, 3, 7, 1, 8, 2, 8);
      r(glint, 0, 8, 1.5, 0.5);
      if (!rear) {
        p(locks, -9, 13, -3, 11, -5, 14, -3, 13, -6.5, 16.5, -7, 14, -8, 19);
        p(tuft, -3, 11, 3, 8, 1, 11, -3, 14, -1, 11);
        p(locks, 4, 11, 7, 12, 8, 19, 6, 14, 3, 14);
        if (f) {
          p(tuft, 7, 12, 9, 14, 9, 22, 7, 24, 8, 20);
          r(glint, 8, 15, 0.5, 2);
        }
      }
    }

    headgear(ctx, a.wear, accent, rear);
  };
  if (action === 'bench' || action === 'incline' || action === 'brace' || action === 'pushup') {
    ctx.save();
    ctx.translate(40, 0);
    floorPose(
      ctx,
      action,
      frame,
      a.wear,
      proportions(a, morphology),
      [light, base, shade],
      [shine, accent, seam],
      trainer,
      head
    );
    ctx.restore();
    return;
  }
  ctx.save();
  const pose = choreography(
    action === 'stride' ? 'walk' : action === 'rest' ? 'sit' : action,
    frame,
    action === 'stride' || action === 'walk' ? Math.min(21, shoulder) : shoulder,
    miss
  );
  ctx.translate(40 + Math.round(pose.dx), Math.round(pose.dy));

  pose.back?.(ctx);
  if (pose.legs) {
    for (const [index, [knee, ankle]] of pose.legs.entries()) {
      const sign = index ? 1 : -1;
      const joint: [number, number] = [sign * Math.ceil(hip / 2), 56];
      const tights = a.wear.bottom !== 'shorts';
      const [x, y] = ankle;
      for (const outline of [true, false]) {
        const extra = outline ? 2 : 0;
        const col = outline ? ink : tights ? navy : base;
        stroke(ctx, col, joint, knee, thigh + extra);
        stroke(ctx, col, knee, ankle, calf + extra);
        disk(ctx, col, ...knee, Math.ceil(calf / 2) + extra / 2);
        stroke(
          ctx,
          outline ? ink : navy,
          joint,
          [(joint[0] + knee[0]) / 2, (56 + knee[1]) / 2],
          thigh + extra + 1
        );
      }
      // Keep the compression seam, sock and edge light attached to a bent leg.
      stroke(ctx, tights ? ink : shade, [knee[0] - 2, knee[1]], [x - 2, y], 2);
      stroke(
        ctx,
        tights ? slate : shade,
        [(joint[0] + knee[0]) * 0.5 - 2, (56 + knee[1]) * 0.5],
        [knee[0] - 2, knee[1]],
        2
      );
      r(tights ? slate : light, knee[0], knee[1] - 2, 3, 2);
      if (!tights) r(cream, x - 3, y - 5, 7, 4);
      stroke(ctx, tights ? slate : light, [knee[0] + 2, knee[1]], [x + 2, y], 1);
      r(ink, x - 6, y - 2, 13, 8);
      r(trainer, x - 5, y - 1, 11, 5);
      r(cream, x - 5, y + 3, 11, 2);
      r(cream, x - 2, y, 4);
      footwear(ctx, a.wear, x, y, ...knee, accent);
    }
    r(navy, -hip, 54, hip * 2, 9);
  } else
    sides((right) => {
      const step = Math.max(0, right ? stride : -stride);
      const foot = Math.ceil(thigh / 2) + 5 + (stride ? step : 0);
      const leg = a.wear.bottom !== 'shorts';
      const c = leg ? navy : base,
        edge = leg ? ink : shade;
      const outer = Math.max(hip, thigh + 2) + (rear ? ham : quad) * 0.82;
      const knee = foot - 2 + Math.round(2 * size.thighs);
      // Sustained aerobic work produces a higher calf and a tapered knee.
      // Use only the accumulated drawing inputs, never the selected sport.
      const aerobic = Math.min(1, Math.max(0, (definition.calves - 0.2 * size.calves - 0.25) * 3));
      const spring = Math.round(aerobic * Math.sqrt(size.calves) * 5) / 2;
      const shin = knee + calf / 2 + 0.5 + spring * 0.65;
      const inside = knee - calf / 2;
      const kneeWidth = 4 + size.thighs * 1.5;
      const tendon = Math.round(contour(size.thighs) * 2) / 2 + (rear ? ham * 0.18 : quad * 0.56);
      // Quads, knee and calf share a contour under both shorts and tights.
      p(
        ink,
        0,
        56,
        hip,
        56,
        outer,
        65,
        outer + 0.5,
        69,
        outer,
        73,
        (outer + knee + 4 + tendon) / 2 + 0.75,
        77,
        knee + 4 + tendon - spring * .6,
        81,
        shin + 1,
        86 - spring,
        shin + 0.5,
        89 - spring,
        foot + 3,
        99,
        foot - 3,
        99,
        inside + 0.5, 90, inside, 87, inside + 0.5, 84,
        knee - kneeWidth, 81, 3, 75, 1, 70
      );
      p(
        c,
        1,
        58,
        hip - 1,
        58,
        outer - 1,
        65,
        outer - 0.5,
        69,
        outer - 1,
        73,
        (outer + knee + 4 + tendon) / 2 - 0.25,
        77,
        knee + 3 + tendon - spring * .6,
        81,
        shin,
        86 - spring,
        shin - 0.5,
        89 - spring,
        foot + 2,
        98,
        foot - 2,
        98,
        inside + 1.5, 90, inside + 1, 87, inside + 1.5, 84,
        knee - kneeWidth + 1, 81, 4, 75, 2, 70
      );
      p(
        edge,
        2,
        65,
        6,
        73,
        knee - 1,
        80,
        knee,
        88,
        foot - 1,
        96,
        foot - 2,
        96,
        inside + 1.5, 90, inside + 1, 87, inside + 1.5, 84,
        knee - kneeWidth + 1, 81, 4, 75, 2, 70
      );
      p(leg ? slate : light, outer - 5, 69, outer - 2, 69, outer - 3, 74, knee, 79);
      if (size.thighs > 0.04) p(edge, knee - 3, 70, knee - 1, 75, knee, 79, knee - 3, 76);
      if (size.calves > 0.03) p(leg ? slate : light, shin - 3, 84, shin - 1, 87, foot + 1, 92);
      r(leg ? slate : light, outer - 4, 69, 2, 4);
      r(leg ? slate : light, shin - 2, 85, 1, 5);
      if (spring > 0) {
        p(edge,knee-2,82,knee+1,85,knee,91,knee-1,88);
        p(leg ? slate : light,shin-3,83,shin-1,85,foot,92,knee+1,90);
      }
      if (rear && ham) {
        p(edge, outer - 3, 68, outer - 2, 73, knee + 2, 79, knee + 1, 78, outer - 4, 73);
        p(leg ? slate : light, knee - 3, 69, knee, 70, knee + 1, 75, knee - 2, 74);
        p(edge, 3, 68, 6 + ham, 71, knee, 80, knee - ham, 78);
        p(leg ? slate : light, outer - 5, 68, outer - 1, 70, knee + 2, 78);
      } else if (!rear && quad) {
        p(edge, outer - 6, 68, outer - 5 + quad, 70, knee + 1, 78, knee + 1, 76);
        p(leg ? slate : light, knee - 4, 72, knee, 77, knee - 2, 79);
      }
      p(edge, knee - 2, 79, knee + 2, 80, knee, 81.5, knee - 2, 81);
      p(leg ? slate : light, knee, 79, knee + 2, 77.5, knee + 2, 80, knee, 80);
      p(edge, knee - 2, 83, knee + 0.5, 88, foot - 1.5, 95, knee - 2, 89);
      p(leg ? slate : light, shin - 2.5, 85, shin - 1, 86, foot + 1, 94, foot, 93);
      if (leg) r(accent, outer - 2, 65, 1, 7);
      const y = 98 - step * 2;
      const shoe = trainer;
      r(cream, foot - 2, y - 4, 5, 5);
      r(accent, foot - 2, y - 3, 5);
      p(
        ink,
        foot - 4,
        y - 1,
        foot + 3,
        y - 1,
        foot + 5,
        y + 1,
        foot + 9,
        y + 3,
        foot + 9,
        y + 7,
        foot - 4,
        y + 7
      );
      r(slate, foot - 3, y, 6, 3);
      r(shoe, foot - 3, y + 1, 6, 3);
      r(shoe, foot + 3, y + 2, 4, 2);
      r(cream, foot - 1, y + 1, 4);
      r(cream, foot + 1, y + 2, 3);
      r(cream, foot - 3, y + 4, 11, 2);
      p(slate, foot - 3, y + 1, foot + 1, y + 3, foot + 6, y + 3, foot + 6, y + 4, foot - 2, y + 4);
      r(cream, foot - 1, y + 1, 3, 0.5);
      r(cream, foot, y + 2, 3, 0.5);
      r(cream, foot + 4, y + 3, 3, 1);
      r(shoe, foot - 2, y + 5, 3, 0.5);
      r(ink, foot + 6, y + 5, 2);
      footwear(ctx, a.wear, foot, y, knee, 79, shoe);
      if (!leg) {
        const hem = shortHem;
        p(ink, 0, 53, hip, 53, outer + 1, hem - 1, 2, hem + 2, 0, hem - 2);
        p(navy, 0, 55, hip - 1, 55, outer, hem - 2, 3, hem, 0, hem - 4);
        p(slate, hip - 4, 57, hip - 1, 57, outer - 1, hem - 3, outer - 4, hem - 2);
        p(accent, hip - 2, 57, hip - 1, 57, outer, hem - 2, outer - 2, hem - 2);
        p(accent, 3, hem - 1, outer - 1, hem - 3, outer - 1, hem - 2, 3, hem);
        r(slate, 3, 61, 1, 3);
        r(ink, 4, 60, 1, 4);
      }
      if(a.wear.shorts)trimLeg(ctx,a.wear.shorts,outer,hip,knee,density);
    });
  ctx.translate(0, bob);
  // Neck and shoulder girdle
  const neck = f ? 3 : 4;
  r(ink, -neck - 0.5, 23, neck * 2 + 1, 12);
  r(shade, -neck, 24, neck * 2, 10);
  r(dark, -neck, 26, neck * 2, 3);
  const crop = a.wear.top === 'sports-top';
  const tee = a.wear.top === 'tee' || a.wear.jacket;
  sides((right) => {
    if (right ? pose.right : pose.left) return;
    const x = Math.min(
        Math.max(shoulder, (f ? 10 : 12) + Math.max(pec, lat) + wings * 0.64),
        34 - arm - (tee ? 1 : 0)
      ),
      elbow = x + Math.round(arm / 2) + (f ? 1 : 0);
    const raised = action === 'wave' && right;
    const flex = action === 'proud';
    const inner = elbow - forearm * 0.42;
    const far = elbow + forearm * 0.45;
    const tone = right ? light : base;
    // Raise the upper arm as well as the wrist, keeping a solid elbow seam.
    if (flex || raised) {
      const y = flex ? 33 - Math.round(phase) : 38;
      const e = Math.min(33, x + 13);
      const radius = Math.round(arm / 2) + 1;
      const wrist = raised ? Math.min(35, e + Math.round(phase * 2)) : e - 3;
      const wy = y - 13;
      p(
        ink,
        4,
        28,
        x + 1,
        30,
        e - 6,
        y - radius - bi * 1.1,
        e + 2,
        y - 3,
        e + 3,
        y + 3,
        e - 6,
        y + radius + tri * 1.05 + 1,
        x - 1,
        41,
        4,
        39
      );
      p(
        base,
        4,
        29,
        x,
        31,
        e - 6,
        y - radius - bi * 1.1 + 1,
        e + 2,
        y - 1,
        e + 2,
        y + 2,
        e - 6,
        y + radius + tri * 1.05,
        x,
        40,
        4,
        38
      );
      p(shade, x - 2, 35, e - 6, y + 2, e, y + 1, e - 6, y + radius + tri * 1.05, x, 40);
      r(light, e - 8, y - radius + 2, 4, 1);
      if (tee) {
        p(ink, x - 6, 29, x + 4, 30, x + 3, 41, x - 2, 41);
        p(accent, x - 6, 30, x + 3, 31, x + 2, 40, x - 2, 40);
      }
      const radiusF = Math.min(5, Math.ceil(forearm / 2));
      p(
        ink,
        e - radiusF,
        y - 2,
        wrist - 3,
        wy,
        wrist + 3,
        wy,
        e + radiusF,
        y - 5,
        e + 3,
        y + 3,
        e - 2,
        y + 4
      );
      p(
        base,
        e - radiusF + 1,
        y - 2,
        wrist - 2,
        wy,
        wrist + 2,
        wy,
        e + radiusF - 1,
        y - 5,
        e + 2,
        y + 2,
        e - 2,
        y + 3
      );
      r(tone, e + 1, y - 6, 1, 6);
      r(ink, wrist - 4, wy - 5, 8, 8);
      r(base, wrist - 3, wy - 4, 6, 5);
      r(shade, wrist - 3, wy - 1, 5, 2);
      r(light, wrist - 2, wy - 4, 4, 1);
      if (raised) {
        r(ink, wrist - 4, wy - 8, 7, 5);
        r(light, wrist - 3, wy - 7, 5, 4);
      }
      r(accent, wrist - 3, wy + 1, 6, 2);
      wristwear(ctx, a.wear, wrist, wy + 2, right, accent);
      return;
    }
    // Separate deltoid and upper arm contours, tapering down into the elbow.
    // A deltoid cap leads into two independently shaped bellies. Keep
    // the elbow narrower than the upper arm and attached to the forearm.
    const cap = Math.min(35, x + arm + 0.5 - (f ? 1.5 : 0.5) * contour(size.arms));
    const belly = Math.min(36, cap - 0.5 + bi * (rear ? 0.13 : 0.59) + tri * 0.18);
    const tail = Math.min(36, cap - 1 + tri * (rear ? 0.76 : 0.47) + bi * 0.18);
    const join = (cap + belly) / 2 - 0.25;
    for (const d of [0, 1]) {
      p(
        d ? base : ink,
        4,
        28 + d,
        x,
        30 + d,
        cap - 2 - d,
        32.5,
        cap - d,
        35,
        cap - d,
        37,
        join - d,
        38,
        belly - d,
        40,
        (tail + belly) / 2 + 0.5 - d,
        41.5,
        tail - d,
        43,
        (tail + far) / 2 + 0.5 - d,
        45,
        far - d,
        48,
        inner - 2 + d,
        49,
        x - 1.5 + d,
        44,
        x - 1 + d,
        40,
        0,
        38
      );
    }
    p(shade, x - 1, 35, x + 2, 38, elbow - 1, 44, inner, 48, x, 44);
    p(light, x + 1, 32, cap - 3, 33.5, cap - 1.5, 36, elbow + 1, 36, x + 1, 34);
    p(shade, x + 2, 37, elbow, 37.5, cap - 1, 36.5, join - 1, 37.5, elbow, 39);
    p(dark, x, 42, elbow, 46, inner, 47);
    p(shade, belly - 2, 40, tail - 1, 43, far - 1, 46, elbow, 46, tail - 3, 43);
    p(tone, elbow - 1, 39, belly - 2, 39, elbow, 43);
    if (bi && !rear) {
      p(shade, x, 40, elbow - 1, 44, belly - 1, 41, elbow, 46, x + 1, 44);
      p(light, elbow - 1, 40, belly - 2, 40, belly - 2, 41.5, elbow + 1, 44, elbow - 1, 43);
      p(shade, belly - 1, 41, elbow + 1, 45, inner, 45, elbow + 1, 46, belly - 2, 43);
    }
    if (tri) {
      p(shade, join - 2, 38, tail - 1, 42, far - 1, 46, elbow, 47, tail - 4 - tri, 41);
      p(rear ? light : base, join - 2, 39, tail - 2, 42, far - 1, 45);
      if (rear) p(dark, elbow - 2, 40, elbow, 44, tail - 3, 42, elbow, 46);
    }
    {
      const reach = Math.max(hip + 3.5, thigh + 5, elbow + 0.5 - Math.round(size.arms * 2));
      const wrist = Math.min(34, reach + (right ? stride : -stride));
      // One continuous contour through the elbow, cuff, thumb and knuckles.
      const half = f ? 2.5 : 3;
      for (const d of [0, 1]) {
        p(d ? base : ink, inner - 1 + d, 46, far - d, 45,
          far + 0.5 - d, 50, far - d, 53, wrist + 2.5 - d, 59,
          wrist + half + 0.5 - d, 64, wrist + 1 - d, 67 - d,
          wrist - half + d, 66 - d, wrist - half - 1 + d, 63,
          wrist - 2.5 + d, 59, inner - 1.5 + d, 52, inner - 1.5 + d, 49);
      }
      p(base, inner, 45, far - 1, 45, far - 1, 49, inner - 1, 50);
      p(shade, inner, 46, elbow, 49, inner, 51, wrist - 0.5, 58, wrist - 2, 58, inner - 1, 51);
      p(light, elbow + 0.5, 49, far - 0.5, 48, far - 1, 52, wrist + 1, 57);
      r(ink, wrist - 3, 57.5, 6, 3.5);
      r(a.wear.band === 1 ? accent : slate, wrist - 2.5, 58, 5, 2);
      r(cream, wrist + 0.5, 58, 1, 0.5);
      wristwear(ctx, a.wear, wrist, 59, right, accent);
      p(shade, wrist - half, 61, wrist - 1, 63, wrist + half - 0.5, 64.5, wrist, 66, wrist - half, 64);
      r(light, wrist, 61.5, 1.5, 2);
      r(dark, wrist - 1, 64.5, 0.5, 1);
      r(dark, wrist + 0.5, 65, 0.5, 0.5);
    }
    if (tee) {
      p(ink, x - 4, 31, x + arm, 34, x + arm + 2, 42, x - 1, 43);
      p(accent, x - 4, 31, x + arm - 1, 35, x + arm + 1, 41, x - 1, 42);
    }
  });
  const chestEdge = Math.max(shoulder, (f ? 11 : 13) + Math.max(pec, lat)) + wings * 0.65;
  sides((right) => {
    const x = chestEdge;
    if (trap || scap) {
      p(ink, 3, 24, 6 + trap, 28 - trap * 0.6, x + scap, 30, x + 1, 36, 5, 34);
      p(base, 4, 26, 6 + trap, 29 - trap * 0.6, x + scap - 1, 31, x, 35, 6, 33);
      p(light, 6, 28, 8 + trap, 29 - trap * 0.5, x, 32);
    }
    const bottom = 55 - bob;
    const under = crop ? base : accent;
    // Let the lower ribs and jersey taper into the waistband without a pinched corner.
    const rib = waist + (x - waist) * 0.38;
    const middle = waist + Math.max(0, hip - waist - 3) * 0.36;
    p(ink, 0, 34, 7, 28, x - 1, 30, x + 1, 40, rib + 1.5, 45, middle + 1, 49, hip, 55 - bob, hip, 58 - bob, 0, 58 - bob);
    p(under, 0, 35, 7, 29, x - 2, 31, x, 40, rib + 0.5, 45, middle, 49, hip - 1, bottom, 0, bottom);
    p(crop ? shade : seam, x - 4, 38, x, 40, rib + 0.5, 45, middle, 49, hip - 1, bottom, middle - 2, bottom, middle - 2, 48);
    if (crop) {
      p(accent, 0, 34, 7, 29, x - 2, 31, x, 40, rib + 1, 44, 0, 44);
      r(navy, 0, 43, rib + 0.5, 2.5);
      r(shade, 0, 50, 1, 2);
    }
    if (!crop) {
      p(seam, waist - 1, 49, waist - 1, bottom, 2, bottom, 5, 52, 3, 52);
      if (right) p(shine, x - 3, 38, x - 1, 37, x - 2, 43, waist - 3, 47);
      else p(seam, 1, 42, x - 3, 40, x - 3, 44, 4, 44);
    }
    p(right ? shine : seam, 7, 29, x - 2, 31, x - 4, 35, 8, 32);
    p(ink, 0, 34, 6, 29, 7, 29, 6, 34, 2, 36, 0, 36);
    p(shade, 0, 30, 6, 29, 5, 33, 1, 35, 0, 35);
    p(shine, x - 4, 31, x - 2, 31, x - 2, 35);
    if (f) {
      p(seam, 0, 42, 4, 43, x - 2, 41, x - 3, 44, 0, 44);
      if (crop) {
        r(light, 2, 47, 1, 3);
        r(dark, 0, 52);
      }
    } else {
      p(seam, 1, 42, 6, 42, x - 2, 40, x - 4, 43, 5, 44);
      r(shine, x - 2, 34, 1, 4);
    }
    // Tension seams follow the deltoids and the lower edge of the chest.
    const ridge = rear ? lat : pec;
    p(seam, 1, 41 + ridge / 2, x - 2, 39, x - 2, 41, 4, 44 + ridge / 2, 1, 43 + ridge / 2);
    p(shine, 3, 37, x - 4, 34, x - 6, 36, 3, 38);
    if (ridge > 1) p(seam, x - 3, 41, x - 2, 42, waist - 2, 49, waist - 4, 48);
    if (size.core > 0.05 || definition.core > 0.14) {
      for (let i = 0; i < 2; i++) r(crop ? shade : seam, 2, 47 + i * 4, Math.min(5, waist - 3));
      r(crop ? shade : seam, 0, 46, 1, 7);
    }
    if (rear) {
      p(accent, 0, 29, 6, 29, x - 2, 32, x - 1, 39, waist - 1, 48, 0, 51);
      p(seam, 0, 32, x - 4, 35, x - 2, 38, 4, 44, 1, 49);
      p(under, 1, 34, x - 4, 36, 3, 40);
      p(shine, 6, 29, x - 2, 31, x - 3, 33, 6, 31);
      if (scap) p(shine, 1, 33, 5 + scap, 31, x - 2, 34, 5, 36 + scap, 2, 36);
      if (wings) p(seam, x - 1, 36, waist, 48, waist - 4, 48, waist - 3, 44);
      r(navy, 1, 56, hip - 2, 3);
      p(slate, 1, 60, hip - 3, 59, hip - 4, 62, 4, 63);
      if (!pose.legs) r(ink, 1, shortHem - 2, Math.max(6, hip - 3));
      r(shade, Math.floor(thigh / 2) + 4, 80, 3);
    }
    if (!rear) {
      // Two-tone side gusset follows the selected kit and torso contour.
      if (!crop) {
        p(navy, x - 1, 40, waist, 50, hip - 1, 54, hip - 3, 54, waist - 2, 49);
        p(shine, waist - 1, 48, hip - 1, 54, hip - 2, 54, waist - 2, 49);
        p(seam, 0, 53, waist - 5, 50, waist - 4, 51, 3, 53);
      } else {
        r(shine, 0, 44, rib, 0.5);
        p(seam, x - 1, 37, x, 40, x - 3, 43, x - 5, 43);
      }
      // Contrast binding, tapered side panels and a stitched hem.
      p(navy, 6, 29, 7, 29, 5, 35, 1, 36, 5, 34);
      p(seam, x - 2, 34, x, 39, waist, 48, waist - 1, 46);
      p(shine, x - 2, 32, x - 1, 34, x - 1, 37, x - 2, 36);
      if (!crop) {
        p(seam, waist - 1, 49, hip - 1, 54, hip - 4, 54);
        p(shine, waist - 1, 50, hip - 2, 54, hip - 3, 54);
        r(navy, 0, 54, hip - 1, 1);
      }
    }
    r(slate, 0, bottom, hip - 1, 2);
  });
  r(accent, -2, 55 - bob, 4, 2);
  if (!rear) {
    // Exposed collarbone and contrast binding follow the cut of the top.
    // Printed and seasonal jerseys keep their own bib and neckline clear.
    const scoop = f && crop && !a.wear.jacket && !a.wear.jersey && !season;
    const depth = scoop ? 38 : tee ? 32 : 35;
    sides((right) => {
      p(ink, 0, 26, neck + 0.5, 25, neck + 0.5, 28, 7, 29, 6, 33, 4, depth - 0.5, 0, depth + 1);
      p(base, 0, 25, neck, 25, neck, 28, 6, 29, 5, 32, 3, depth - 0.5, 0, depth);
      p(shade, 0, 25, neck, 25, neck, 28, 2, 30, 0, 31);
      p(dark, 0, 25, neck, 25, neck - 1, 27, 0, 28);
      p(light, neck - 0.5, 28, 5.5, 29, 4, 29.5, 3, 30);
      if (!tee) {
        p(shade, 1, 32, 3, 31, 5, 31, 3, 31.5, 1, 32.5);
        p(light, 1.5, 32.5, 4.5, 32, 3, 32.5, 2, 33);
      }
      if (!tee) {
        // Flatlock seams trace the armhole on the expanded chest.
        const edge = chestEdge;
        p(ink, edge - 2, 30, edge, 30, edge, 34, edge + 1, 38, edge - 1, 36);
        p(accent, edge - 4, 31, edge - 2, 31, edge - 1, 36, edge - 2, 35);
        p(shine, edge - 3, 31, edge - 2, 31, edge - 2, 34);
      }
      if (scoop) {
        // A high-support scoop with a soft central shadow and a narrow piped edge.
        p(shade, 0, 36, 1.5, 34.5, 0.5, 36.5, 1, 38, 0, 38);
        p(light, 1.5, 35, 3, 33.5, 4, 33.5, 3, 35, 1.5, 36);
        p(seam, 0, 39, 3, 38, 5, 35, 6, 30, 8, 30, 7, 35, 4.5, 39, 0, 40);
        p(shine, 0, 39, 3, 38, 5.5, 33, 6, 30, 6.5, 30, 6, 34, 4, 38.5, 0, 39.5);
        p(accent, 5, 38, 7, 33, 8, 31, 10, 36, 9, 40, 2, 42);
        p(shine, 7, 30, 8, 30, 7.5, 33, 6, 36);
        p(shine, 6, 38.5, 8, 37.5, 9, 38, 7, 39);
        p(seam, 0, 42, 5, 42, 9, 40, 8, 42, 5, 43, 0, 43);
        r(navy, 0, 43, Math.min(10, waist + 0.5), 2.5);
        r(accent, 0, 43.5, Math.min(9, waist), 0.5);
      } else if (!tee) {
        p(right ? shine : seam, 7, 30, 8, 30, 7, 34, 4, 36, 0, 37, 4, 35);
      }
    });
    if (scoop) {
      r(cream, -1, 43.5, 2, 1);
    } else {
      // Split sun stitch.
      p(cream, 3, 39, 5, 36.5, 6, 36.5, 4, 39);
      p(cream, 5, 39, 7, 36.5, 8, 36.5, 6, 39);
    }
    {
      r(cream, -2, 55 - bob, 1, 2.5);
      r(cream, 0.5, 55 - bob, 1, 3.5);
    }
  } else {
    r(navy, -5, 29, 10, 2);
    r(shine, -1, 33, 2, 4);
  }

  if (a.wear.jacket) {
    sides(() => {
      p(navy, 0, 33, 6, 27, shoulder, 31, waist - 1, 48, hip - 1, 54, 0, 54);
      p(accent, 1, 33, 6, 28, shoulder - 1, 32, waist - 2, 47, hip - 2, 52, 1, 52);
      p(seam, 0, 34, 5, 27, 10, 29, 5, 35);
      r(shine, 1, 33, 1, 19);
      p(navy, 4, 48, 8, 44, 8, 46, 4, 50);
    });
  }
  if (season) {
    // The seasonal jersey follows the existing garment cut, including crops.
    sides(() => {
      const edge = Math.min(10, waist);
      if (season.pattern === 'stripe') {
        r(navy, 0, 37, edge, 5);
        r(season.trim, 0, 37, edge);
        r(season.trim, 0, 41, edge);
      } else if (season.pattern === 'wings') {
        p(navy, 1, 38, edge, 35, edge - 2, 39, 2, 42);
        p(season.trim, 1, 39, edge, 36, edge - 1, 37, 1, 40);
        p(season.trim, 3, 42, edge, 39, edge - 2, 42, 3, 43);
      } else {
        p(navy, 0, 41, edge, 36, edge, 40, 0, 45);
        p(season.trim, 0, 42, edge, 37, edge, 38, 0, 43);
      }
      if (!crop) {
        p(seam, 0, 46, edge - 2, 42, edge - 4, 45, 0, 48);
        r(season.trim, 0, 52, waist - 1, 1);
      }
    });
    p(ink, -3, 39, 0, 36, 3, 39, 0, 42);
    r(season.trim, -0.5, 37, 1, 4);
    r(cream, -1.5, 38.5, 3, 1);
  }
  if(a.wear.jersey)print(ctx,a.wear.jersey,waist,shoulder,rear,density);
  if (a.wear.belt) {
    r(ink, -waist - 1, 48, waist * 2 + 2, 7);
    r('#673739', -waist, 49, waist * 2, 5);
    r('#dc9d55', -4, 49, 8, 5);
    r(ink, -2, 50, 4, 3);
    r(cream, -3, 49, 6);
  }
  // Moving limbs share the same proportions, clothing and wrist anchors as the standing portrait.
  for (const side of [-1, 1]) {
    const path = side === 1 ? pose.right : pose.left;
    if (!path) continue;
    const [e, w] = path,
      joint: [number, number] = [side * (shoulder - 1), 35];
    for (const border of [true, false]) {
      const col = border ? ink : base,
        d = border ? 2 : 0;
      stroke(ctx, col, joint, e, arm + d);
      stroke(ctx, col, e, w, forearm + d);
      disk(ctx, col, ...joint, Math.ceil(arm / 2) + d / 2);
      disk(ctx, col, ...e, Math.ceil(forearm / 2) + d / 2);
      disk(ctx, col, ...w, 3 + d / 2);
      if (tee)
        stroke(ctx, border ? ink : accent, joint, [(joint[0] + e[0]) / 2, (35 + e[1]) / 2], arm + 1 + d);
    }
    stroke(ctx, tee ? shine : light, [joint[0], 33], [(joint[0] + e[0]) / 2, (35 + e[1]) / 2 - 2], 2);
    stroke(ctx, shade, e, [w[0], w[1] + 1], 2);
    disk(ctx, a.wear.band === 1 ? accent : slate, e[0] * 0.27 + w[0] * 0.73, e[1] * 0.27 + w[1] * 0.73, 3);
    wristwear(ctx, a.wear, e[0] * 0.27 + w[0] * 0.73, e[1] * 0.27 + w[1] * 0.73, side === 1, accent);
    disk(ctx, base, ...w, 3);
    r(light, w[0] - 1, w[1] - 2, 3, 1);
  }
  head();
  pose.prop?.(ctx);
  ctx.restore();
}
