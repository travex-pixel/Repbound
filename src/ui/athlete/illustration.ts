import type { Target, Workout } from '../../core/types';
import { computeProgress } from '../../core/progression';

export const routes = ['Upper', 'Back', 'Legs', 'Run', 'Hybrid'] as const;
export type Route = (typeof routes)[number];
export const examples = [10, 30, 100] as const;
export type SampleCount = (typeof examples)[number];
const plans: Record<Exclude<Route, 'Hybrid' | 'Run'>, Target[]> = {
  Upper: ['biceps', 'triceps', 'chest'],
  Back: ['lats', 'upperBack', 'traps', 'shoulders'],
  Legs: ['quads', 'glutes', 'hamstrings', 'calves'],
};

// The demo passes only its drawing inputs to the welcome screen. It has no store.
export function illustration(route?: Route, count: SampleCount = 100) {
  const hybrid = ['Upper', 'Run', 'Back', 'Legs'] as const;
  return computeProgress(
    Array.from({ length: route ? count : 0 }, (_, i): Workout => {
      const day = route === 'Hybrid' ? hybrid[i % hybrid.length] : route;
      const when = new Date(Date.UTC(2025, 0, 1 + Math.floor((7 * i) / 3))).toISOString();
      return {
        id: 'illustration-' + i,
        category: day === 'Run' ? 'run' : 'strength',
        targets: day && day !== 'Run' ? plans[day] : undefined,
        durationMin: 45,
        performedAt: when,
        loggedAt: when,
        source: { kind: 'manual' },
      };
    })
  ).morphology;
}
