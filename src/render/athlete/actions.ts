import { paintTools, type Brush } from './landscape';
import type { Move } from '../../ui/athlete/director';

type Point = [number, number];
type Arm = [Point, Point];
type Leg = [Point, Point];
export interface Pose {
  dy: number;
  dx: number;
  left?: Arm;
  right?: Arm;
  legs?: [Leg, Leg];
  prop?: (ctx: Brush) => void;
  back?: (ctx: Brush) => void;
}
const ink = '#17172b',
  gold = '#ffa052',
  mint = '#65dcc2',
  white = '#fff6dc',
  blue = '#57789a';
export function disk(ctx: Brush, c: string, x: number, y: number, radius: number) {
  const { rect: r } = paintTools(ctx);
  for (let i = -radius; i <= radius; i++) {
    const d = Math.round(Math.sqrt(radius * radius - i * i));
    r(c, x - d, y + i, 2 * d + 1);
  }
}
export function stroke(ctx: Brush, c: string, [x, y]: Point, [u, v]: Point, w = 1) {
  const { rect: r } = paintTools(ctx);
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))));
  for (let i = 0; i <= steps; i++)
    r(c, x + ((u - x) * i) / steps - Math.floor(w / 2), y + ((v - y) * i) / steps - Math.floor(w / 2), w, w);
}
export function ball(ctx: Brush, x: number, y: number) {
  const { rect: r } = paintTools(ctx);
  disk(ctx, ink, x, y, 9);
  disk(ctx, '#c74e31', x, y, 8);
  disk(ctx, '#fa823d', x - 1, y - 1, 7);
  r('#662931', x - 8, y, 17);
  r('#662931', x, y - 8, 1, 17);
  for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) r('#743237', x + s * (6 - Math.floor((i * i) / 10)), y + i);
  r('#ffd582', x - 4, y - 5, 3, 2);
}
export function weight(ctx: Brush, x: number, y: number) {
  const { rect: r } = paintTools(ctx);
  r(ink, x - 16, y - 2, 33, 5);
  r('#d2dce5', x - 15, y - 1, 31, 2);
  for (const s of [-1, 1]) {
    const cx = x + 9 * s;
    r(ink, cx - 4, y - 8, 9, 17);
    r(blue, cx - 3, y - 7, 7, 14);
    r('#242e49', cx - 2, y - 5, 5, 12);
    r('#aec5df', cx - 3, y - 6, 6);
    r(gold, cx - 1, y - 2, 3, 4);
  }
}
export function bottle(ctx: Brush, x: number, y: number) {
  const { rect: r } = paintTools(ctx);
  r(ink, x - 5, y - 8, 10, 17);
  r(ink, x - 3, y - 12, 6, 5);
  r(white, x - 2, y - 11, 4, 3);
  r(mint, x - 4, y - 7, 8, 15);
  r('#258887', x + 1, y - 7, 3, 15);
  r(white, x - 3, y - 5, 1, 8);
  r(ink, x - 4, y - 3, 8, 4);
  r(gold, x - 1, y - 2, 2, 2);
}
export function racket(ctx: Brush, start: Point, end: Point, paddle: boolean) {
  stroke(ctx, ink, start, end, 4);
  stroke(ctx, white, start, end, 2);
  const [x, y] = end;
  disk(ctx, ink, x, y, 10);
  disk(ctx, paddle ? '#fe755b' : mint, x, y, 9);
  if (paddle) {
    stroke(ctx, white, [x - 4, y + 6], [x + 6, y - 4], 2);
    return;
  }
  disk(ctx, '#335677', x, y, 7);
  for (let i = -4; i <= 4; i += 4) {
    stroke(ctx, '#92bac5', [x - 5, y + i], [x + 5, y + i]);
    stroke(ctx, '#92bac5', [x + i, y - 5], [x + i, y + 5]);
  }
}

