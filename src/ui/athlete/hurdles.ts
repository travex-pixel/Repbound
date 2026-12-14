// A short run is a sequence of one-touch crossings. The pad, cue, pose
// and judgement all use the time remaining to the same crossing.
export const flightMs = 760;
export const apex = flightMs / 2;
export const spacing = 184;
export const pace = (score: number) => 1610 - Math.min(score, 12) * 41 + [0, -77, 38, -44, 60][score % 5];
export const pad = (score: number) => (27 * pace(score)) / spacing;

export type Run = {
  phase: 'ready' | 'running' | 'early' | 'late';
  score: number;
  remaining: number;
  takeoff?: number;
  air: number;
  perfect: boolean;
};
export const start: Run = { phase: 'ready', score: 0, remaining: pace(0) * 0.78, air: 0, perfect: false };

export const inZone = (s: Run) => Math.abs(s.remaining - apex) <= pad(s.score);
export const prompt = (s: Run) =>
  s.phase !== 'running'
    ? s.phase
    : s.takeoff !== undefined
      ? 'jump'
      : s.air > 0
        ? 'clear'
        : inZone(s)
          ? 'go'
          : 'approach';

export function leap(s: Run, practice: boolean): Run {
  if (s.phase !== 'running') return { ...start, phase: 'running' };
  if (s.air || s.takeoff !== undefined || (practice && !inZone(s))) return s;
  return { ...s, takeoff: s.remaining, air: flightMs };
}

export function advanceRun(s: Run, ms: number, practice: boolean): Run {
  if (s.phase !== 'running') return s;
  const step = Math.min(Math.max(ms, 0), 40);
  const remaining = Math.max(practice && s.takeoff === undefined ? apex : 0, s.remaining - step);
  const air = Math.max(0, s.air - step);
  if (remaining > 0) return { ...s, air, remaining };
  const lead = s.takeoff ?? 0;
  if (Math.abs(lead - apex) > pad(s.score))
    return { ...s, air: 0, remaining: 0, phase: lead > apex ? 'early' : 'late' };
  // Carry sub-frame time across the hurdle so the ground never jumps back.
  return {
    phase: 'running',
    score: s.score + 1,
    remaining: pace(s.score + 1) + s.remaining - step,
    perfect: Math.abs(lead - apex) <= pad(s.score) * 0.34,
    air,
  };
}

// A local best stores only successful takeoff times, in ms before each gate.
// An older numeric best has no replay until a timed run matches or beats it.
export const traceLimit = 512;
export function readTrace(raw: string | null, best: number): number[] {
  if (!raw || raw.length > traceLimit * 24) return [];
  try {
    const times: unknown = JSON.parse(raw);
    if (
      Array.isArray(times) &&
      times.length === Math.min(best, traceLimit) &&
      times.every((value, i) => typeof value === 'number' && Math.abs(value - apex) <= pad(i))
    )
      return times;
  } catch {
    /* The score remains usable without a replay. */
  }
  return [];
}

export function ghostAir(s: Run, times: readonly number[]): number | undefined {
  if (s.phase !== 'running' || !times.length) return;
  const i = s.score;
  if (i > 0 && times[i - 1] !== undefined) {
    const air = flightMs - times[i - 1] - (pace(i) - s.remaining);
    if (air > 0) return air;
  }
  if (times[i] === undefined) return;
  const since = times[i] - s.remaining;
  return since < 0 ? 0 : Math.max(0, flightMs - since);
}
