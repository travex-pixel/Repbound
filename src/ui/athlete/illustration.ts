import type { Target, Workout } from '../../core/types';
import { computeProgress } from '../../core/progression';

export const routes = ['Upper', 'Legs', 'Run'] as const;
export type Route = (typeof routes)[number];

// Onboarding only. Never expose synthetic entries to the save, journal or rewards.
export function illustration(route?: Route) {
  const targets: Target[] | undefined =
    route === 'Upper'
      ? ['biceps', 'shoulders', 'chest']
      : route === 'Legs'
        ? ['quads', 'glutes', 'calves']
        : undefined;
  return computeProgress(
    Array.from({ length: route ? 100 : 0 }, (_, i): Workout => {
      const when = new Date(Date.UTC(2025, 0, 1 + Math.floor((7 * i) / 3))).toISOString();
      return {
        id: 'illustration-' + i,
        category: route === 'Run' ? 'run' : 'strength',
        targets,
        durationMin: 45,
        performedAt: when,
        loggedAt: when,
        source: { kind: 'manual' },
      };
    })
  ).morphology;
}
