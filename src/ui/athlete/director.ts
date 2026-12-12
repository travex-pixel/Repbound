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
  'Other sport': 'jump',
  'Racket sport': 'serve',
} as const satisfies Record<Sport, string>;
export type Move =
  | 'bench'
  | 'press'
  | 'row'
  | 'pull'
  | 'extend'
  | 'hinge'
  | 'lunge'
  | 'brace'
  | 'pushup'
  | (typeof moves)[Sport]
  | 'wave'
  | 'proud'
  | 'smile'
  | 'drink'
  | 'sit'
  | 'sleep'
  | 'idle';
export type Cue = { move: Move; offset: number; kind: 'camp' | 'reward' | 'preview' };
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
    frame: Math.floor(frame),
    x: Math.round(x),
    done,
  });
  if (c.kind === 'preview') return pose('act', c.move, motion ? (t % 2400) / 75 : 14);
  if (c.kind === 'reward') {
    if (!motion || t >= 3860) return pose('cheer', 'proud', 3, 0, true);
    if (t < 320) return pose('ready', 'idle', t / 80);
    if (t < 2720) return pose('act', c.move, (t - 320) / 75);
    return pose('cheer', 'proud', (t - 2720) / 90);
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
