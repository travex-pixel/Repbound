import type { FullAppearance } from '../../core/character/appearance';
import { paintTools, type Brush } from './landscape';
import { headgear } from './kit';

// The chin and ears stay registered to the rig. Hair tips are free to lag the movement.
export function features(
  ctx: Brush,
  a: FullAppearance,
  skin: string[],
  hair: string[],
  accent: string,
  density: number,
  rear: boolean,
  frame: number,
  smile: boolean,
  miss: boolean,
  moving: boolean
) {
  const { poly: p, rect: r } = paintTools(ctx, density);
  const [light, base, shade, dark] = skin,
    [root, mid, rim] = hair;
  const ink = '#151427',
    white = '#fff6e2',
    f = a.frame === 'female',
    style = a.hairStyle % 6;
  const sway = Math.round(Math.sin(((frame - 2) * Math.PI) / 8) * (moving ? 6 : 2)) / 3;
  const jaw = (f ? 3.25 : 4.2) + [0, 0.4, 0.8, -0.35][a.faceShape % 4];
  const blink = frame % 56 === 26 || (smile && frame % 16 > 10);
  const eyes = ['#824730', '#219293', '#5989c5', '#729143', '#d98027', '#9364bd'][a.eyeColor % 6];
  if (style === 4 || (f && style === 5)) {
    const t = -16 + sway * 1.65;
    p(
      ink,
      -3,
      12,
      -6,
      6,
      -10,
      6,
      -13,
      9,
      -13,
      16,
      t,
      23,
      t - 2,
      24,
      t + 2,
      24,
      t + 1,
      26,
      -10,
      23,
      -8,
      19,
      -8,
      12
    );
    p(root, -5, 11, -7, 7, -10, 7, -12, 10, -12, 17, t, 23, -11, 21, -9, 18, -9, 11);
    p(mid, -6, 10, -9, 7, -11, 9, -12, 18, t, 22, -11, 19, -10, 11);
    p(rim, -8, 7, -11, 9, -11, 13, -10, 10);
    p(accent, -8, 11, -6, 7, -5, 8, -7, 12);
  } else if (f && style === 2) {
    p(ink, -6, 10, -7, 6, -5, 3, 0, 3, 2, 6, 1, 9);
    p(mid, -6, 8, -6, 6, -4, 4, 0, 4, 1, 7, -3, 5);
    r(rim, -5, 5, 2, 0.66);
  } else if (f && style === 1) {
    for (let i = 0; i < 6; i++) {
      const x = -6 - i * 0.7 + (sway * i) / 4;
      const y = 18 + i * 2.6;
      p(ink, x - 2, y, x + 1, y - 1, x + 2, y + 2, x, y + 4, x - 2, y + 2);
      p(i === 5 ? accent : mid, x - 1.66, y, x + 1, y + 1, x, y + 3);
    }
  } else if (f) {
    const h = style === 3 ? 25 : 34 + sway;
    // Only the rear curtain covers the nape. Keep the front locks clear of
    // the neck, necklace and shirt collar even at full swing.
    if (rear) {
      p(ink, -7, 12, 7, 12, 8, h - 6, 7, h, 4, h - 2, -2, h + 1, -8, h - 1);
      p(root, -6, 13, 6, 13, 7, h - 2, 4, h - 4, -2, h, -7, h - 2);
      p(mid, -4, 18, -1, 21, 0, h - 3, -3, h - 7);
    }
    for (const sign of [-1, 1]) {
      const tip = h - (sign === 1 ? 2 : 0);
      const edge = 8 + sign * sway;
      ctx.save();
      ctx.scale(sign, 1);
      p(ink, 4, 13, 7, 12, edge, tip - 6, edge + 2, tip - 2, edge, tip - 3, edge, tip + 1, 5, tip - 4, 4, 21);
      p(
        root,
        5,
        14,
        6.66,
        15,
        edge - 0.66,
        tip - 6,
        edge + 1,
        tip - 3,
        edge - 1,
        tip - 5,
        edge - 0.66,
        tip - 1,
        5.66,
        tip - 5
      );
      p(mid, 6, 16, edge - 1, tip - 7, edge, tip - 4, 6, tip - 6);
      if (style === 0) p(rim, 6, 21, 7, 24, 6.66, 27);
      ctx.restore();
    }
  }
  const crop = !f && style === 3;
  p(
    ink,
    -6,
    18,
    -7,
    12,
    -5,
    9,
    1,
    7,
    6,
    10,
    7,
    16,
    6,
    20,
    jaw,
    22,
    1.6,
    24.66,
    -1.3,
    24.66,
    -jaw,
    22,
    -6,
    20
  );
  for (const x of [-6, 6]) {
    r(ink, x - 1, 16, 2.33, 4);
    r(shade, x - 0.66, 16.66, 1.66, 2.66);
    r(light, x - 0.66, 16.66, 1.33, 0.66);
  }
  if (!rear) {
    p(
      shade,
      -5.66,
      13,
      0,
      9,
      5.66,
      12,
      5.33,
      19,
      jaw - 0.33,
      21.66,
      1.33,
      24,
      -1,
      24,
      -jaw + 0.33,
      21.66,
      -5.33,
      19
    );
    p(base, -4.66, 14, 1, 10, 5.33, 14, 5.33, 19, jaw - 0.33, 21.66, 1.33, 24, -0.33, 23.66, -3.66, 20.66);
    p(light, 1, 12, 4.66, 13, 5, 16, 3, 15, 1, 15.33);
    p(light, 1.66, 19, 5, 18.33, 4, 20.33, 1.33, 21);
    p(light, 0, 22.33, 2.66, 22.33, 1, 23.66);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      const y = 15.33 + (miss ? -0.66 : a.browStyle === 1 ? 0.33 : a.browStyle === 2 ? -0.33 : 0);
      p(root, 0.8, y, 3.66, y - 0.8, 5, y - 0.33, 3.33, y, 0.8, y + (f ? 0.53 : 0.86));
      const lid = 16.66 + (a.eyeShape === 1 ? -0.33 : a.eyeShape === 2 ? 0.33 : 0);
      if (blink) p(ink, 1, 18, 2.66, 16.66, 4.66, 17.33, 2.66, 17.66);
      else {
        const h = f ? 19 : 18.66;
        p(white, 1.33, lid + 0.33, 4.66, lid, 4, h, 1.66, h);
        r(eyes, 1.66, lid, 2.33, h - lid + 0.33);
        r(ink, 2, lid, 1.66, h - lid);
        p(
          ink,
          1,
          lid + 0.33,
          3.66,
          lid - 0.66,
          5.33,
          lid - (f ? 1 : 0.33),
          4.33,
          lid + 0.33,
          2,
          lid + 0.33,
          1,
          lid + 1
        );
        r(white, s === 1 ? 3.33 : 1.66, lid + 0.33, 0.66, 0.66);
      }
      if (a.mark === 2) {
        r(dark, 3, 19, 0.5, 0.5);
        r(dark, 4, 19.66, 0.5, 0.5);
      }
      if (a.facialHair > 0)
        p(
          a.facialHair === 1 ? dark : root,
          0,
          24,
          1,
          22.66,
          jaw - 0.66,
          21.33,
          5,
          19,
          jaw,
          22,
          1.66,
          24.33,
          0,
          24.33
        );
      ctx.restore();
    }
    p(shade, 0, 17.33, -0.66, 19.66, 1, 20, 0.66, 19.33);
    r(light, 0, 19, 1, 0.66);
    if (a.noseStyle) r(dark, -0.66, 19.66, a.noseStyle * 0.66, 0.33);
    if (a.mark === 0) r(white, -5, 19, 2.33, 1);
    if (a.mark === 3) p(dark, -4, 18, -3.66, 18, -3, 21);
    if (a.mark === 4) r(dark, -4, 19, 0.66, 0.66);
    if (a.facialHair === 3) r(root, -2, 20.33, 4, 1);
    if (miss) r(dark, -0.66, 20.66, 1.66, 1.66);
    else if (smile || a.mouthStyle === 1) {
      p(dark, -2.33, 20.66, 2.66, 20.66, 1, 22.66, -1, 22.66);
      r(white, -1.66, 20.66, 3.66, 1);
    } else {
      p(dark, -1.66, 21, 1, 21, 2.33, a.mouthStyle === 2 ? 21 : 20, 1.33, 21.66, -1.33, 21.66);
      if (f) r('#d47565', -0.66, 21.66, 1.66, 0.33);
    }
  } else {
    p(root, -6, 14, 6, 14, 5, 20, 1, 23, 0, 22, -3, 23, -5, 20);
    p(mid, -6, 13, 5, 16, 1, 20, -3, 18, -2, 21, -5, 19);
  }
  // Crown, parting and separate clusters of reflected light.
  p(
    ink,
    -6,
    18,
    -7.66,
    13,
    -6.33,
    9,
    -2,
    6,
    3,
    6,
    6.66,
    9,
    7.33,
    13,
    6,
    18,
    4.66,
    14,
    3.66,
    12,
    -3,
    14,
    -5,
    14
  );
  if (crop) {
    p(mid, -7, 13, -5.66, 9, -1, 7, 3, 7, 5, 9, 1, 9, -3, 10);
    r(rim, -4, 9, 2, 0.66);
  } else if (!f && style === 2) {
    for (const [x, y] of [
      [-6, 10],
      [-4, 7],
      [-1, 6],
      [2, 7],
      [5, 9],
      [2, 10],
      [-3, 11],
    ]) {
      p(ink, x - 2, y + 3, x - 3, y, x - 1, y - 2, x + 2, y - 2, x + 3, y + 1, x + 1, y + 4);
      p(mid, x - 2, y + 2, x - 2, y, x, y - 1.33, x + 2, y - 1, x + 1, y, x, y + 0.33);
      r(rim, x - 1, y - 1, 1, 0.66);
    }
  } else {
    const messy = !f && style === 1;
    if (messy)
      p(
        ink,
        -6,
        16,
        -9,
        12,
        -7,
        12,
        -8,
        8,
        -5,
        9,
        -5,
        5,
        -3,
        7,
        1,
        4.66,
        0,
        6,
        6,
        5,
        5,
        7,
        9,
        8,
        6,
        10,
        8,
        14,
        6,
        13
      );
    p(root, -7, 13, -5, 9, -2, 7, 3, 6.66, 6, 9, 7, 14, 3, 11, -1, 13, -4, 12);
    p(mid, -7, 13, -4, 8, 0, 7, 3, 7.33, -2, 9, -4, 12, -3, 10);
    p(rim, -6, 11, -4, 8.66, -1, 8, -4, 9.66);
    r(rim, -3, 10, 1.33, 0.66);
    p(mid, 2, 8, 5, 8.66, 6.66, 12, 5, 10.33, 4, 11);
    p(rim, 4, 8, 6, 9.66, 6.33, 11, 5, 9.66);
    if (!rear) {
      p(ink, 2, 10, -1, 13, -5, 14.66, -4.33, 19, -6, 16, -5, 11);
      p(mid, 2, 9, 0, 11, -4.66, 13.33, -2.33, 11);
      if (messy || style === 3) p(ink, 2, 10, 1.66, 13, -1.33, 16, 0, 13, -3, 14);
      if (f || style === 0) {
        p(ink, 2.33, 9, 5, 11, 6, 15, 5.66, 21 + sway, 5, 15, 3, 12);
        p(mid, 3.33, 10, 5, 12, 5.66, 16, 4.33, 13);
        p(ink, -6, 14, -5, 15, -5, 20, -6, 23 + sway, -5.66, 19);
      }
    }
  }
  if (style === 5 && !a.wear.headwear) r(accent, -6, 12, 12, 1.66);
  ctx.save();
  ctx.translate(0, 6);
  ctx.scale(0.63, 0.66);
  if (a.wear.tie && a.wear.headwear !== 'cap') {
    p(ink, -9, 7, -15, 4, -14, 11, -11, 10, -13, 16, -10, 14, -8, 10, -5, 12, -4, 6);
    p(accent, -9, 8, -14, 5, -13, 10, -10, 9, -12, 14, -9, 13, -8, 9, -6, 11, -5, 7);
    r('#fff3d5', -10, 7, 2, 2);
    r('#fff3d5', -13, 7, 2, 0.66);
  }
  headgear(ctx, a.wear, accent, rear);
  ctx.restore();
}
