import type { HeroAppearance, Morphology } from '../../core/types';
import { wall, bounce, type Rally } from '../../ui/athlete/dink';
import { disk, stroke, racket } from './actions';
import { paintTools, type Brush } from './landscape';
import { portrait } from './portrait';

const ink = '#10182b',
  cream = '#fff1cc',
  teal = '#6fffe4',
  gold = '#ffad51';

export function pickle(g: Brush, x: number, y: number) {
  const { rect: r } = paintTools(g);
  disk(g, ink, x, y, 5);
  disk(g, '#c2ce29', x, y, 4);
  disk(g, '#f5ff60', x, y - 1, 3);
  r('#fffccc', x - 2, y - 3, 3);
  for (const [dx, dy] of [
    [1, -2],
    [-2, 0],
    [1, 1],
  ])
    r('#758424', x + dx, y + dy, 1, 2);
}

// A glass-green practice wall on the lake deck. The stripe marks net height.
export function court(g: Brush) {
  const { rect: r, poly: p } = paintTools(g);
  r(ink, 0, 130, 240, 40);
  r('#216075', 0, 132, 240, 38);
  p('#34728a', 0, 132, 191, 132, 231, 164, 0, 164);
  p('#1d4d68', 140, 132, 191, 132, 231, 164, 154, 164);
  for (const y of [133, 163]) r('#b7ebdf', 0, y, 235, 2);
  for (const x of [17, 140]) stroke(g, cream, [x, 134], [x + (x === 140 ? 16 : -17), 165], 2);
  // Reflective post edges and plank seams.
  p(ink, 185, 49, 235, 21, 235, 167, 185, 135);
  p('#38697b', 188, 51, 232, 27, 232, 162, 188, 134);
  p('#204959', 188, 57, 232, 34, 232, 161, 188, 132);
  for (let x = 190; x < 232; x += 7) {
    const d = x - 188;
    r('#173952', x, 57 - d / 2, 1, 74 + d * 1.15);
    r('#2c5260', x + 1, 57 - d / 2, 1, 74 + d * 1.15);
  }
  stroke(g, teal, [188, 52], [232, 28], 2);
  stroke(g, cream, [188, 102], [232, 114], 3);
  stroke(g, ink, [188, 105], [232, 117], 2);
  stroke(g, gold, [188, 129], [231, 156], 3);
  r(ink, 184, 48, 5, 88);
  r('#85a6b4', 185, 50, 2, 81);
  r(ink, 230, 22, 7, 145);
  r('#508097', 232, 24, 3, 139);
  for (const [x, y] of [
    [186, 48],
    [233, 22],
  ]) {
    disk(g, '#ffcf5633', x, y, 8);
    r(gold, x - 3, y - 3, 7, 5);
    r(cream, x - 2, y - 3, 5, 3);
  }
  // Three bright chevrons on the kitchen line.
  for (let x = 175; x <= 195; x += 8) {
    stroke(g, teal, [x, 145], [x - 3, 148], 2);
    stroke(g, teal, [x - 3, 148], [x, 151], 2);
  }
}

export function flight(n: number, score: number) {
  const height = [81, 72, 91, 78, 86][score % 5];
  if (n < wall) {
    const t = n / wall;
    return { x: 114 + 94 * t, y: 99 + (height - 99) * t - 24 * 4 * t * (1 - t) };
  }
  if (n < bounce) {
    const t = (n - wall) / (bounce - wall);
    return { x: 208 - 57 * t, y: height + (142 - height) * t * t };
  }
  const t = (n - bounce) / (1 - bounce);
  return { x: 151 - 37 * t, y: 142 - 43 * t - 18 * 4 * t * (1 - t) };
}

function sparks(g: Brush, x: number, y: number, t: number, color: string) {
  if (t < 0 || t >= 1) return;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    stroke(
      g,
      color,
      [x + (7 + 13 * t) * Math.cos(a), y + (7 + 13 * t) * Math.sin(a)],
      [x + (13 + 8 * t) * Math.cos(a), y + (13 + 8 * t) * Math.sin(a)],
      2
    );
  }
}

export function renderDink(
  g: Brush,
  look: HeroAppearance,
  morph: Morphology,
  state: Rally,
  n: number,
  motion: boolean
) {
  const { score, phase } = state;
  const { rect: r } = paintTools(g);
  const missed = phase === 'early' || phase === 'late';
  const live = phase !== 'ready' && !missed;
  const open = phase === 'bounce' || phase === 'queued';
  const target = flight(wall, score);
  for (const [radius, color] of [
    [15, ink],
    [14, live && n >= wall && n < wall + 0.12 ? teal : cream],
    [12, '#da5143'],
    [8, cream],
    [5, '#ee6540'],
  ] as const) {
    disk(g, color, 210, target.y, radius);
  }
  for (let i = -4; i <= 4; i++) {
    const width = 31 - i * i * 0.85;
    r('#0b1c39a8', 49 - width, 151 + i, width * 2);
  }
  g.save();
  g.translate(9, 45);
  const swing =
    live && n < 0.23 ? 16 + (16 * n) / 0.23 : open ? Math.min(16, (16 * (n - bounce)) / (1 - bounce)) : 0;
  portrait(g, look, morph, missed ? 'smile' : 'dink', swing, missed);
  g.restore();
  if (missed) {
    racket(g, [72, 111], [87, 125], true);
    pickle(g, 101, 145);
    disk(g, '#6eddec', 71, 65, 3);
    stroke(g, '#6eddec', [71, 65], [70, 60], 2);
    return;
  }
  // Bright paint and a landing mark are cues in the scene, not a second timing meter.
  for (let i = -2; i <= 2; i++) r(open ? teal : cream, 142 + Math.abs(i) * 2, 149 + i, 19 - Math.abs(i) * 4);
  if (open) {
    const reach = 16 - Math.min(1, (n - bounce) / 0.3) * 8;
    for (const side of [-1, 1]) {
      r(teal, 151 + side * reach, 133, 2, 11);
      r(teal, 151 + side * reach - (side > 0 ? 4 : 0), 133, 6, 2);
    }
  }
  if (motion && live) {
    sparks(g, 208, target.y, (n - wall) / 0.14, cream);
    sparks(g, 151, 142, (n - bounce) / 0.12, teal);
    sparks(g, 114, 99, n / 0.12, gold);
  }
  // Practice with reduced motion shows the trail on the static contact frames.
  if (live && score >= 5) {
    for (let i = 1; i <= 8 && n > i * 0.012; i++) {
      const a = flight(n - i * 0.012, score);
      disk(g, i < 5 ? '#ffb23acc' : '#ff873666', a.x, a.y, 5 - Math.floor(i / 2));
      r(cream, a.x, a.y + (i % 2 ? 1 : -1) * i, 2, 1);
    }
  }
  if (motion && live) {
    for (let i = 3; i > 0; i--) {
      if (n < i * 0.018) continue;
      const a = flight(n - i * 0.018, score);
      disk(g, '#f8ff893f', a.x, a.y, 4 - i);
    }
  }
  const ball = flight(Math.min(n, 1), score);
  r('#12274e99', ball.x - 4, 149, 9, 2);
  pickle(g, ball.x, ball.y);
}
