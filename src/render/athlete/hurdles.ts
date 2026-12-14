import type { HeroAppearance, Morphology } from '../../core/types';
import { apex, flightMs, ghostAir, pace, prompt, spacing, type Run } from '../../ui/athlete/hurdles';
import { disk, type Pose } from './actions';
import { paintTools, type Brush } from './landscape';
import { portrait, proportions } from './portrait';

const ink = '#11172d',
  mint = '#66ffe1',
  gold = '#ffca55',
  cream = '#fff3d1',
  red = '#fa6a44';
const line = 59,
  ground = 148;

// Opposing arms, knee drive and a folded trailing leg, blended back
// into the stride at contact. The hip follows a ballistic arc.
export function sprintPose(distance: number, air: number, span: number): Pose {
  const angle = (distance * Math.PI) / 38;
  const swing = Math.sin(angle),
    drive = Math.cos(angle);
  const u = air / flightMs,
    height = 4 * u * (1 - u);
  const tuck = height ** 2;
  const blend = (a: number, b: number) => a + (b - a) * tuck;
  const leg = (side: number): NonNullable<Pose['legs']>[0] => {
    const lift = Math.max(0, side * drive);
    const front = side === 1;
    return [
      [
        blend(6 * side + 6 * side * swing + lift * 11, front ? 24 : -15),
        blend(77 - 12 * lift, front ? 58 : 73),
      ],
      [
        blend(6 * side + 15 * side * swing - 9 * lift, front ? 35 : -32),
        blend(99 - 22 * lift, front ? 75 : 65),
      ],
    ];
  };
  const arm = (side: number): NonNullable<Pose['left']> => {
    const reach = blend(-side * swing, -side);
    const x = side * (span + 2) + reach * 10;
    return [
      [x, 45 - 4 * reach],
      [x + 10, 41 - 10 * reach],
    ];
  };
  return { dx: 0, dy: -3 * drive ** 2 * (1 - height), legs: [leg(-1), leg(1)], left: arm(-1), right: arm(1) };
}

function barrier(g: Brush, x: number, lit: boolean, fall = false) {
  const { rect: r, poly: p } = paintTools(g);
  const stripe = lit ? mint : red;
  g.save();
  g.translate(x, ground + 4);
  if (fall) g.rotate(1.2);
  p(ink, -9, -24, 8, -21, 9, -16, -9, -19);
  for (const side of [-6, 6]) {
    const h = side === 6 ? 0 : -6;
    r(ink, side - 2, -20, 4, 19 + h);
    r('#b1c3da', side - 1, -20, 2, 16 + h);
    r(ink, side - 5, h - 3, 13, 4);
    r(stripe, side - 4, h - 2, 10, 2);
  }
  for (let i = 0; i < 4; i++) r(i % 2 ? stripe : cream, -8 + 4 * i, -23 + i, 4, 4);
  g.restore();
}

