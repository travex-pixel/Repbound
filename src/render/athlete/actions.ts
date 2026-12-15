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
export function ball(ctx: Brush, x: number, y: number, spin = 0) {
  const { rect: r } = paintTools(ctx);
  disk(ctx, ink, x, y, 9);
  disk(ctx, '#aa392c', x, y, 8);
  disk(ctx, '#ee5d23', x, y - 1, 7);
  disk(ctx, '#ff963b', x - 2, y - 2, 5);
  const u = Math.cos(spin), v = Math.sin(spin);
  function seam(a: number, b: number): Point {
    return [x + a * u - b * v, y + a * v + b * u];
  }
  stroke(ctx, '#662931', seam(-8,0), seam(8,0));
  stroke(ctx, '#662931', seam(0,-8), seam(0,8));
  for (const sign of [-1,1]) {
    let prev = seam(sign, -8);
    for (let i = -7; i <= 8; i++) {
      const point = seam(sign * (6 - i*i/13), i);
      stroke(ctx, '#752933', prev, point);
      prev = point;
    }
  }
  r('#ffdb85', x - 5, y - 5, 3, 2);
  r('#fff6cc', x - 4, y - 5, 2);
  r('#ff8a38', x + 3, y + 6, 2);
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
export function choreography(move: Move, frame: number, span: number, miss: boolean | "long" = false): Pose {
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
  if(move==='read' || move==='sip'||move==='playKeys'||move==='tend'){
    const smooth=(x:number)=> x*x*(3-2*x);
    const n=smooth(ramp(0,.19))-smooth(ramp(.80,1));
    if(move==='read'){
      pose.dy=23*n;
      const leg=(s:number):Leg=>[[s*(9+7*n),79-15*n],[s*12,99-pose.dy]];
      pose.legs=[leg(-1),leg(1)];
      const reach=(s:number):Arm=>[[s*(hand+1),49],[s*(hand+(11-hand)*n),62-17*n]];
      pose.left=reach(-1);pose.right=reach(1);
      pose.prop=g=>{
        if(n<.22)return;
        const {rect:r,poly:p}=paintTools(g);
        const y=pose.left![1][1]-5;
        const w=pose.right![1][0];
        for(const s of [-1,1]){
          p(ink,0,y,0,y+13,s*w,y+9,s*w,y-4);
          p(s===1?'#28818a':'#43ac9c',0,y+2,0,y+12,s*(w-1),y+8,s*(w-1),y-2);
          stroke(g,white,[0,y+1],[s*(w-1),y-3]);
        }
        r(gold,0,y+3,1,10);r(white,-7,y+2,4,2);
        if(t>.36&&t<.65){const u=(t-.36)/.29;p(white,0,y,0,y+10,10-20*u,y+7,10-20*u,y-3-6*Math.sin(u*Math.PI))}
      }
    }else if(move==='playKeys'){
      pose.dy=n*(1.4+1.4*Math.sin(8*Math.PI*t));
      const arm=(s:number):Arm=>[[s*hand,49],[s*(hand+n*(10-hand)+n*5*Math.cos(16*t)),62+n*(7+2*Math.sin(47*t+s))]];
      pose.left=arm(-1);pose.right=arm(1);
      pose.prop=g=>{
        const {rect:r}=paintTools(g);const y=72-pose.dy;
        r(ink,-29,y-1,58,12);r('#455681',-28,y,56,9);
        for(let x=-26;x<27;x+=3){r(white,x,y,2,5);if(x%4)r(ink,x+2,y,2,3)}
        for(const [x] of [pose.right![1],pose.left![1]]){r(mint,x-2,y,4,5);}
      }
    }else if(move==='sip'){
      const sip=smooth(ramp(.18,.37))-smooth(ramp(.54,.73));
      pose.right=[[hand+3,48-10*sip],[hand-(hand-8)*n,62-12*n-24*sip]];
      pose.left=[[-hand,49],[-hand+12*n,62-11*n]];
      pose.prop=g=>{
        if(n<.25)return;
        const [x,y]=pose.right![1]; const {rect:r}=paintTools(g);
        disk(g,white,x+2,y-2,4);disk(g,ink,x+2,y-2,2);
        r(ink,x-10,y-7,11,11);r('#ffe8b1',x-9,y-6,9,9);r('#96593a',x-8,y-6,7,2);
        for(let i=0;i<3;i++){const d=(frame+4*i)%12;r('#ffefd998',x-4+Math.sin(d*.5)*2,y-8-d,2,2)}
      }
    }else{
      pose.right=[[hand,46],[hand+12*n,61-36*n]];
      pose.prop=g=>{
        if(n<.24)return;
        const [x,y]=pose.right![1]; const {rect:r,poly:p}=paintTools(g);
        p('#328684',x,y,x+12,y,x+17,y-4,x+10,y+6,x,y+7);r(mint,x,y-1,11,3);
        if(n>.9)for(let j=0;j<4;j++)r('#8aefff',x+16+j,y-3+(frame*3+j*4)%12,1,2)
      }
    }
  } else
  if (move === 'tree') {
    // Weight shifts over the planted foot, then the hands rise into a held tree pose.
    const ease = (v:number) => v*v*(3-2*v);
    const opening = ease(ramp(0, .29)) - ease(ramp(.77,1));
    const rise = ease(ramp(.18,.48)) - ease(ramp(.64,.94));
    pose.dx = -4*opening;
    pose.legs = [
      [[-6+3*opening,78],[-8+4*opening,98]],
      [[7+14*opening,78-11*opening],[9-8*opening,98-20*opening]],
    ];
    const arm=(s:number):Arm=>[
      [s*(hand+2+2*rise+10*Math.sin(rise*Math.PI)),48-29*rise],
      [s*(hand+1-3*rise+21*Math.sin(rise*Math.PI)),62-57*rise],
    ];
    pose.left=arm(-1);pose.right=arm(1);
    pose.back=g=>{
      const {poly:p,rect:r}=paintTools(g);
      g.save();g.translate(-Math.round(pose.dx),0)
      p('#173245',-34,101,34,101,40,108,-40,108);
      p('#3c928f',-33,101,33,101,38,106,-38,106);
      r('#94ead8',-33,104,65,1);g.restore()
    };
  } else if (move === 'dink') {
    // The forward face of the paddle reaches (55,54) at contact.
    const reach = Math.sin(Math.PI * t) ** 2;
    const lift = Math.max(0, Math.sin((t - 0.5) * 2 * Math.PI));
    const set = Math.max(0,Math.sin(2*Math.PI*t));
    pose.dy = 4 + 2*set - 3 * lift;
    pose.legs = [
      [[-18, 76],[-23,99 - pose.dy]],
      [[21, 76],[23,99 - pose.dy]],
    ];
    pose.left = [[-hand - 6,44],[-hand - 1,32 + 6 * reach]];
    const grip: Point = [29 + 8 * reach - 2*set,58 - 7 * reach + 4*set - 9 * lift];
    pose.right = [[hand + 2,47 + 3 * reach], grip];
    pose.prop = (g) => racket(g, grip, [grip[0] + 13,grip[1] - 1 + 3*set - 9 * lift],true);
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
    // Opposed contact phases. The planted ankle stays on the ground through hip travel.
    const angle = 2 * Math.PI * t * (walk ? 2 : dash ? 5 : 3);
    const n = Math.sin(angle), swing = Math.cos(angle);
    const step = walk ? 5 : dash ? 11 : 9;
    pose.dy = -(walk ? 1.4 : 4) * swing ** 2;
    const leg = (s: number): Leg => {
      const lift = Math.max(0, -s * swing);
      return [
        [s * 6 + s * n * step * .5 + lift * (walk ? 2 : 9), 78 - lift * (walk ? 3 : 12)],
        [s * 7 + s * n * step * .72, 98 - pose.dy - lift * (walk ? 6 : 18)],
      ];
    };
    const arm = (s: number): Arm => [
      [s * (hand + 1) - s * n * (walk ? 4 : 5), 47 - s * swing * 2],
      [s * (hand - (walk ? 0 : 7)) - s * n * (walk ? 6 : 5), walk ? 61 - 4 * n*n : 41 - s*n*8],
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
    const load = ramp(0.32, 0.46);
    const lift = ramp(0.39, 0.54);
    const follow = ramp(0.54, 0.63);
    const settle = ramp(0.77, 1);
    const jump = Math.sin(Math.PI * ramp(0.41, 0.72));
    const dip = 5 * (load - lift);
    pose.dy = dip - 11 * jump;
    const reach = lift - settle;
    pose.right = [
      [hand + 5 - 3 * reach, 47 - 27 * reach],
      [hand + 9 - 8 * reach + 7 * (follow - settle), 55 - 48 * reach + 5 * dribble + 5 * (follow - settle)],
    ];
    pose.left = [
      [-hand - 3 * reach, 47 - 24 * reach],
      [-hand + 12 * reach, 61 - 52 * reach],
    ];
    pose.back = (g) => {
      g.save();
      g.translate(0, -Math.round(pose.dy));
      hoop(g, t < 0.783);
      g.restore();
    };
    pose.prop = (g) => {
      const [x, y] = pose.right![1];
      if (t < 0.54) {
        ball(g, x, y + 10 + dribble * 26 - 17 * lift, dribble * 0.6 + lift);
        return;
      }
      // Flight is in court coordinates. The wrist can follow through and the
      // player can land without pulling the ball or the rim down with them.
      g.translate(0, -Math.round(pose.dy));
      const flight = ramp(0.54, 0.81);
      const rebound = ramp(0.81, 1);
      const side = miss === 'long' ? 1 : -1;
      const rimX = miss ? 71 + side * 14 : 71;
      const rimY = miss ? 14 : 24;
      function path(f: number): Point {
        return [
          (hand + 1) * (1 - f) + rimX * f,
          -11 + (rimY + 11) * f - 118 * f * (1 - f),
        ];
      }
      const [bx, by] = path(flight);
      if (!rebound) {
        for (let i = 1; i <= 3 && flight > i * 0.065; i++) {
          const [tx, ty] = path(flight - i * 0.065);
          disk(g, '#ffc25a72', tx, ty, 6 - i);
        }
      }
      ball(g, bx + (miss ? side * 17 : 5) * rebound,
        by + (miss ? rebound * (88 * rebound - 68) : rebound * (45 + 16 * rebound)),
        1 + 4 * flight + 2 * rebound * (miss ? side : 1));
      if (flight > 0.9) {
        const pull = miss ? 0 : Math.sin(Math.PI * Math.min(1, rebound * 1.7));
        net(g,pull);
        if (rebound && rebound < 0.82) {
          const { rect: r } = paintTools(g);
          for (const d of [-1,1]) {
            const x = rimX + d * (9 + 13 * rebound);
            const y = rimY - 4 - Math.sin(rebound * Math.PI) * 9;
            r(miss ? gold : mint, x - 2, y, 5, 1);
            r(white, x, y - 2, 1, 5);
          }
        }
      }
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

// Front weave is drawn over a made basket, below the board and above the ball.
function net(g: Brush, pull = 0) {
  const { rect: r } = paintTools(g);
  const end = 39 + pull * 6;
  for (let i = 0; i <= 4; i++) {
    const a: Point = [59 + i * 6, 25];
    const b: Point = [62 + i * 4.5 + pull * 2, end];
    stroke(g, '#c4e2ed', a, b);
    if (i < 4) {
      stroke(g, white, a, [b[0]+4.5, end]);
      stroke(g, '#95adca', [a[0]+6, 25], b);
    }
  }
  r(ink, 56, 22, 30, 5);
  r('#da4a29', 57, 23, 28, 3);
  r('#ff9940', 57, 23, 28, 2);
  r('#ffe595', 59, 23, 12);
}
export function hoop(g: Brush, showNet = true) {
  const { rect: r, poly: p } = paintTools(g);
  r(ink, 85, 4, 5, 96);
  r('#805163', 86, 5, 2, 92);
  r('#ffa96a', 85, 9, 1, 69);
  r(ink, 61, 0, 35, 21);
  r('#516587', 63, 2, 31, 17);
  r('#9ac6dc', 64, 3, 29, 15);
  p('#c7e6ef',64,3,77,3,66,18,64,18);
  p('#c7e6ef',81,3,85,3,74,18,70,18);
  r(white, 64, 3, 29);
  r('#682d3a', 70, 7, 16, 12);
  r('#ff8950', 71, 8, 14, 10);
  r('#4a4b64', 73, 10, 10, 8);
  r(ink, 75, 18, 7, 5);
  if (showNet) net(g);
}
