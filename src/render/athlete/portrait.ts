import { coast, sleeve as armSleeve } from './coast';
import { finishKit, hemDetail, shape } from './fit';
import { cloth, print, tailored, trimLeg } from './collections';
import { edition } from './seasons';
import { floorPose } from './floor';
import { features } from './features';
import { bottoms, sneaker, tailoring, segment } from './track';
import { wrist as wristwear } from './kit';
import { stroke, disk, choreography, type Pose } from './actions';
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
  ['#ffcb88', '#ee7335', '#a34232'],
  ['#c6fff0', '#45d6bf', '#137484'],
  ['#fff7db', '#ffda5f', '#d18e37'],
  ['#ffd1c5', '#d76a80', '#803652'],
  ['#ebf7ff', '#77acff', '#485ca4'],
  ['#fff9ff', '#c998fa', '#7c56ac'],
  ['#fffaf0', '#e3d4bd', '#a48e81'],
  ['#717786', '#343744', '#1c1c2b'],
  ['#b5c390', '#667655', '#344340'],
  ['#e2b8aa', '#976d68', '#5e4349'],
  ['#ffffff', '#f8f6ef', '#a5afc4'],
  ['#ffe6dd', '#df9eac', '#974f69'],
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
    b = (a.build - 0.5) * 3.4;
  const scale = shape[a.growthStyle ?? 'Athletic'].width;
  const fullness = (value: number, limit: number) =>
    Math.round(2 * limit * scale * (0.7 * contour(value) + 0.3 * value)) / 2;
  const growth = (v: number, max: number) => Math.round(2 * scale * max * Math.pow(v, 0.52)) / 2;
  return {
    shoulder:
      Math.round((f ? 10 : 11.5) + b) +
      growth(0.62 * s.shoulders + 0.25 * s.back + 0.13 * s.chest, f ? 4 : 5),
    waist: Math.round((f ? 7.5 : 9) + b) + growth(s.core, 2),
    hip: Math.round((f ? 11 : 10) + b) + growth(s.glutes, 3),
    arm: Math.round((f ? 5 : 6) + b * 0.4) + fullness(s.arms, 3.65),
    forearm: Math.round((f ? 4.8 : 5.8) + b * 0.35) + growth(s.forearms, 2.7),
    thigh: Math.round((f ? 10 : 9) + b * 0.6) + fullness(s.thighs, 4.35),
    calf: Math.round((f ? 6 : 7) + b * 0.4) + growth(s.calves, 3),
  };
}

const ink = '#17172b',
  navy = '#272b45',
  cream = '#fff2d2';

