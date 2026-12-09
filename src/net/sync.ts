// Background sync for a configured build. Local Demo Mode never calls this (startNetSync returns a no-op).
// Rules: only the real player slot is ever queued; nothing is queued until the player has linked this device to the
// account (they pressed "Upload my progress"), so a sign-in never silently merges two ledgers; the outbox drains while
// signed in and online, on the 'online' event and on a slow timer (the outbox applies its own backoff per op).
import type { StorageLike } from '../core/save/store';
import type { Workout } from '../core/types';
import { PLAYER_SLOT } from '../core/save/schema';
import type { WorkoutChange } from '../state/store';
import { newId } from '../state/clock';
import type { Outbox } from '../state/outbox';
import { canUploadSlot } from './link';
import { isUploadableWorkout } from '../core/workouts/validate';

export const LINKED_KEY = 'repbound:linked:';
export const QUEUED_KEY = 'repbound:queued:';

export const isLinked = (storage: StorageLike, uid: string): boolean => storage.getItem(LINKED_KEY + uid) === PLAYER_SLOT;
export const markLinked = (storage: StorageLike, uid: string): void => storage.setItem(LINKED_KEY + uid, PLAYER_SLOT);

function readQueued(storage: StorageLike, uid: string): Set<string> {
  try { return new Set(JSON.parse(storage.getItem(QUEUED_KEY + uid) ?? '[]') as string[]); } catch { return new Set(); }
}

/**
 * Queue the player's workouts that were never queued for this account. Returns how many were queued.
 * Pure over its inputs (storage + outbox), so it is unit-tested without a network.
 */
export function queueNewWorkouts(opts: {
  storage: StorageLike; uid: string; slot: string; workouts: readonly Workout[];
  enqueue: (w: Workout, slot: string, uid: string) => unknown;
}): number {
  const { storage, uid, slot, workouts, enqueue } = opts;
  if (!canUploadSlot(slot) || !isLinked(storage, uid)) return 0;
  const done = readQueued(storage, uid);
  let n = 0;
  for (const w of workouts) {
    if (done.has(w.id) || !isUploadableWorkout(w)) continue;
    enqueue(w, slot, uid);
    done.add(w.id);
    n++;
  }
  if (n) storage.setItem(QUEUED_KEY + uid, JSON.stringify([...done]));
  return n;
}

/** The account an outbox op was queued for (ops carry it in their payload). */
export function opAccount(op: { payload: unknown }): string | null {
  const p = op.payload as { uid?: unknown } | null;
  return p && typeof p.uid === 'string' ? p.uid : null;
}

export interface SyncDeps {
  outbox: Outbox;
  storage: StorageLike;
  /** Current slot and workouts of the store. */
  current(): { slot: string; workouts: readonly Workout[] } | null;
  onWorkoutChange?(fn: (change: WorkoutChange) => void): () => void;
  subscribe(fn: () => void): () => void;
  /** Resolves the signed-in user id, or null. */
  userId(): Promise<string | null>;
  onAuthChange(fn: () => void): () => void;
  enqueue(w: Workout, slot: string, uid: string): unknown;
  send: Parameters<Outbox['drain']>[0];
  online(): boolean;
  now(): number;
  intervalMs?: number;
}

/** Wires queueing and draining. Returns a stop function. */
export function startSyncLoop(d: SyncDeps): () => void {
  let uid: string | null = null;
  let stopped = false;
  const tick = async () => {
    if (stopped || !uid) return;
    const cur = d.current();
    if (cur) queueNewWorkouts({ storage: d.storage, uid, slot: cur.slot, workouts: cur.workouts, enqueue: d.enqueue });
    if (d.online() && d.outbox.size > 0) {
      const t = d.now();
      // Only this account's ops, and only while this device is linked to it: a second account signing in on the
      // same device never sends the first account's queued workouts.
      const me = uid;
      await d.outbox.drain(d.send, t, new Date(t).toISOString(), (op) => uid === me && opAccount(op) === me && isLinked(d.storage, me));
    }
  };
  let identityCheck = 0;
  const refreshUser = async () => {
    const generation = ++identityCheck;
    uid = null;
    const next = await d.userId();
    if (stopped || generation !== identityCheck) return;
    uid = next;
    await tick();
  };
  const offChange = d.onWorkoutChange?.(({ before, after }) => {
    if (!uid || !isLinked(d.storage, uid) || !isUploadableWorkout(before)
      || (after && !isUploadableWorkout(after)) || !readQueued(d.storage, uid).has(before.id)) return;
    const op = newId(after ? 'edit' : 'delete');
    // Only explicit Train actions queue mutations. Loading a backup, switching slots or importing a save cannot enqueue a deletion.
    d.outbox.enqueue(op, after ? 'edit-workout' : 'delete-workout', { uid, before, after }, new Date(d.now()).toISOString());
  });
  void refreshUser();
  const offAuth = d.onAuthChange(() => { void refreshUser(); });
  const offStore = d.subscribe(() => { void tick(); });
  const onOnline = () => { void tick(); };
  if (typeof window !== 'undefined') window.addEventListener('online', onOnline);
  const timer = setInterval(() => { void tick(); }, d.intervalMs ?? 60_000);
  return () => {
    stopped = true;
    offChange?.(); offAuth(); offStore(); clearInterval(timer);
    if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
  };
}