export function drawRace(
  g: Brush,
  look: HeroAppearance,
  morph: Morphology,
  s: Run,
  motion: boolean,
  trace?: readonly number[]
) {
  const { rect: r, poly: p } = paintTools(g);
  const status = prompt(s),
    live = s.phase === 'running',
    miss = s.phase === 'early' || s.phase === 'late';
  const speed = spacing / pace(s.score);
  const toGate = s.remaining * speed;
  const metres = spacing * (s.score + 1) - toGate;
  const dist = motion ? metres : 0;
  const x = line + toGate;
  const height = s.air / flightMs;
  const rise = motion ? Math.round(37 * 4 * height * (1 - height)) : 0;
  const lit = status === 'go';
  // Balloon above the far shore. Its drift is slower than the pier.
  const bx = 262 - ((dist * 0.052 + 49) % 290),
    by = 31 + Math.round(5 * Math.sin(dist * 0.01));
  p(
    ink,
    bx - 9,
    by - 3,
    bx - 5,
    by - 8,
    bx + 5,
    by - 8,
    bx + 9,
    by - 3,
    bx + 9,
    by + 3,
    bx + 3,
    by + 12,
    bx - 3,
    by + 12,
    bx - 9,
    by + 3
  );
  disk(g, '#cb4a4b', bx, by, 8);
  p('#fb8c57', bx - 8, by, bx + 7, by, bx + 2, by + 10, bx - 2, by + 10);
  p(cream, bx - 2, by - 8, bx + 2, by - 8, bx + 4, by - 1, bx + 1, by + 10, bx - 1, by + 10, bx - 4, by - 1);
  r(gold, bx - 2, by + 11, 4);
  r(ink, bx - 2, by + 13, 4, 3);
  r('#cb704d', bx - 1, by + 13, 3, 2);
  r(cream, bx - 6, by - 4, 2, 3);
  for (let i = 0; i < 13; i++) {
    const tx = (i * 47 + Math.floor(dist * 0.065)) % 240;
    r(i % 3 ? mint : cream, tx, 96 + (i % 8), 3 + (i % 6));
  }
  // Boardwalk rail, flag pennants and track move at separate depths.
  for (let i = -1; i < 6; i++) {
    const u = i * 66 - Math.floor((dist * 0.48) % 66);
    r(ink, u, 109, 3, 18);
    r('#928d97', u, 109, 1, 16);
    r(gold, u - 1, 106, 5, 4);
    r(cream, u, 106, 3, 2);
    for (let j = 1; j <= 5; j++) {
      const k = u + 11 * j,
        h = 108 + Math.round(Math.sin((j * Math.PI) / 6) * 4);
      r(ink, k - 9, h, 12);
      p([gold, red, mint][j % 3], k - 3, h + 1, k + 4, h + 1, k, h + 7);
    }
  }
  r(ink, 0, 124, 240, 46);
  r('#b65e56', 0, 126, 240, 39);
  r('#d9775b', 0, 135, 240, 19);
  for (const y of [128, 134, 155, 163]) r('#ffdda6', 0, y, 240, 1);
  for (let i = 0; i < 7; i++) {
    const u = i * 44 - Math.round(dist % 44);
    r('#f6a16f', u, 141, 11);
    r('#a55552', u + 19, 149, 6);
    p(cream, u, 158, u + 7, 158, u + 10, 161, u + 3, 161);
    r('#414368', u, 166, 34, 3);
  }
  // Replay in the far lane with the saved timings and the current outfit.
  const air = trace && ghostAir(s, trace);
  if (air !== undefined) {
    const u = air / flightMs;
    const floor = 129 - Math.round(29 * 4 * u * (1 - u));
    const gx = line + 38;
    r('#1b2d4899', gx - 13, 127, 26, 3);
    g.save();
    g.translate(gx, floor);
    g.scale(0.65, 0.72);
    g.transform(1, 0, -0.105, 1, 0, 0);
    g.translate(-40, -105);
    g.globalAlpha = 0.68;
    portrait(
      g,
      look,
      morph,
      'run',
      Math.floor(dist / 5),
      false,
      false,
      2,
      sprintPose(dist, air, proportions(look, morph).shoulder)
    );
    g.restore();
    p(ink, gx - 6, floor - 87, gx + 6, floor - 87, gx, floor - 79);
    p(mint, gx - 4, floor - 86, gx + 4, floor - 86, gx, floor - 81);
    for (let i = 0; i < 4; i++) r(mint, gx - 25 - i * 2, floor - 20 - 8 * i, 8 + i, 1.5);
    g.save();
    g.translate(gx + toGate, 130);
    g.scale(0.76, 0.76);
    g.translate(0, -ground - 4);
    if (s.score) barrier(g, -spacing / 0.76, false);
    barrier(g, 0, true);
    g.restore();
  }
  const center = x - speed * apex;
  if (!miss) {
    const left = Math.round(center) - 27;
    r(ink, left - 1, 150, 56, 6);
    r(lit ? mint : '#2b897e', left, 151, 54, 4);
    r(gold, left + 18, 151, 18, 4);
    for (const a of [left, left + 53]) {
      r(cream, a, 148, 1, 7);
    }
    if (lit)
      for (const i of [-1, 1]) {
        r(mint, line + i * 19, 125, 2, 12);
        r(mint, line + i * 19 - (i > 0 ? 5 : 0), 125, 7, 2);
      }
  }
  r('#401c3fa6', line - 19 + rise * 0.23, 146, 39 - rise * 0.46, 4);
  if (s.score && !miss) barrier(g, x - spacing, false);
  if (motion && live && s.score >= 5) {
    // Three tapering ribbons follow the jump, using the same flight curve.
    for (let i = 0; i < 23; i++) {
      const v = Math.min(1, height + i * 0.021);
      const y = ground - 27 - Math.round(37 * 4 * v * (1 - v));
      r('#ff983c88', line - 17 - 2 * i, y - 1, 3, 6);
      r(gold, line - 17 - 2 * i, y + 1, 3, 1 + Math.floor((22 - i) / 7));
      r(cream, line - 17 - 2 * i, y, 3, 1);
      if (i < 16) r('#fff3ac', line - 18 - 2 * i, y + 8 + i * 0.3, 3, 1);
    }
  }
  if (motion && live) {
    for (let i = 0; i < 6; i++) {
      const k = (dist + i * 13) % 53;
      r(s.score >= 5 ? gold : '#fff4ca99', line - 19 - k, ground - rise - 9 - i * 6 + k * 0.27, 3 + i, 1);
    }
  }
  g.save();
  g.translate(line, ground - rise);
  g.scale(0.85, 0.94);
  if (live) g.transform(1, 0, -0.105, 1, 0, 0);
  g.translate(-40, -105);
  if (live) {
    const stride = motion ? dist : 10;
    portrait(
      g,
      look,
      morph,
      'run',
      Math.floor(stride / 5),
      false,
      false,
      2,
      sprintPose(stride, motion ? s.air : 0, proportions(look, morph).shoulder)
    );
  } else portrait(g, look, morph, miss ? 'rest' : 'idle', miss ? 12 : 0, miss, false, 2);
  g.restore();
  barrier(g, miss ? line + 22 : x, lit, miss);
  if (miss) {
    disk(g, mint, line + 17, ground - 66, 3);
    r(mint, line + 16, ground - 72, 2, 5);
  }
  if (motion && status === 'clear') {
    const t = (pace(s.score) - s.remaining) / 500;
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      r(
        i % 3 === 1 ? cream : s.perfect ? gold : mint,
        line + Math.sin(a) * 40 * t,
        123 - 42 * t + Math.cos(a) * 24 * t,
        2,
        3
      );
    }
  }
}
