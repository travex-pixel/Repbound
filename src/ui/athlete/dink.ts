// Elapsed time is per exchange. A return can be buffered from the bounce
// until contact, but only the paddle meeting the ball counts a point.
export const wall = 0.39;
export const bounce = 0.7;
export type Rally = {
  phase: 'ready' | 'out' | 'back' | 'bounce' | 'queued' | 'early' | 'late';
  score: number;
};
export const ready: Rally = { phase: 'ready', score: 0 };

export function period(score: number) {
  return 1560 - Math.min(11, score) * 52 + [0, 50, -45, 25][score % 4];
}

export function tap(s: Rally, practice: boolean): Rally {
  switch (s.phase) {
    case 'ready':
    case 'early':
    case 'late':
      return { phase: 'out', score: 0 };
    case 'back':
      return practice ? s : { ...s, phase: 'early' };
    case 'bounce':
      return { ...s, phase: 'queued' };
    default:
      return s;
  }
}

export function advance(s: Rally, progress: number, practice: boolean): Rally {
  if (s.phase === 'out' && progress >= wall) return { ...s, phase: 'back' };
  if (s.phase === 'back' && progress >= bounce) return { ...s, phase: 'bounce' };
  if (s.phase === 'queued' && progress >= 1) return { phase: 'out', score: s.score + 1 };
  if (s.phase === 'bounce' && !practice && progress > 1.07) return { ...s, phase: 'late' };
  return s;
}
