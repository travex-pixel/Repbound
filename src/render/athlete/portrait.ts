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
  ['#19172a', '#30263b', '#49405a'],
  ['#3e2431', '#703831', '#9c5d3c'],
  ['#884a2e', '#c37740', '#ffa855'],
  ['#975e3e', '#e4aa5a', '#ffde8c'],
  ['#7d3131', '#b34a2e', '#f47a3d'],
  ['#54506a', '#85859d', '#cfced4'],
  ['#392949', '#623971', '#a667a4'],
  ['#20374a', '#335b6d', '#55939d'],
];
export type Action = 'idle' | 'proud' | 'stride' | 'wave' | 'rest';

// Early changes survive rounding. Later development tapers without a cut-off.
// These are visual proportions, never estimates of actual body composition.
export function proportions(a: HeroAppearance, m: Morphology) {
  const { size: s } = muscleMorphOf(m);
  const f = a.frame === 'female',
    b = (a.build - 0.5) * 5;
  const growth = (v: number, max: number) => Math.round(max * Math.sqrt(v));
  return {
    shoulder: Math.round((f ? 12 : 14) + b) + growth(0.55 * s.shoulders + 0.25 * s.back + 0.2 * s.chest, 7),
    waist: Math.round((f ? 8 : 10) + b) + growth(s.core, 3),
    hip: Math.round((f ? 13 : 12) + b) + growth(s.glutes, 3),
    arm: Math.round((f ? 5 : 6) + b * 0.4) + growth(s.arms, 6),
    forearm: Math.round(5 + b * 0.35) + growth(s.forearms, 4),
    thigh: Math.round((f ? 11 : 10) + b * 0.6) + growth(s.thighs, 6),
    calf: Math.round(7 + b * 0.4) + growth(s.calves, 5),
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
  frame = 0
) {
  const a = appearanceOf(appearance);
  const f = a.frame === 'female';
  const [light, base, shade, dark] = skin[a.skinTone % skin.length];
  const [shine, accent, seam] = kits[a.wear.color % kits.length];
  const [locks, tuft, glint] = hair[a.hairColor % hair.length];
  const { rect: r, poly: p } = paintTools(ctx);
  const { shoulder, waist, hip, arm, forearm, thigh, calf } = proportions(a, morphology);
  const phase = Math.sin((frame * Math.PI) / 8);
  const stride = action === 'stride' ? Math.round(phase * 3) : 0;
  const cheer = action === 'proud' || action === 'wave';
  const dip = action === 'rest' ? 2 : Math.round(phase * 0.8);
  const bob = Math.max(-1, dip + Math.round((0.5 - a.height) * 5));
  const sides = (draw: (right: boolean) => void) => {
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      draw(sign === 1);
      ctx.restore();
    }
  };
  ctx.save();
  ctx.translate(40, 0);
  sides((right) => {
    const step = Math.max(0, right ? stride : -stride);
    const foot = Math.ceil(thigh / 2) + 3 + (stride ? step : 0);
    const leg = a.wear.bottom !== 'shorts';
    const c = leg ? navy : base,
      edge = leg ? ink : shade;
    const outer = Math.max(hip, thigh + 2);
    const knee = foot - 1;
    const shin = knee + Math.floor(calf / 2);
    // Quads, knee and calf share a contour under both shorts and tights.
    p(
      ink,
      0,
      56,
      hip,
      56,
      outer + 1,
      65,
      outer,
      73,
      knee + 4,
      81,
      shin + 1,
      87,
      foot + 3,
      99,
      foot - 3,
      99,
      knee - Math.ceil(calf / 2),
      87,
      knee - 4,
      80,
      1,
      72
    );
    p(
      c,
      1,
      58,
      hip - 1,
      58,
      outer,
      65,
      outer - 1,
      73,
      knee + 3,
      81,
      shin,
      87,
      foot + 2,
      98,
      foot - 2,
      98,
      knee - Math.ceil(calf / 2) + 1,
      87,
      knee - 3,
      80,
      2,
      72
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
      knee - Math.ceil(calf / 2) + 1,
      87,
      knee - 3,
      80,
      2,
      72
    );
    r(leg ? slate : light, outer - 4, 69, 2, 6);
    r(leg ? slate : light, shin - 2, 85, 1, 5);
    r(edge, knee - 2, 80, 4, 1);
    if (leg) r(accent, outer - 2, 65, 1, 7);
    const y = 98 - step * 2;
    r(cream, foot - 2, y - 4, 5, 5);
    r(accent, foot - 2, y - 3, 5);
    p(ink, foot - 4, y - 1, foot + 3, y - 1, foot + 5, y + 1, foot + 9, y + 3, foot + 9, y + 7, foot - 4, y + 7);
    r(slate, foot - 3, y, 6, 3);
    r(accent, foot - 3, y + 2, 5, 2);
    r(cream, foot - 3, y + 4, 11, 2);
    r(cream, foot + 1, y + 1, 3);
    r(ink, foot + 6, y + 5, 2);
    if (!leg) {
      p(ink, 0, 53, hip, 53, outer + 1, 68, 2, 71, 0, 66);
      p(navy, 0, 55, hip - 1, 55, outer, 67, 3, 69, 0, 64);
      p(slate, hip - 4, 57, hip - 1, 57, outer - 1, 66, outer - 4, 67);
      r(accent, outer - 3, 63, 2, 4);
      r(ink, 4, 60, 1, 4);
    }
  });
  ctx.translate(0, bob);
  // Neck and shoulder girdle
  r(ink, -5, 23, 10, 12);
  r(shade, -4, 24, 8, 10);
  r(dark, -4, 26, 8, 3);
  const crop = a.wear.top === 'sports-top';
  const tee = a.wear.top === 'tee';
  sides((right) => {
    const x = shoulder,
      elbow = x + Math.round(arm / 2) + 1;
    const raised = action === 'wave' && right;
    const flex = action === 'proud';
    const inner = elbow - Math.floor(forearm / 2);
    const far = elbow + Math.ceil(forearm / 2);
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
        y - radius,
        e + 2,
        y - 3,
        e + 3,
        y + 3,
        e - 6,
        y + radius + 1,
        x - 1,
        41,
        4,
        39
      );
      p(base, 4, 29, x, 31, e - 6, y - radius + 1, e + 2, y - 1, e + 2, y + 2, e - 6, y + radius, x, 40, 4, 38);
      p(shade, x - 2, 35, e - 6, y + 2, e, y + 1, e - 6, y + radius, x, 40);
      r(light, e - 8, y - radius + 2, 4, 1);
      if (tee) {
        p(ink, x - 6, 29, x + 4, 30, x + 3, 41, x - 2, 41);
        p(accent, x - 6, 30, x + 3, 31, x + 2, 40, x - 2, 40);
      }
      const radiusF = Math.min(5, Math.ceil(forearm / 2));
      p(ink, e - radiusF, y - 2, wrist - 3, wy, wrist + 3, wy, e + radiusF, y - 5, e + 3, y + 3, e - 2, y + 4);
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
      return;
    }
    p(ink, 4, 28, x, 31, x + arm, 35, x + arm + 1, 42, far, 48, inner - 1, 49, x - 3, 40, 0, 39);
    p(base, 4, 29, x, 32, x + arm - 1, 36, x + arm, 42, far - 1, 47, inner, 48, x - 2, 39, 0, 38);
    p(shade, x - 1, 34, x + 2, 41, elbow, 46, inner, 48, x - 2, 41);
    r(tone, x + 1, 35, 3, 2);
    r(light, x + arm - 2, 39, 1, 4);
    r(shade, elbow - 2, 43, 2, 2);
    {
      const wrist = elbow + (right ? stride : -stride);
      p(
        ink,
        inner - 1,
        46,
        far,
        45,
        far + 1,
        51,
        wrist + 3,
        59,
        wrist + 4,
        65,
        wrist,
        68,
        wrist - 4,
        66,
        wrist - 3,
        58,
        inner - 2,
        51
      );
      p(
        base,
        inner,
        47,
        far - 1,
        46,
        far,
        51,
        wrist + 2,
        59,
        wrist + 3,
        64,
        wrist,
        67,
        wrist - 3,
        65,
        wrist - 2,
        58,
        inner - 1,
        51
      );
      r(shade, inner, 48, 2, 5);
      r(tone, far - 2, 48, 1, 5);
      r(shade, wrist - 2, 62, 2, 3);
      r(dark, wrist - 1, 65, 3);
      r(base, inner, 46, Math.max(2, far - inner - 1), 3);
      r(ink, wrist - 3, 57, 6, 4);
      r(right ? accent : slate, wrist - 3, 58, 6, 2);
    }
    if (tee) {
      p(ink, x - 4, 31, x + arm, 34, x + arm + 2, 42, x - 1, 43);
      p(accent, x - 4, 31, x + arm - 1, 35, x + arm + 1, 41, x - 1, 42);
    }
  });
  sides((right) => {
    const x = shoulder;
    const bottom = 55 - bob;
    const under = crop ? base : accent;
    p(ink, 0, 34, 7, 28, x - 1, 30, x + 1, 40, waist + 1, 50, hip, 58 - bob, 0, 58 - bob);
    p(under, 0, 35, 7, 29, x - 2, 31, x, 40, waist, 50, hip - 1, bottom, 0, bottom);
    p(crop ? shade : seam, x - 4, 38, x, 40, waist, 50, hip - 1, bottom, waist - 3, bottom, waist - 3, 48);
    if (crop) {
      p(accent, 0, 34, 7, 29, x - 2, 31, x, 40, x - 2, 44, 0, 44);
      r(navy, 0, 43, x - 2, 3);
      r(shade, 0, 50, 1, 2);
    }
    if (!crop) {
      p(seam, waist - 1, 49, waist - 1, bottom, 2, bottom, 5, 52, 3, 52);
      if (right) p(shine, x - 3, 38, x - 1, 37, x - 2, 43, waist - 3, 47);
      else p(seam, 1, 42, x - 3, 40, x - 3, 44, 4, 44);
    }
    p(right ? shine : seam, 7, 29, x - 2, 31, x - 4, 35, 8, 32);
    p(navy, 0, 34, 6, 29, 8, 29, 5, 35, 0, 37);
    r(slate, 0, bottom, hip - 1, 2);
  });
  r(accent, -2, 55 - bob, 4, 2);
  r(cream, 4, 38, 3, 2);
  r(cream, 5, 37);

  // A small tilt on a greeting, a quiet blink in the idle loop.
  ctx.translate(action === 'wave' ? 1 : 0, action === 'rest' ? 1 : 0);
  const style = a.hairStyle % 6;
  if (style === 2 || style === 4) {
    r(ink, -6, 2, 12, 8);
    r(locks, -5, 3, 10, 7);
    r(tuft, -3, 4, 6, 2);
    if (style === 4) {
      p(ink, -6, 6, -12, 7, -16, 15, -14, 23, -16, 30, -9, 27, -9, 20, -8, 12);
      p(tuft, -7, 7, -12, 9, -15, 15, -13, 22, -14, 28, -10, 26, -10, 16);
      r(locks, -12, 16, 2, 9);
      r(glint, -13, 12, 1, 4);
    }
  }
  const jaw = (f ? 5 : 6) + ((a.faceShape % 3) - 1);
  sides((right) => {
    p(ink, 0, 7, 7, 8, 10, 13, 10, 18, 11, 18, 11, 22, 9, 22, jaw + 1, 26, 3, 28, 0, 28);
    p(base, 0, 8, 7, 9, 9, 13, 9, 19, 10, 19, 10, 21, 8, 21, jaw, 25, 3, 27, 0, 27);
    p(shade, 8, 12, 9, 16, 8, 21, jaw, 25, 3, 27, 0, 27, 0, 26, 4, 25, 7, 21);
    if (right) r(light, 5, 14, 2, 3);
    const blink = frame % 39 === 33 || action === 'rest';
    r(locks, 2, 16, 5, 1);
    r(locks, 2, 17, 2);
    if (!blink) {
      r(cream, 2, 18, 5, 3);
      r(ink, 3, 18, 3, 3);
      r('#fff7db', 4, 18);
      if (f) r(ink, 6, 17, 2);
    } else r(ink, 2, 19, 5);
    if (a.mark === 2) {
      r(dark, 5, 22);
      r(dark, 7, 21);
    }
    if (a.facialHair) p(locks, 7, 22, jaw + 1, 25, 3, 28, 0, 28, 0, 26, 4, 25);
  });
  r(shade, -1, 21, 2, 1);
  r(dark, -2, 24, 4);
  if (cheer) {
    r(dark, -3, 23);
    r(dark, 2, 23);
    r(cream, -2, 23, 4);
  }
  if (style === 3) {
    r(locks, -8, 9, 16, 4);
    r(tuft, -6, 8, 12, 3);
  } else {
    const top = style === 1 ? 4 : 6;
    p(ink, -10, 18, -11, 11, -8, 8, -10, 6, -3, 7, 2, top, 9, 7, 11, 12, 9, 18, 7, 14, 3, 13, 1, 15, 0, 13, -6, 14);
    p(locks, -9, 16, -10, 11, -6, 9, -7, 7, -3, 8, 2, top + 1, 8, 8, 10, 12, 9, 16, 6, 12, 0, 12, -6, 13);
    p(tuft, -8, 11, -2, 8, 3, top + 1, 7, 8, 2, 8, -1, 11);
    r(glint, 3, 8, 3);
    if (style === 5) {
      r(ink, -10, 11, 20, 4);
      r(accent, -10, 12, 20, 2);
      r(shine, 3, 12, 4);
    }
    if (style === 1) {
      r(locks, -6, 5, 3, 4);
      r(tuft, -3, 4, 3, 4);
      r(locks, 6, 5, 2, 4);
    }
  }
  ctx.restore();
}
