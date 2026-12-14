import { dateOfForm, formHistory, showForm } from '../../core/character/form';
import { computeProgress } from '../../core/progression';
import type { KitId, ActivityCategory, BodyRegion, Workout } from '../../core/types';
import { replayLedger } from '../../core/progression/engine';
import type { RegionCredit } from '../../core/character/physique';
import type { Target } from '../../core/types';
import type { GameRuntime } from '../../state/boot';
import { createMemoryStorage, SaveStore, SAVE_PREFIX, BACKUP_PREFIX } from '../../core/save/store';
import { PLAYER_SLOT } from '../../core/save/schema';

export const sports = {
  Strength: 'strength',
  Run: 'run',
  Walk: 'walk',
  Sprints: 'run',
  Basketball: 'sport',
  Badminton: 'racket',
  Pickleball: 'racket',
  Golf: 'sport',
  Cycling: 'cycle',
  Swim: 'swim',
  Bodyweight: 'bodyweight',
  Mobility: 'mobility',
  Yoga: 'mobility',
  'Other sport': 'sport',
  'Racket sport': 'racket',
} as const satisfies Record<string, ActivityCategory>;
export type Sport = keyof typeof sports;
export const choices = Object.keys(sports) as Sport[];
export const regions: Record<BodyRegion, string> = {
  full: 'Full body',
  upper: 'Upper body',
  lower: 'Lower body',
  core: 'Core',
};

export function sportOf(w: Workout): Sport {
  const matching = choices.filter((s) => sports[s] === w.category);
  if (w.category === 'sport' || w.category === 'racket') {
    return matching.find((s) => s === w.title) ?? (w.category === 'sport' ? 'Other sport' : 'Racket sport');
  }
  return matching.find((s) => s === w.title) ?? matching[0];
}
// Only the applied regional stimulus, after recovery and caps. These proportions
// are shares of a single workout, not estimated changes in muscle mass.
export function impact(credit?: RegionCredit) {
  const entries = Object.entries(credit ?? {}) as [Target, number][];
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  if (!total) return [];
  return entries.sort((a, b) => b[1] - a[1]).map(([region, amount]) => ({ region, share: amount / total }));
}

// A comparison uses the same appearance and rules on both sides. The ledger is
// the only input. No image cache, synthetic sessions or rescaling by RPG stage.
export function timeline(workouts: Workout[], asOf?: string) {
  const rows = workouts
    .filter((w) => w.source.kind !== 'demo')
    .sort((a, b) => Date.parse(a.performedAt) - Date.parse(b.performedAt) || a.id.localeCompare(b.id));
  const { progress: now, regions } = replayLedger(rows, { includeRegions: true });
  const moments = [0, 1, 3, 5, 10, 20, 35, 60, 100, 200].filter((n) => n < rows.length);
  const credits = regions ?? new Map<string, RegionCredit>();
  const form = formHistory(rows, credits, asOf ?? rows.at(-1)?.performedAt ?? '1970-01-01');
  const current = showForm(now.morphology, form.current);
  const peakDay = dateOfForm(form.peak);
  const peak = form.peak.total && peakDay !== rows.at(-1)?.performedAt.slice(0, 10)
    ? showForm(computeProgress(rows.filter(w=>w.performedAt.slice(0,10)<=peakDay)).morphology, form.peak)
    : showForm(now.morphology, form.peak);
  return { rows, now, regions: credits, moments, latest: rows.at(-1), form, current, peak };
}

export function checkImport(rt: GameRuntime, text: string) {
  const scratch = createMemoryStorage();
  for (const prefix of [SAVE_PREFIX, BACKUP_PREFIX]) {
    const key = prefix + PLAYER_SLOT;
    const value = rt.storage.getItem(key);
    if (value !== null) scratch.setItem(key, value);
  }
  return new SaveStore(scratch).importJson(text, rt.clock(), PLAYER_SLOT);
}

// A resolved flush can still indicate quota failure. Never tell the athlete
// their workout is durable until the backend acknowledged the transaction.
export async function confirmWrite(rt: GameRuntime) {
  const { storage, store } = rt;
  await storage.flush();
  return (
    store.getState().storageError ||
    storage.lastError ||
    (storage.backend !== 'indexeddb' || storage.pending ? 'Storage unavailable or still writing.' : null)
  );
}

export const recoveryKey = 'repbound:before-athlete-restore';
export const diaryKey = 'repbound:athlete-diary';
export const consentKey = 'repbound:athlete-adult-v1';
export type EventName =
  | 'shop_open' | 'court_started' | 'wear_mix'
  | `${'wear'|'claim'|'preview'}_${KitId}`
  | 'created'
  | 'logged'
  | 'view'
  | 'reaction'
  | 'rest_interaction'
  | 'mirror'
  | 'share_started'
  | 'share_exported'
  | 'return'
  | 'save_error'
  | 'display_interest';

// Opt-in only. Local calendar dates and event names, without names, stats,
// workout payloads, free text, tracking IDs or outbound requests.
export function record(rt: GameRuntime, event: EventName) {
  const raw = rt.storage.getItem(diaryKey);
  if (!raw) return;
  try {
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    rt.storage.setItem(diaryKey, JSON.stringify([...entries.slice(-1999), [rt.clock().slice(0, 10), event]]));
  } catch {
    /* A damaged optional diary must never block a workout. */
  }
}
