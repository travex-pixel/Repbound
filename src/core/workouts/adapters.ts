import type { WorkoutSourceAdapter } from '../types';

/** Self-reported entries. Never verified. */
export const MANUAL_ADAPTER: WorkoutSourceAdapter = {
  id: 'manual',
  displayName: 'Manual entry',
  verifiesActivity: false,
  async isAvailable() {
    return true;
  },
  async fetchSince() {
    return []; // manual workouts are created by the logger, not fetched
  },
};

/**
 * Registry of workout sources. v1 ships only the manual adapter; nothing here touches the network.
 *
 * Shape a future provider (Apple Health, Health Connect, Strava) implements:
 *   { id: 'strava', displayName: 'Strava', verifiesActivity: true,
 *     isAvailable: () => Promise<boolean>,            // is the user connected?
 *     fetchSince: (iso) => Promise<Workout[]> }       // map to Workout with source.kind 'external',
 *                                                     // stable id `${provider}:${externalId}` (idempotent)
 * Register it with registerAdapter(). External sessions flow through the same ledger and rules as manual ones.
 */
const registry = new Map<string, WorkoutSourceAdapter>([[MANUAL_ADAPTER.id, MANUAL_ADAPTER]]);

export function registerAdapter(adapter: WorkoutSourceAdapter): void {
  registry.set(adapter.id, adapter);
}

export function getAdapter(id: string): WorkoutSourceAdapter | undefined {
  return registry.get(id);
}

export function listAdapters(): WorkoutSourceAdapter[] {
  return [...registry.values()];
}