// Ground position shared with the cast shadow. The runner crosses the marker
// before the last stride, then decelerates into the finish.
export function travel(move: Move, frame: number) {
  if (move === 'shoot') return -24;
  if (move !== 'run' && move !== 'dash') return 0;
  return Math.round((Math.min(1, frame / 29) - 0.5) * (move === 'dash' ? 104 : 84));
}

// All joints are local to the hip and shoulder anchors of the portrait.
// A 32-frame action can be sampled at any time without mutating the athlete.
export function choreography(move: Move, frame: number, span: number, miss = false): Pose {
  const t = (frame % 32) / 32,
    swing = Math.sin(Math.PI * 2 * t),
    up = Math.sin(Math.PI * t) ** 2;
  const ramp = (from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
  const pose: Pose = { dx: travel(move, frame), dy: 0 };
  const hand = span + 4;
  const down = (s: number): Arm => [
    [s * hand, 47],
    [s * (hand + 1), 62],
  ];
  const lift = (s: number, n: number): Arm => [
    [s * (hand + 2), 47],
    [s * (hand + 3 + 7 * Math.sin(n * Math.PI)), 62 - 29 * n],
  ];
  const sitting = move === 'sit' || move === 'sleep';
  if (move === 'bench' || move === 'pushup' || move === 'brace') {
    // A horizontal torso, with the support surface fixed in stage space.
    const bench = move === 'bench';
    const dip = bench ? 0 : move === 'brace' ? 8 : 14 * up;
    pose.dx = -50;
    pose.dy = bench ? 66 : 57 + dip;
    const reach = bench ? -20 - 18 * up : 47 - dip;
    pose.left = [
      [reach / 2, 22],
      [reach, 29],
    ];
    pose.right = [
      [reach / 2, 54],
      [reach, 46],
    ];
    pose.legs = bench
      ? [
          [
            [0, 79],
            [32, 80],
          ],
          [
            [6, 85],
            [32, 91],
          ],
        ]
      : [
          [
            [18 - dip / 2, 78],
            [42 - dip, 97],
          ],
          [
            [22 - dip / 2, 82],
            [42 - dip, 103],
          ],
        ];
    pose.back = (g) => {
      const { rect: r } = paintTools(g);
      if (bench) {
        r(ink, 17, -2, 7, 76);
        r(blue, 18, 0, 2, 72);
        for (const y of [6, 62]) r(ink, 22, y, 18, 4);
      } else r(mint, 48 - dip, -6, 2, 119);
    };
    if (bench)
      pose.prop = (g) => {
        // Plate seen end-on from the bench.
        const [x, y] = pose.right![1];
        stroke(g, ink, pose.left![1], [x, y], 4);
        disk(g, ink, x, y, 11);
        disk(g, blue, x, y, 9);
        disk(g, ink, x, y, 6);
        disk(g, gold, x, y, 3);
      };
  } else if (move === 'lunge' || move === 'hinge' || move === 'row') {
    const n = move === 'row' ? 0.7 : up;
    pose.dy = n * 19;
    pose.legs =
      move === 'lunge'
        ? [
            [
              [-21, 75 - 13 * n],
              [-22, 99 - pose.dy],
            ],
            [
              [12, 72 + 6 * n],
              [28, 99 - pose.dy],
            ],
          ]
        : [
            [
              [-10 - 8 * n, 78 - 12 * n],
              [-12, 99 - pose.dy],
            ],
            [
              [10 + 8 * n, 78 - 12 * n],
              [12, 99 - pose.dy],
            ],
          ];
    const y = move === 'row' ? 65 - 24 * up : 63 + 7 * n;
    pose.left = [
      [-hand - 4, 49],
      [-hand, y],
    ];
    pose.right = [
      [hand + 4, 49],
      [hand, y],
    ];
    if (move !== 'lunge')
      pose.prop = (g) => {
        stroke(g, ink, [-hand, y], [hand, y], 5);
        stroke(g, white, [-hand, y], [hand, y], 2);
        weight(g, -hand - 6, y);
        weight(g, hand + 6, y);
      };
  } else if (move === 'pull' || move === 'press' || move === 'extend') {
    const n = move === 'pull' ? 1 - up : up;
    const extend = move === 'extend';
    const arm = (s: number): Arm =>
      extend
        ? [
            [s * hand, 47],
            [s * (hand + 5), 34 + 28 * n],
          ]
        : [
            [s * (hand + 11 - 9 * n), 38 - 19 * n],
            [s * (hand + 7), 26 - 27 * n],
          ];
    pose.left = arm(-1);
    pose.right = arm(1);
    if (move === 'pull' || extend)
      pose.back = (g) => {
        const { rect: r } = paintTools(g);
        for (const side of [-1, 1]) {
          const x = side * 41;
          r(ink, x - 3, -17, 7, 122);
          r(blue, x - 2, -16, 2, 119);
          r(ink, x - 10, 100, 21, 5);
          const y = pose.right![1][1];
          for (let j = 0; j < 6; j++) r(j === 0 ? gold : ink, x - 7, 69 - y * 0.66 + j * 5, 15, 4);
          stroke(g, ink, [x, -14], [side * (hand + 5), y], 2);
          disk(g, ink, x, -14, 6);
          disk(g, blue, x, -14, 4);
          disk(g, gold, x, -14, 2);
        }
      };
    pose.prop = (g) => {
      if (move === 'pull') {
        const y = pose.left![1][1];

        stroke(g, white, [-hand - 5, y], [hand + 5, y], 3);
      } else if (extend) {
        const [x, y] = pose.right![1];

        stroke(g, ink, [-x, y], [x, y], 5);
        stroke(g, white, [-x, y], [x, y], 2);
        for (const s of [-1, 1]) disk(g, gold, s * x, y, 3);
      } else for (const a of [pose.left!, pose.right!]) weight(g, ...a[1]);
    };
  } else if (move === 'curl') {
    const n = Math.sin(Math.PI * ramp(0.08, 0.94)) ** 2;
    pose.dy = 2 - 3 * n;
    pose.left = lift(-1, n);
    pose.right = lift(1, n);
    pose.prop = (g) => {
      for (const [x, y] of [pose.left![1], pose.right![1]]) weight(g, x, y);
    };
  } else if (move === 'drink') {
    const n = ramp(0, 0.38) - ramp(0.68, 0.98);
    pose.right = [
      [hand + 4, 47 - 11 * n],
      [hand - (hand - 7) * n, 61 - 29 * n],
    ];
    pose.prop = (g) => {
      const [x, y] = pose.right![1];
      bottle(g, x, y);
    };
  } else if (move === 'stretch' || move === 'jump') {
    const n = move === 'jump' ? swing * swing : up;
    pose.dy = move === 'jump' ? -7 * n : 0;
    const reach = (s: number): Arm => [
      [s * (hand + 7), 48 - 23 * n],
      [s * (hand + 9) + swing * 5, 62 - 52 * n],
    ];
    pose.right = reach(1);
    pose.left = reach(-1);
    if (move === 'jump')
      pose.legs = [
        [
          [-10 - 8 * n, 80],
          [-11 - 13 * n, 99],
        ],
        [
          [10 + 8 * n, 80],
          [11 + 13 * n, 99],
        ],
      ];
  } else if (sitting || move === 'squat' || move === 'pickup') {
    const n = sitting ? Math.min(1, ramp(0, 0.15), 1 - ramp(0.82, 1)) : up;
    pose.dy = (sitting ? 27 : move === 'pickup' ? 31 : 19) * n;
    const leg = (s: number): Leg => [
      [s * (10 + 13 * n), 80 - 17 * n],
      [s * (12 + 3 * n), 99 - pose.dy],
    ];
    pose.legs = [leg(-1), leg(1)];
    const arm = (s: number): Arm => [
      [s * hand, 48],
      [s * (hand - (move === 'pickup' ? 0 : 10) * n), 61 - (sitting ? 1 : move === 'pickup' ? -6 : 25) * n],
    ];
    pose.left = arm(-1);
    pose.right = arm(1);
  } else if (['run', 'walk', 'dash'].includes(move)) {
    const walk = move === 'walk',
      dash = move === 'dash';
    const n = Math.sin(2 * Math.PI * t * (walk ? 2 : dash ? 5 : 3));
    const step = walk ? 8 : dash ? 24 : 19;
    pose.dy = -Math.abs(n) * (walk ? 1 : 5);

    const leg = (s: number): Leg => [
      [s * 8 + (walk ? 0 : 4) + s * n * 4, 79 - Math.max(0, s * n) * step * 0.55],
      [
        walk ? s * 9 + s * 6 * Math.cos(4 * Math.PI * t) : s * (7 + n * step * 0.64),
        99 - Math.max(0, -s * n) * step * 0.84,
      ],
    ];
    const arm = (s: number): Arm => [
      [s * (hand + 4), 46 + s * n * 4],
      [walk ? s * (hand + 1) + s * n * 6 : s * (hand - 8), walk ? 61 - 5 * s * n : 39 + s * n * 13],
    ];
    pose.left = arm(-1);
    pose.right = arm(1);
    pose.legs = [leg(-1), leg(1)];
    if (!walk)
      pose.back = (g) => {
        const { rect: r } = paintTools(g);
        g.save();
        g.translate(0, -Math.round(pose.dy));
        const x = 27 - pose.dx;
        r(ink, x, 44, 3, 62);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++) r((i + j) % 2 ? white : ink, x + i * 4, 44 + j * 4, 4, 4);
        for (let i = 0; i < 3; i++) r(mint, -46 + i * 3 - n * 5, 37 + 11 * i, 8 + i * 4);
        g.restore();
      };
  } else if (move === 'shoot') {
    const dribble = t < 0.36 ? Math.abs(Math.sin((t / 0.36) * 2 * Math.PI)) : 0;
    const n = ramp(0.34, 0.54),
      release = ramp(0.54, 0.92);
    const jump = Math.sin(Math.PI * ramp(0.37, 0.76)) * 10;

    pose.dy = 4 * dribble - jump;
    pose.right = [
      [hand + 5, 47 - 21 * n],
      [hand + 9 - 8 * n, 55 - 47 * n + 5 * dribble],
    ];
    pose.left = [
      [-hand, 47 - 21 * n],
      [-hand + 24 * n, 61 - 46 * n],
    ];
    pose.back = (g) => {
      g.save();
      g.translate(0, -Math.round(pose.dy));
      hoop(g);
      g.restore();
    };
    pose.prop = (g) => {
      const [x, y] = pose.right![1];
      const bx = release ? x + ((miss ? 44 : 71) - x) * release : x;
      const by = release
        ? y + (24 - y) * release - 122 * release * (1 - release) + ramp(0.92, 1) * 35
        : y + 11 + dribble * 19 - 16 * n;
      ball(g, bx, by);
      if (release > 0.88) paintTools(g).rect('#ff713e', 57, 23, 28, 3);
    };
  } else if (move === 'ride') {
    const theta = t * 6 * Math.PI;
    pose.dy = 6;
    pose.back = (g) => {
      for (const x of [-33, 33]) {
        disk(g, ink, x, 75, 20);
        disk(g, '#7b99a9', x, 75, 17);
        disk(g, '#263b54', x, 75, 15);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + theta;
          stroke(g, '#a8c3ca', [x, 75], [x + 14 * Math.cos(a), 75 + 14 * Math.sin(a)]);
        }
      }
      for (const [a, b] of [
        [
          [-33, 75],
          [0, 78],
        ],
        [
          [0, 78],
          [25, 57],
        ],
        [
          [25, 57],
          [-8, 58],
        ],
        [
          [-8, 58],
          [-33, 75],
        ],
        [
          [33, 75],
          [20, 43],
        ],
        [
          [-8, 58],
          [0, 78],
        ],
      ] as [Point, Point][])
        stroke(g, gold, a, b, 3);
    };
    pose.left = [
      [-hand, 47],
      [-4, 48],
    ];
    pose.right = [
      [hand, 46],
      [21, 44],
    ];
    const leg = (s: number): Leg => [
      [s * 16, 70 + s * Math.sin(theta) * 6],
      [s * 10 * Math.cos(theta), 78 + s * 10 * Math.sin(theta)],
    ];
    pose.legs = [leg(-1), leg(1)];
    pose.prop = (g) => {
      stroke(g, ink, [-5, 48], [23, 44], 3);
      stroke(g, white, [-5, 47], [23, 43]);
      disk(g, ink, 0, 78, 5);
      stroke(g, white, pose.legs![0][1], pose.legs![1][1], 2);
    };
  } else if (move === 'swim') {
    pose.dy = 46 + 3 * swing;
    pose.dx = 30 * swing;
    const swim = (s: number): Arm => [
      [s * 24, 36 + 17 * s * swing],
      [s * 34, 32 + 25 * s * swing],
    ];
    pose.left = swim(-1);
    pose.right = swim(1);
    pose.prop = (g) => {
      const { rect: r } = paintTools(g);
      r('#265878', -190, 38, 380, 100);
      for (let i = 0; i < 90; i++)
        r(i % 3 ? '#3186a0' : mint, ((i * 31 + frame * 3) % 300) - 150, 39 + ((i * 17) % 64), 3 + (i % 10), 2);
      for (let i = 0; i < 12; i++) r(white, i * 7 - 40, 37 + Math.sin(i + frame) * 3, 5, 2);
    };
  } else if (move === 'swing') {
    const a = -1.9 + ramp(0.06, 0.43) * 0.75 - ramp(0.43, 0.83) * 3.2;
    const x = -10 * Math.sin(a + 1.6);
    pose.left = [
      [-hand, 46],
      [x - 2, 55],
    ];
    pose.right = [
      [hand, 46],
      [x + 3, 55],
    ];
    pose.prop = (g) => {
      const tip: Point = [x + 44 * Math.cos(a), 55 - 44 * Math.sin(a)];
      stroke(g, white, [x, 55], tip, 2);
      stroke(g, ink, tip, [tip[0] + 6, tip[1]], 4);
      const v = ramp(0.48, 1);
      disk(g, white, 2 + v * 80, 96 - 68 * v - 17 * Math.sin(Math.PI * v), 3);
    };
  } else if (move === 'paddle' || move === 'serve' || move === 'smash') {
    const high = move === 'smash',
      n = ramp(0.25, 0.62) - ramp(0.78, 1);
    const y = high ? 18 : move === 'paddle' ? 46 : 33;
    pose.right = [
      [hand + 9, y + 5],
      [hand + 21 - 34 * n, y - 7 + 10 * n],
    ];
    pose.left = down(-1);
    pose.prop = (g) => {
      const [x, y] = pose.right![1];
      const end: Point = [x + 14 - 24 * n, y - 17];
      racket(g, [x, y], end, move === 'paddle');
      const d = t - 0.4,
        contact = (0.4 - 0.25) / (0.62 - 0.25);
      const bx = hand + 35 - 58 * contact + 7 + Math.abs(d) * 117;
      const by = (high ? 18 : move === 'paddle' ? 46 : 33) - 24 + 10 * contact + Math.abs(d) * (high ? 90 : 25);
      if (high) paintTools(g).poly(white, bx, by, bx + 4, by - 9, bx + 10, by - 4);
      disk(g, high ? white : '#e9fd66', bx, by, 3);
    };
  }
  return pose;
}

export function hoop(g: Brush) {
  const { rect: r } = paintTools(g);
  r(ink, 85, 4, 4, 92);
  r('#b15c42', 85, 5, 1, 85);
  r(ink, 62, 2, 32, 18);
  r('#c7d6de', 64, 4, 28, 14);
  r('#722f37', 71, 8, 14, 10);
  r('#f7b98b', 73, 9, 10, 7);
  for (let i = 0; i < 5; i++) stroke(g, white, [59 + i * 6, 25], [63 + i * 4, 38]);
  r(white, 62, 33, 18);
  r('#ff723e', 57, 23, 28, 3);
}
