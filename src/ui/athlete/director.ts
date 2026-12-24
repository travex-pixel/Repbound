import type { Sport } from './model';
export const moves = {
  Strength: 'curl',
  Run: 'run',
  Walk: 'walk',
  Sprints: 'dash',
  Basketball: 'shoot',
  Badminton: 'smash',
  Pickleball: 'paddle',
  Golf: 'swing',
  Cycling: 'ride',
  Swim: 'swim',
  Bodyweight: 'squat',
  Mobility: 'stretch',
  Yoga: 'tree',
  'Other sport': 'jump',
  'Racket sport': 'serve',
} as const satisfies Record<Sport, string>;
export type Move =
  | 'read' | 'sip' | 'playKeys' | 'tend'
  | 'dink'
  | 'pickup'
  | 'bench'
  | 'incline'
  | 'press'
  | 'row'
  | 'pull'
  | 'extend'
  | 'hinge'
  | 'lunge'
  | 'brace'
  | 'pushup'
  | (typeof moves)[Sport]
  | 'one'
  | 'wave'
  | 'proud'
  | 'smile'
  | 'drink'
  | 'sit'
  | 'sleep'
  | 'idle';
export type Cue = { montage?: Move[]; move: Move; offset: number; kind: 'camp' | 'reward' | 'preview' };
export type Beat = 'approach' | 'act' | 'return' | 'ready' | 'cheer' | 'idle';
export function direct(
  c: Cue,
  elapsed: number,
  motion = true
): { beat: Beat; move: Move; frame: number; x: number; done: boolean } {
  const t = Math.max(0, elapsed),
    walk = c.offset && motion ? 560 : 0;
  const pose = (beat: Beat, move: Move, frame: number, x = 0, done = false) => ({
    beat,
    move,
    frame: move === 'shoot' || move === 'tree' ? frame : Math.floor(frame),
    x: Math.round(x),
    done,
  });
  if (c.kind === 'preview') return pose('act', c.move, motion ? (t % 2400) / 75 : 14);
  if (c.kind === 'reward') {
    const sequence = c.montage?.length ? c.montage : [c.move];
    const length = sequence.length === 1 ? 2400 : sequence.length * 1120;
    if (!motion || t >= length + 1460) return pose('cheer', 'proud', 3, 0, true);
    if (t < 320) return pose('ready', 'idle', t / 80);
    if (t < 320 + length) {
      const index = ((t - 320) * sequence.length) / length;
      return pose('act', sequence[Math.floor(index)], (index % 1) * 32);
    }
    return pose('cheer', 'proud', (t - 320 - length) / 90);
  }
  if (c.move === 'idle') return pose('idle', 'idle', motion ? t / 180 : 0);
  if (t < walk) return pose('approach', 'walk', t / 70, (c.offset * t) / walk);
  if (t < walk + 2400) return pose('act', c.move, motion ? (t - walk) / 75 : 14, c.offset);
  if (t < walk * 2 + 2400) return pose('return', 'walk', t / 70, c.offset * (1 - (t - walk - 2400) / walk));
  return pose('idle', 'idle', 0, 0, true);
}
export function greeting(n: number, last?: Sport): Move {
  const list: Move[] = [
    last === 'Strength' ? 'proud' : last === 'Run' ? 'stretch' : 'wave',
    'smile',
    last === 'Strength' ? 'wave' : 'proud',
    'stretch',
    'drink',
  ];
  return list[n % list.length];
}

// Horizontal deck coordinates are in scene pixels relative to the centre.
// Replacing a route samples its live position, so ambient actions can be interrupted.
export type Route = { from: number; to: number; move: Move; hold?: boolean; miss?: boolean; long?: boolean };
export function routeFrame(route: Route, t: number, motion = true) {
  const { from, to, move } = route;
  const duration = motion ? Math.abs(to - from) * 13 : 0;
  const sample = (beat: string, action: Move, frame: number, x = to, done = false, hidden = false) => ({
    beat,
    move: action,
    frame: action === 'shoot' ? frame : Math.floor(frame),
    x: Math.round(x),
    done,
    hidden,
    flip: (beat === 'approach' && to < from) || (beat === 'return' && move === 'run'),
  });
  if (t < duration) return sample('approach', 'walk', t / 44, from + ((to - from) * t) / duration);
  if (route.hold) return sample('idle', 'idle', motion ? t / 180 : 0, to, move === 'walk');
  if (!motion) return sample('act', move, 14, to, t >= 1300);
  const local = t - duration;
  const pickup = ['curl', 'drink', 'shoot', 'sleep', 'paddle', 'smash', 'serve'].includes(move);
  const delay = pickup ? 360 : move === 'run' ? 420 : 0;
  if (local < delay)
    return sample(
      'ready',
      move === 'run' ? 'stretch' : move === 'sleep' ? 'squat' : 'pickup',
      (32 * local) / delay
    );
  const act = local - delay;
  const length = ['read','sip','playKeys','tend'].includes(move) ? 4600 : move === 'shoot' ? 1740 : move === 'sleep' ? 3200 : move === 'run' ? 1600 : 2240;
  if (act < length) {
    const n = act / length;
    if (move === 'sleep') return sample('act', move, 14, to, false, n > 0.12 && n < 0.87);
    if (move === 'run') return sample('act', move, 32 * n, to + 42 * (1 - Math.min(1, (32 * n) / 29)));
    return sample('act', move, 32 * n);
  }
  const end = act - length;
  if (move === 'shoot' && end < 620) return sample('cheer', route.miss ? 'smile' : 'proud', end / 70);
  if ((move === 'curl' || move === 'drink') && end < 360) return sample('return', 'pickup', (32 * end) / 360);
  if (move === 'run' && end < 650) return sample('return', 'walk', end / 40, to + 42 * (1 - end / 650));
  return sample('idle', 'idle', 0, to, true);
}
export function aim(elapsed: number, round: number, start = 0, direction = 1) {
  const period = 1840 - round * 180;
  const phase = (direction < 0 ? 200 - start : start) + (elapsed * 200) / period;
  return Math.round(100 - Math.abs((phase % 200) - 100));
}
export function points(value: number) {
  const distance = Math.abs(value - 50);
  return distance <= 5 ? 3 : distance <= 16 ? 2 : 0;
}
