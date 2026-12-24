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

// One clock per mounted wall. Active milliseconds, never frame counts.
// Scoring buffered contacts carries the remainder into the new flight.
export class DinkClock {
  rally = ready;
  practice = false;
  elapsed = 0;
  paused = false;
  perfect = false;
  private pending = false;
  private last = 0;
  get idle() {
    return ['ready', 'late', 'early'].includes(this.rally.phase);
  }
  get progress() {
    return this.elapsed / period(this.rally.score);
  }
  mode(practice: boolean) {
    if (!this.idle) return;
    this.practice = practice;
    this.rally = ready;
    this.elapsed = 0;
    this.perfect = false;
  }
  update(time: number, action: 'hit' | 'serve' | 'tick' | 'pause' | 'resume' = 'tick') {
    const events: Rally[] = [];
    const set = (s: Rally) => {
      this.rally = s;
      events.push(s);
    };
    const dt = Math.max(0, time - this.last);
    this.last = Math.max(time, this.last);
    if (this.paused) {
      if (action === 'resume') this.paused = false;
      return events;
    }
    if (this.idle) {
      if (action === 'serve') {
        this.elapsed = 0;
        this.perfect = this.pending = false;
        set(tap(this.rally, this.practice));
      }
    } else {
      this.elapsed += dt;
      // Snap sub-microsecond floating point cancellation at exact boundaries.
      const settle = () => {
        while (true) {
          const n = Math.round(this.progress * 1e9) / 1e9;
          const next = advance(this.rally, n, this.practice);
          if (next === this.rally) break;
          if (next.phase === 'out') {
            this.elapsed = Math.max(0, this.elapsed - period(this.rally.score));
            this.perfect = this.pending;
            this.pending = false;
          } else this.perfect = false;
          set(next);
        }
        if (this.practice && this.rally.phase === 'bounce')
          this.elapsed = Math.min(this.elapsed, 0.97 * period(this.rally.score));
      };
      settle();
      if (action === 'hit' && !this.idle) {
        const next = tap(this.rally, this.practice);
        if (next !== this.rally) {
          if (next.phase === 'queued') {
            const duration = period(this.rally.score);
            this.pending = !this.practice && Math.abs(this.elapsed - duration) <= 65.000001;
            this.elapsed = Math.min(duration, this.elapsed);
          }
          set(next);
          settle();
        }
      }
    }
    if (action === 'pause') this.paused = true;
    return events;
  }
}
