// Starts background sync in a configured build. Imported dynamically by GameRoot so Local Demo Mode never loads supabase-js.
import type { GameRuntime } from '../state/boot';
import { asSbClient, getSupabaseClient } from './client';
import { SupabaseSocialBackend } from './supabaseBackend';
import { startSyncLoop } from './sync';

export function startNetSync(rt: GameRuntime): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const backend = new SupabaseSocialBackend({ client: asSbClient(client), storage: rt.storage, outbox: rt.outbox, now: () => new Date().toISOString() });
  return startSyncLoop({
    outbox: rt.outbox,
    storage: rt.storage,
    current: () => { const s = rt.store.getState(); return s.save && !s.isDemo ? { slot: s.slot, workouts: s.save.workouts } : null; },
    onWorkoutChange: fn => rt.store.onWorkoutChange(fn),
    subscribe: (fn) => rt.store.subscribe(fn),
    userId: async () => (await client.auth.getSession()).data.session?.user.id ?? null,
    onAuthChange: (fn) => { const { data } = client.auth.onAuthStateChange(() => fn()); return () => data.subscription.unsubscribe(); },
    enqueue: (w, slot, uid) => backend.enqueueWorkout(w, slot, uid),
    send: backend.send,
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    now: () => Date.now(),
  });
}