export function portrait(
  ctx: Brush,
  appearance: HeroAppearance,
  morphology: Morphology,
  action: Action = 'idle',
  frame = 0,
  miss: boolean | 'long' = false,
  rear = false,
  sourceDensity?: number,
  customPose?: Pose
) {
  const a = appearanceOf(appearance);
  const fit = shape[a.growthStyle];
  a.wear = tailored(a.wear);
  const f = a.frame === 'female';
  const [light, base, shade, dark] = skin[a.skinTone % skin.length];
  const season = a.wear.lakeKit && edition(a.wear.lakeKit);
  const [shine, accent, seam] = a.wear.jersey
    ? cloth[a.wear.jersey]
    : season
      ? [season.light, season.main, season.shadow]
      : kits[a.wear.color % kits.length];
  const trainer = a.wear.trainers
    ? cloth[a.wear.trainers][4]
    : season && a.wear.shoes === undefined
      ? season.trim
      : kits[(a.wear.shoes ?? a.wear.color) % kits.length][1];

  const density = sourceDensity ?? Math.max(1, Math.abs(ctx.getTransform().a));
  const tools = paintTools(ctx, density);
  const { rect: r, poly: p } = tools;
  const detail = morphology.muscles?.detail;
  const bump = (v = 0) => Math.round(12 * fit.contour * contour(v)) / 4;
  const bi = bump(detail?.biceps),
    tri = bump(detail?.triceps),
    quad = bump(detail?.quads),
    ham = bump(detail?.hamstrings);
  const wings = bump(detail?.lats),
    scap = bump(detail?.upperBack),
    trap = bump(detail?.traps);
  const { shoulder, waist, hip, arm, forearm, thigh, calf } = proportions(a, morphology);
  const { size, definition } = muscleMorphOf(morphology);
  const pec = Math.round((f ? 3 : 3.5) * fit.width * Math.sqrt(size.chest));
  const lat = Math.round((f ? 3 : 4) * fit.width * Math.sqrt(size.back));
  const phase = Math.sin((frame * Math.PI) / 8);
  const stride = action === 'stride' ? Math.round(phase * 3) : 0;
  const cheer = action === 'proud' || action === 'wave' || action === 'one';
  const dip = action === 'rest' ? 2 : Math.round(phase * (action === 'idle' ? 1.5 : 2)) / 3;
  const bob = Math.max(-1, dip + Math.round((0.5 - a.height) * 2));
  const longSleeve = ['zip', 'compression', 'hood', 'shrug', 'surf', 'contour'].includes(a.wear.cut ?? '');
  const baggy = a.wear.cut === 'drop' || a.wear.cut === 'loose' || a.wear.cut === 'hood';
  const [panel, pantsBase, fold] =
    a.wear.shorts==='lagoon' ? ['#317bda','#173f99','#151e50'] :
    a.wear.shorts==='solstice' ? ['#cf5347','#772445','#3d193d'] :
    a.wear.shorts==='noel' ? ['#259074','#09504d','#102836'] :
    a.wear.shorts==='sakura'? ['#955680','#603959','#39223f']:a.wear.shorts==='varsity'?['#ffffff','#fff4df','#beab97']:bottoms[a.wear.trouserColor ?? 0] ?? bottoms[0];
  const joggers = a.wear.bottom === 'trousers';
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
    ctx.save();
    ctx.translate(0, 1);
    features(
      ctx,
      a,
      [light, base, shade, dark],
      hair[a.hairColor % hair.length],
      accent,
      density,
      rear,
      frame,
      cheer || action === 'smile',
      !!miss,
      action === 'walk' || action === 'run' || action === 'stride'
    );
    ctx.restore();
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
  const pose =
    customPose ??
    choreography(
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
      const pants = [panel, pantsBase, fold],
        skinLeg = [light, base, shade];
      const hem: [number, number] = [(joint[0] + knee[0]) / 2, (joint[1] + knee[1]) / 2];
      for (const border of [true, false]) {
        segment(
          ctx,
          density,
          joint,
          knee,
          thigh + (joggers ? 1 : 0),
          calf,
          tights || a.wear.halfTights ? pants : skinLeg,
          border
        );
        segment(
          ctx,
          density,
          knee,
          ankle,
          calf + (joggers ? 2 : 0),
          joggers ? 6 : 4,
          tights ? pants : skinLeg,
          border
        );
        disk(ctx, border ? ink : tights ? pantsBase : base, ...knee, Math.round(calf / 2) + (border ? 1 : 0));
        if (!tights && !a.wear.halfTights) segment(ctx, density, joint, hem, thigh + 1, thigh, pants, border);
      }
      stroke(ctx, accent, [joint[0] + sign * 3, 56], [hem[0] + sign * 3, hem[1]], 1);
      if (!tights) r(cream, x - 2, y - 4, 4, 4);
      if (a.wear.hem === 'flare' || a.wear.hem === 'track') {
        for (const outline of [true, false])
          segment(ctx, density, knee, ankle, calf, a.wear.hem === 'flare' ? 12 : 10, pants, outline);
      }
      if (a.wear.warmers)
        segment(
          ctx,
          density,
          [(knee[0] + x) / 2, (knee[1] + y) / 2],
          ankle,
          7,
          7,
          [cream, cream, '#cabec5'],
          false
        );
      sneaker(ctx, a.wear, density, x, y, ...knee, trainer, customPose ? 1 : sign);
    }
    r(pantsBase, -hip, 54, hip * 2, 9);
  } else
    sides((right) => {
      const step = Math.max(0, right ? stride : -stride);
      const foot = thigh * 0.43 + (right ? 6.8 : 4.2) + (stride ? step : 0);
      const leg = a.wear.bottom !== 'shorts';
      const c = leg ? pantsBase : base,
        edge = leg ? fold : shade;
      const outer = Math.max(hip, thigh + 1) + (rear ? ham : quad) * 0.82;
      const knee = foot - (right ? 2.5 : 1.25);
      // Sustained aerobic work produces a higher calf and a tapered knee.
      // Use only the accumulated drawing inputs, never the selected sport.
      const aerobic = Math.min(1, Math.max(0, (definition.calves - 0.2 * size.calves - 0.25) * 3));
      const spring = Math.round(aerobic * fit.width * Math.sqrt(size.calves) * 5) / 2;
      const shin = knee + calf / 2 + 0.75 + spring * 0.16;
      const inside = knee - calf / 2 + 0.6;
      const kneeWidth = 4 + fit.width * size.thighs;
      const tendon = Math.round(fit.width * contour(size.thighs) * 2) / 2 + (rear ? ham * 0.18 : quad * 0.4);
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
        knee + 4 + tendon - spring * 0.25,
        81,
        shin + 1,
        86 - spring * 0.65,
        shin + 0.5,
        89 - spring * 0.65,
        foot + 3,
        99,
        foot - 3,
        99,
        inside + 0.5,
        90,
        inside,
        87,
        inside + 0.5,
        84,
        knee - kneeWidth,
        81,
        3,
        75,
        1,
        70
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
        knee + 3 + tendon - spring * 0.25,
        81,
        shin,
        86 - spring * 0.65,
        shin - 0.5,
        89 - spring * 0.65,
        foot + 2,
        98,
        foot - 2,
        98,
        inside + 1.5,
        90,
        inside + 1,
        87,
        inside + 1.5,
        84,
        knee - kneeWidth + 1,
        81,
        4,
        75,
        2,
        70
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
        inside + 1.5,
        90,
        inside + 1,
        87,
        inside + 1.5,
        84,
        knee - kneeWidth + 1,
        81,
        4,
        75,
        2,
        70
      );
      p(leg ? panel : light, outer - 5, 69, outer - 2, 69, outer - 3, 74, knee, 79);
      if (size.thighs > 0.04) {
        p(edge, knee - 3, 70, knee - 1, 75, knee, 79, knee - 3, 76);
        const line = Math.sqrt(size.thighs) * fit.lines * 2;
        p(leg ? panel : light, knee + 0.5, 67, knee + line, 69, knee + 1, 75, knee, 72);
      }
      if (size.calves > 0.03) p(leg ? panel : light, shin - 3, 84, shin - 1, 87, foot + 1, 92);
      r(leg ? panel : light, outer - 4, 69, 2, 4);
      r(leg ? panel : light, shin - 2, 85, 1, 5);
      if (spring > 0) {
        p(edge, knee - 2, 82, knee + 1, 85, knee, 91, knee - 1, 88);
        p(leg ? panel : light, shin - 3, 83, shin - 1, 85, foot, 92, knee + 1, 90);
      }
      ctx.save();
      ctx.globalAlpha *= Math.min(1, fit.lines * size.thighs * 1.7);
      p(edge, outer - 2, 69, outer - 3, 74, knee, 78, knee + 3, 73);
      p(leg ? panel : light, knee - 3, 71, knee - 1, 72, knee, 76, knee - 2, 75);
      ctx.restore();
      if (rear && ham) {
        p(edge, outer - 3, 68, outer - 2, 73, knee + 2, 79, knee + 1, 78, outer - 4, 73);
        p(leg ? panel : light, knee - 3, 69, knee, 70, knee + 1, 75, knee - 2, 74);
        p(edge, 3, 68, 6 + ham, 71, knee, 80, knee - ham, 78);
        p(leg ? panel : light, outer - 5, 68, outer - 1, 70, knee + 2, 78);
      } else if (!rear && quad) {
        p(edge, outer - 6, 68, outer - 5 + quad, 70, knee + 1, 78, knee + 1, 76);
        p(leg ? panel : light, knee - 4, 72, knee, 77, knee - 2, 79);
      }
      p(edge, knee - 2, 79, knee + 2, 80, knee, 81.5, knee - 2, 81);
      p(leg ? panel : light, knee, 79, knee + 2, 77.5, knee + 2, 80, knee, 80);
      p(edge, knee - 2, 83, knee + 0.5, 88, foot - 1.5, 95, knee - 2, 89);
      p(leg ? panel : light, shin - 2.5, 85, shin - 1, 86, foot + 1, 94, foot, 93);
      if (leg) r(accent, outer - 2, 65, 1, 7);
      const y = 98 - step * 2;
      const shoe = trainer;
      r(cream, foot - 2, y - 4, 5, 5);
      r(accent, foot - 2, y - 3, 5);
      if (joggers) {
        p(
          ink,
          0,
          56,
          hip,
          56,
          outer + 1.5,
          71,
          knee + 5,
          80,
          shin + 2,
          87,
          foot + 3,
          98,
          foot - 3,
          98,
          inside - 1,
          87,
          inside - 1,
          80,
          0,
          68
        );
        p(
          pantsBase,
          0,
          57,
          hip - 1,
          57,
          outer + 0.66,
          71,
          knee + 4,
          80,
          shin + 1,
          87,
          foot + 2,
          97,
          foot - 2,
          97,
          inside,
          87,
          inside,
          80,
          0,
          66
        );
        p(panel, hip - 2, 58, outer, 70, knee + 1, 78, outer - 2, 71, hip - 3, 69);
        p(fold, 1, 61, 5, 68, inside + 1, 79, knee + 2, 82, inside, 81, 1, 69);
        p(panel, shin - 1, 82, shin, 87, foot + 2, 94, knee, 90, shin - 2, 92, knee, 85);
        p(fold, inside, 87, foot + 1, 95, foot - 2, 94);
        r(ink, foot - 3, 95, 6, 2);
        r(panel, foot - 2, 95, 4, 0.66);
      }
      sneaker(ctx, a.wear, density, foot, y, knee, 79, shoe);
      hemDetail(ctx, a.wear, density, foot, knee, [panel, pantsBase, fold]);
      if (a.wear.halfTights) {
        p(pantsBase, 0, 56, hip, 56, outer, 69, knee + 3, 76, 4, 77, 0, 66);
        p(panel, hip - 2, 58, outer - 1, 69, knee + 2, 76, knee, 76, outer - 4, 68);
        p(accent, 3.66, 75, knee + 3, 74, knee + 3, 75, 4, 76);
      } else if (!leg) {
        const hem = shortHem;
        p(ink, 0, 53, hip, 53, outer + 1, hem - 1, 2, hem + 2, 0, hem - 2);
        p(pantsBase, 0, 55, hip - 1, 55, outer, hem - 2, 3, hem, 0, hem - 4);
        p(panel, hip - 4, 57, hip - 1, 57, outer - 1, hem - 3, outer - 4, hem - 2);
        p(accent, hip - 2, 57, hip - 1, 57, outer, hem - 2, outer - 2, hem - 2);
        p(accent, 3, hem - 1, outer - 1, hem - 3, outer - 1, hem - 2, 3, hem);
        p(fold, 1, 59, 4, 63, outer - 2, 64, 4, 64, 2, hem - 2);
        p(panel, hip - 3, 58, 5, 62, hip - 3, 60);
        p(fold, hip - 1, 59, hip - 4, 62, hip - 1, 60);
      }
      if (a.wear.shorts) trimLeg(ctx, a.wear.shorts, outer, hip, knee, density, size.thighs);
    });
  ctx.translate(0, bob - 2);
  // Neck and shoulder girdle
  const neck = f ? 2.6 : 3.3;
  r(ink, -neck - 0.5, 23, neck * 2 + 1, 12);
  r(shade, -neck, 22, neck * 2, 10);
  p(dark, -neck, 22, neck, 22, neck, 24, -neck, 27);
  p(base, neck - 1, 24, neck, 24, neck, 27, 6, 29, 0, 30, -2, 28);
  const crop = a.wear.top === 'sports-top';
  const tee = longSleeve || a.wear.top === 'tee' || a.wear.jacket;
  sides((right) => {
    if (right ? pose.right : pose.left) return;
    const x = Math.min(
        Math.max(shoulder, (f ? 9.5 : 11) + Math.max(pec, lat) + wings * 0.64),
        34 - arm - (tee ? 1 : 0)
      ),
      elbow = Math.max(x + arm * 0.56 + 1.2 + (right ? 0.66 : 0), thigh + 2.5);
    const raised = (action === 'wave'||action === 'one') && right;
    const flex = action === 'proud';
    const inner = elbow - forearm * 0.48;
    const far = elbow + forearm * 0.45;
    const tone = right ? light : base;
    // Raise the upper arm as well as the wrist, keeping a solid elbow seam.
    if (flex || raised) {
      const y = flex ? 30 - Math.round(phase) + (right ? 1 : 0) : 38;
      const e = Math.min(33, x + 13);
      // Build separate upper and lower contours around the same elbow anchors.
      const radius = arm / 2 + 1;
      const peak = Math.min(4, bi * 1.25 + 1.45 * fit.width * size.arms);
      const sweep = Math.min(3.9, tri * 1.25 + fit.width * size.arms);
      const apex = y - radius - peak;
      const low = y + radius + sweep;
      const wrist = action==='one'?e-2:raised ? Math.min(35, e + Math.round(phase * 2)) : e - 6;
      const wy = y - 13;
      p(
        ink,
        4,
        28,
        x + 1,
        30,
        e - 9,
        apex + 1.7 + 0,
        e - 6,
        apex + 0,
        e - 3,
        apex + 0.5 + 0,
        e + 2,
        y - 3,
        e + 3,
        y + 3,
        e - 4,
        low + 1,
        e - 8,
        low + 1,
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
        e - 9,
        apex + 1.7 + 1,
        e - 6,
        apex + 1,
        e - 3,
        apex + 0.5 + 1,
        e + 2,
        y - 1,
        e + 2,
        y + 2,
        e - 4,
        low + 0,
        e - 8,
        low + 0,
        x,
        40,
        4,
        38
      );
      p(shade, x - 2, 35, e - 6, y + 2, e, y + 1, e - 6, low, x, 40);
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
      p(shade, e - 2, y + 2, e + 1, y - 3, wrist, wy, e + radiusF - 1, y - 5, e + 2, y + 2);
      p(light, e - 1, y - 2, e - radiusF + 1, y - 5, wrist - 1, wy + 1);
      p(shade, x, 34, e - 8, y, e - 4, y + 2, e - 8, y + 3);
      p(light, e - 10, y - 2, e - 6, y - radius - bi * 0.8 + 1, e - 4, y - 2);
      if (!longSleeve && fit.lines) {
        const cut = Math.min(1, fit.lines * (size.arms + (detail?.biceps ?? 0)) * 1.35);
        ctx.save();
        ctx.globalAlpha *= cut;
        p(light, e - 9, apex + 3, e - 6, apex + 1, e - 3, apex + 2, e - 5, apex + 3);
        p(shade, e - 10, y - 2, e - 7, y, e - 4, y, e - 2, y - 2, e - 4, y + 1, e - 7, y + 1);
        p(dark, e - 9, low - 1, e - 5, low - 1, e - 2, y + 2, e - 4, low, e - 8, low);
        ctx.restore();
      }
      if (longSleeve) {
        p(accent, x, 32, e - 5, y - radius + 1, e + 1, y - 1, e + 2, y + 2, e - 6, y + radius, x, 39);
        p(accent, wrist - 2, wy, wrist + 2, wy, e + radiusF - 1, y - 5, e + 2, y + 2, e - 2, y + 2);
        p(shine, wrist + 1, wy + 2, e + radiusF - 1, y - 5, e + 2, y - 3);
      }
      p(
        ink,
        wrist - 5,
        wy - 2,
        wrist - 3,
        wy - 5,
        wrist + 2,
        wy - 5,
        wrist + 4,
        wy - 2,
        wrist + 3,
        wy + 2,
        wrist - 2,
        wy + 2
      );
      r(base, wrist - 3, wy - 4, 6, 5);
      r(shade, wrist - 3, wy - 1, 5, 2);
      r(light, wrist - 2, wy - 4, 4, 1);
      if (raised && action==='one') {
        // A raised index, folded fingers and a catch of light over the fingertip.
        r(ink,wrist-3,wy-13,4,10);
        r(base,wrist-2,wy-12,2,10);
        r(light,wrist-2,wy-12,1,8);
        r('#ffe29a',wrist-2,wy-19,1,4);
        r('#ffe29a',wrist-6,wy-16,2,2);
        r('#ffe29a',wrist+2,wy-16,2,2);
      } else if (raised) {
        r(ink, wrist - 4, wy - 8, 7, 5);
        r(light, wrist - 3, wy - 7, 5, 4);
      }
      p(dark, wrist - 3, wy - 2, wrist, wy - 1, wrist + 2, wy - 2, wrist + 1, wy);
      r(light, wrist - 3, wy - 2, 2, 1);
      r(dark, wrist - 1, wy - 4, 0.5, 1.5);
      r(dark, wrist + 1, wy - 4, 0.5, 1.5);
      if (right && a.wear.gauntlet) armSleeve(ctx, density, [e, y], [wrist, wy + 2], forearm);
      wristwear(ctx, a.wear, wrist, wy + 2, right, accent);
      return;
    }
    // Separate deltoid and upper arm contours, tapering down into the elbow.
    // A deltoid cap leads into two independently shaped bellies. Keep
    // the elbow narrower than the upper arm and attached to the forearm.
    const cap = Math.min(35, x + arm + 0.25 - 1.5 * fit.width * contour(size.arms));
    const belly = Math.min(36, Math.max(far - 0.65, cap - 0.5) + bi * (rear ? 0.13 : 0.59) + tri * 0.18);
    const tail = Math.min(36, Math.max(far - 0.9, cap - 1) + tri * (rear ? 0.76 : 0.47) + bi * 0.18);
    const join = (cap + belly) / 2 - 0.25;
    for (const d of [0, 1]) {
      p(
        d ? base : ink,
        4,
        28 + d,
        x,
        30 + d,
        cap - 2 - d,
        31.5,
        cap - 0.25 - d,
        33.5,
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
        (tail + far) / 2 - d,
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
    if (size.shoulders > 0.02) p(shade, x + 2, 37, elbow, 37.5, cap - 1, 36.5, join - 1, 37.5, elbow, 39);
    p(shade, x, 42, elbow - 1, 46, inner, 47);
    p(shade, belly - 1, 39, tail - 0.66, 43, far - 1, 46, elbow + 0.5, 46, tail - 2, 43);
    p(tone, elbow - 1, 39, belly - 2, 39, elbow, 43);
    if (!longSleeve && size.arms > 0) {
      ctx.save();
      ctx.globalAlpha *= Math.min(1, size.arms * fit.lines * 1.8);
      p(light, elbow - 1, 38, belly - 1, 39, belly - 2, 43, elbow, 42);
      p(dark, inner, 42, elbow - 1, 45, tail - 1, 42, elbow, 46, inner, 45);
      ctx.restore();
    }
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
      // Give the hands room beside trained thighs without bending the wrists outwards.
      const clearance = Math.max(hip + 3.25, thigh + 4.25);
      const reach = Math.min(elbow + 2, Math.max(clearance, elbow - 0.75 + (right ? 2 : 0)));
      const wrist = Math.min(34, reach + (right ? stride : -stride));
      // One continuous contour through the elbow, cuff, thumb and knuckles.
      const half = f ? 2.45 : 2.75;
      for (const d of [0, 1]) {
        p(
          d ? base : ink,
          inner - 1 + d,
          46,
          far - d,
          45,
          far + 0.5 - d,
          50,
          far - d,
          53,
          wrist + 2.5 - d,
          59,
          wrist + half + 0.5 - d,
          64,
          wrist + 0.5 - d,
          68 - d,
          wrist - half + d,
          66.5 - d,
          wrist - half + d,
          65,
          wrist - half - 1 + d,
          64,
          wrist - 2.5 + d,
          59,
          inner - 1.5 + d,
          52,
          inner - 1.5 + d,
          49
        );
      }
      p(base, inner, 45, far - 1, 45, far - 1, 49, inner - 1, 50);
      p(shade, inner, 46, elbow, 49, inner, 51, wrist - 0.5, 58, wrist - 2, 58, inner - 1, 51);
      p(light, elbow + 0.5, 49, far - 0.5, 48, far - 1, 52, wrist + 1, 57);
      if (size.forearms > 0.04) p(shade, inner + 0.5, 49, elbow, 50, wrist - 1, 55 + fit.lines);
      p(dark, wrist - 1.66, 62, wrist - 1, 64, wrist - 2, 65);
      p(light, wrist - 2.33, 61, wrist - 0.66, 60, wrist - 2, 64);
      if (longSleeve) {
        p(
          ink,
          x - 1,
          34,
          cap,
          35,
          belly,
          40,
          tail + 0.5,
          43,
          far + 0.5,
          49,
          far + 0.5,
          53,
          wrist + 3,
          60,
          wrist - 3,
          60,
          inner - 1.5,
          52,
          inner - 1.5,
          47,
          x - 1.5,
          44
        );
        p(
          accent,
          x,
          35,
          cap - 1,
          36,
          belly - 1,
          40,
          tail - 0.5,
          43,
          far - 0.33,
          49,
          far - 0.5,
          53,
          wrist + 2,
          59,
          wrist - 2,
          59,
          inner - 0.66,
          52,
          inner - 0.66,
          47,
          x - 0.66,
          44
        );
        p(
          seam,
          x,
          36,
          elbow,
          42,
          inner,
          45,
          elbow + 1,
          47,
          inner,
          50,
          wrist,
          59,
          wrist - 2,
          59,
          inner - 1,
          50
        );
        p(shine, far - 1, 46, far, 51, wrist + 1, 59);
        p(seam, inner, 44, far - 1, 46, elbow, 47);
        r(seam, wrist - 2, 58, 4, 2);
      }
      if (right && a.wear.gauntlet) armSleeve(ctx, density, [elbow, 46], [wrist, 59], forearm);
      wristwear(ctx, a.wear, wrist, 59, right, accent);
      p(shade, wrist - half, 61, wrist - 1, 63, wrist + half - 0.5, 64.5, wrist, 66, wrist - half, 64);
      r(light, wrist, 61.5, 1.5, 2);
      r(dark, wrist - 1, 64.5, 0.5, 1);
      r(dark, wrist + 0.5, 65, 0.5, 0.5);
    }
    if (!tee && !longSleeve && size.arms > 0.025) {
      const cut = Math.sqrt(size.arms) * fit.lines;
      p(shade, x + 1, 37, belly - 2, 37, belly - 3, 38 + cut, x + 2, 38);
      p(light, x + 2, 39, belly - 1, 38, belly - 2, 40 + cut, x + 2, 42);
    }
    if (longSleeve) {
      p(ink, x - 5, 29, x, 29, cap, 32, cap + 0.5, 36, belly, 40, tail, 43, x - 1, 42);
      p(accent, x - 5, 30, x, 30, cap - 1, 33, cap - 0.5, 36, belly - 1, 40, tail - 0.66, 44, x, 42);
      p(shine, x - 2, 30, cap - 2, 33, cap - 1, 36, cap - 3, 34);
      p(seam, x, 34, x + 3, 41, tail - 1, 43, x, 42);
    } else if (tee) {
      const hem = baggy ? 46 : 41;
      p(ink, x - 5, 29, x, 29, cap, 32, cap + 1, 36, far + 1, hem, x - 1, hem + 2);
      p(accent, x - 5, 30, x, 30, cap - 1, 33, cap, 36, far, hem - 1, x - 1, hem + 1);
      p(shine, x - 2, 30, cap - 2, 33, cap - 1, 36, cap - 3, 34);
      p(seam, x, 34, x + 3, hem - 2, far, hem - 1, x, hem + 1);
    }
  });
  const chestEdge = Math.max(shoulder, (f ? 10 : 11.5) + Math.max(pec, lat)) + wings * 0.65;
  sides((right) => {
    const x = chestEdge;
    if (trap || scap) {
      p(ink, 3, 25, 6 + trap, 28 - trap * 0.6, x + scap, 30, x + 1, 36, 5, 34);
      p(base, 4, 26, 6 + trap, 29 - trap * 0.6, x + scap - 1, 31, x, 35, 6, 33);
      p(light, 6, 28, 8 + trap, 29 - trap * 0.5, x, 32);
    }
    const bottom = 57 - bob;
    const under = crop ? base : accent;
    // Let the lower ribs and jersey taper into the waistband without a pinched corner.
    const rib = waist + (x - waist) * 0.38;
    const middle = waist + Math.max(0, hip - waist - 3) * 0.36;
    p(
      ink,
      0,
      34,
      7,
      28,
      x - 1,
      30,
      x + 1,
      40,
      rib + 1.5,
      45,
      middle + 1,
      49,
      hip,
      57 - bob,
      hip,
      60 - bob,
      0,
      60 - bob
    );
    p(under, 0, 35, 7, 29, x - 2, 31, x, 40, rib + 0.5, 45, middle, 49, hip - 1, bottom, 0, bottom);
    p(
      crop ? shade : seam,
      x - 4,
      38,
      x,
      40,
      rib + 0.5,
      45,
      middle,
      49,
      hip - 1,
      bottom,
      middle - 2,
      bottom,
      middle - 2,
      48
    );
    if (crop) {
      if (f && !rear) {
        p(shade, middle - 1, 46, middle - 1, 49, hip - 1.5, 55, hip - 3, 54, middle - 2.5, 49);
        p(light, 3, 46, 5, 46, 4, 50, 3, 51);
        p(shade, 3, 54, hip - 2, 52, hip - 3, 54);
      }
      p(accent, 0, 34, 7, 29, x - 2, 31, x, 40, rib + 1, 44, 0, 44);
      r(navy, 0, 43, rib + 0.5, 2.5);
      r(shade, 0, 50, 0.5, 1.33);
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
      const length = Math.min(waist - 2, 2 + Math.sqrt(size.core) * 4 * fit.lines);
      for (let i = 0; i < 2; i++)
        p(crop ? shade : seam, 1, 48 + 3 * i, length, 46 + 3 * i, length - 0.5, 47 + 3 * i, 2, 48.66 + 3 * i);
      r(crop ? shade : seam, 0, 46, 0.66, 6);
    }
    if (rear) {
      p(accent, 0, 29, 6, 29, x - 2, 32, x - 1, 39, waist - 1, 48, 0, 51);
      p(seam, 0, 32, x - 4, 35, x - 2, 38, 4, 44, 1, 49);
      p(under, 1, 34, x - 4, 36, 3, 40);
      p(shine, 6, 29, x - 2, 31, x - 3, 33, 6, 31);
      if (scap) p(shine, 1, 33, 5 + scap, 31, x - 2, 34, 5, 36 + scap, 2, 36);
      if (wings) p(seam, x - 1, 36, waist, 48, waist - 4, 48, waist - 3, 44);
      r(pantsBase, 1, 56, hip - 2, 3);
      p(panel, 1, 60, hip - 3, 59, hip - 4, 62, 4, 63);
      if (!pose.legs) r(ink, 1, shortHem - 2, Math.max(6, hip - 3));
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
    r(panel, 0, bottom, hip - 1, 2);
  });
  r(accent, -2, 57 - bob, 4, 2);
  if (!rear) {
    // Exposed collarbone and contrast binding follow the cut of the top.
    // Printed and seasonal jerseys keep their own bib and neckline clear.
    const scoop = f && crop && !a.wear.jacket && !a.wear.jersey && !season;
    const depth = scoop ? 37 : tee ? 32 : 35;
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
      r(cream, -2, 57 - bob, 1, 2.5);
      r(cream, 0.5, 57 - bob, 1, 3.5);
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
  if (a.wear.hem || a.wear.cut)
    finishKit(
      ctx,
      a.wear,
      density,
      chestEdge,
      waist,
      hip,
      Math.max(hip, thigh + 1) + (rear ? ham : quad) * 0.82,
      [light, base, shade],
      [shine, accent, seam],
      [panel, pantsBase, fold],
      rear,
      phase,
      pose.legs ? Math.abs(pose.legs[1][0][0] - pose.legs[0][0][0]) * 0.25 : 0
    );
  const spread = pose.legs ? Math.abs(pose.legs[1][0][0] - pose.legs[0][0][0]) * 0.25 : 0;
  coast(
    ctx,
    a.wear,
    density,
    chestEdge,
    waist,
    hip,
    Math.max(hip, thigh + 1) + (rear ? ham : quad) * 0.82,
    [shine, accent, seam],
    [panel, pantsBase, fold],
    rear,
    phase,
    spread
  );
  if (a.wear.jersey) print(ctx, a.wear.jersey, waist, shoulder, rear, density, rear ? size.back : size.chest);
  if (a.wear.cut || a.wear.chain || a.wear.bag || a.wear.towel)
    tailoring(
      ctx,
      a.wear,
      density,
      chestEdge,
      hip,
      waist,
      [light, base, shade],
      [shine, accent, seam],
      rear,
      phase
    );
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
    const limb = [light, base, shade],
      sleeve = [shine, accent, seam];
    const fabric = longSleeve ? sleeve : limb;
    for (const border of [true, false]) {
      const d = border ? 1 : 0;
      segment(ctx, density, joint, e, arm, forearm, fabric, border);
      segment(ctx, density, e, w, forearm, 4, fabric, border);
      disk(ctx, border ? ink : tee ? accent : base, ...joint, Math.round(arm / 2) + d);
      disk(ctx, border ? ink : longSleeve ? accent : base, ...e, Math.round(forearm / 2) + d);
      if (tee && !longSleeve)
        segment(
          ctx,
          density,
          joint,
          [(joint[0] + e[0]) / 2, (35 + e[1]) / 2],
          arm + 1,
          arm + 1,
          sleeve,
          border
        );
      disk(ctx, border ? ink : base, ...w, 3 + d);
    }
    p(tee ? shine : light, joint[0] - 2, 34, joint[0], 32, joint[0] + 2, 33, joint[0] + 1, 34);
    if (side === 1 && a.wear.gauntlet) armSleeve(ctx, density, e, w, forearm);
    wristwear(ctx, a.wear, e[0] * 0.27 + w[0] * 0.73, e[1] * 0.27 + w[1] * 0.73, side === 1, accent);
    disk(ctx, base, ...w, 3);
    r(light, w[0] - 1, w[1] - 2, 3, 1);
    p(shade, w[0] - 3, w[1], w[0], w[1] + 2, w[0] + 3, w[1], w[0] + 2, w[1] + 3, w[0] - 2, w[1] + 3);
  }
  head();
  pose.prop?.(ctx);
  // Wrap the fingers over the foreground equipment at the same wrist anchors.
  if (action === 'hinge' || action === 'row' || action === 'dink' || action === 'paddle') {
    for (const arm of action === 'dink' || action === 'paddle' ? [pose.right] : [pose.left, pose.right]) {
      if (!arm) continue;
      const [x, y] = arm[1];
      r(dark, x - 2.5, y - 2, 5.5, 4.5);
      r(base, x - 2.5, y - 2.5, 5, 4);
      r(light, x - 2, y - 2.5, 3, 1);
      for (const offset of [-1, 0.5]) r(shade, x + offset, y, .5, 1.5);
    }
  }
  ctx.restore();
}
