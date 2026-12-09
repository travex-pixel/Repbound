'use client';
// Account state for Settings and Friends. Local Demo Mode (no config) returns { mode: 'local' } and never touches the network.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useGame } from '../../state/react';
import { getSupabaseConfig } from '../../net/config';
import { asSbClient, getSupabaseClient, signInWithEmail } from '../../net/client';
import { planLink, canUploadSlot, type LinkPlan, type ProgressSummary } from '../../net/link';
import { getNetRuntime } from '../../net/runtime';
import { SupabaseSocialBackend } from '../../net/supabaseBackend';
import { markLinked, queueNewWorkouts } from '../../net/sync';

export type AccountMode = 'local' | 'signed-out' | 'signed-in';
export interface AccountState {
  mode: AccountMode;
  email?: string;
  local: ProgressSummary | null;
  remote: ProgressSummary | null;
  plan: LinkPlan | null;
  message: string;
  busy: boolean;
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;
  /** Queue the player's own workouts for the server. Only the real 'player' slot; never demo. Never merges. */
  uploadLocal(): Promise<void>;
  /** The player's pick when both sides have progress. Nothing is merged or overwritten: replacing either side needs a server-side reset that is not built. */
  choose(side: 'local' | 'remote'): void;
  backend(): SupabaseSocialBackend | null;
}

export function useAccount(): AccountState {
  const g = useGame();
  const cfg = useMemo(() => getSupabaseConfig(), []);
  const client: SupabaseClient | null = useMemo(() => getSupabaseClient(cfg), [cfg]);
  const [email, setEmail] = useState<string | undefined>();
  const [userId, setUserId] = useState<string | undefined>();
  const [lookup, setLookup] = useState<{ owner: string; summary: ProgressSummary } | null>(null);
  const remote = lookup && lookup.owner === userId ? lookup.summary : null;
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!client) return;
    let previousId: string | undefined;
    // Supabase delivers INITIAL_SESSION through this same subscription.
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user?.id !== previousId) {
        previousId = user?.id;
        setLookup(null);
        setMessage('');
      }
      setUserId(user?.id);
      setEmail(user?.email);
    });
    return () => sub.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !userId) return;
    let live = true;
    void (async () => {
      const [w, s] = await Promise.all([
        client.from('workouts').select('id', { count: 'exact', head: true }).eq('owner_id', userId),
        client.from('hero_snapshots').select('card').eq('owner_id', userId).maybeSingle(),
      ]);
      if (!live) return;
      // A failed lookup must never read as an empty account (that would offer to upload into one with progress).
      if (w.error || s.error || typeof w.count !== 'number') { setLookup(null); setMessage('Could not read the account right now. Try again when online.'); return; }
      const level = (s.data as { card?: { level?: number } } | null)?.card?.level ?? 1;
      setLookup({ owner: userId, summary: { slot: null, workouts: w.count, level } });
    })();
    return () => { live = false; };
  }, [client, userId]);

  const local = useMemo<ProgressSummary | null>(() => g.save ? { slot: g.slot, workouts: g.save.workouts.length, level: g.derived?.progress.level ?? 1 } : null, [g.save, g.slot, g.derived]);
  const plan = useMemo(() => (local && remote ? planLink(local, remote) : null), [local, remote]);

  const backend = useCallback(() => {
    const rt = getNetRuntime();
    return client && rt ? new SupabaseSocialBackend({ client: asSbClient(client), storage: rt.storage, outbox: rt.outbox, now: () => new Date().toISOString() }) : null;
  }, [client]);

  return {
    mode: !cfg ? 'local' : userId ? 'signed-in' : 'signed-out',
    email, local, remote, plan, message, busy, backend,
    async signIn(addr) {
      if (!client) return;
      setBusy(true);
      const err = await signInWithEmail(client, addr, typeof location !== 'undefined' ? location.origin : undefined);
      setMessage(err ? `Could not send the link: ${err}` : 'Check your email for the sign-in link.');
      setBusy(false);
    },
    choose(side) {
      setMessage(side === 'remote'
        ? 'Keeping the account. Nothing was uploaded and this device was not changed. Downloading the account to this device is not built yet.'
        : 'Keeping this device. Nothing was uploaded. Replacing the account needs a server reset that is not built yet, so the account is unchanged.');
    },
    async signOut() { await client?.auth.signOut(); setMessage('Signed out. Your local progress is untouched.'); },
    async uploadLocal() {
      const b = backend();
      if (!b || !g.save) { setMessage('Upload is not available yet in this build.'); return; }
      if (!canUploadSlot(g.slot)) { setMessage('Demo heroes are never uploaded.'); return; }
      const rt = getNetRuntime();
      if (plan?.action !== 'upload-local' || !rt || !userId) { setMessage('Upload is not available yet in this build.'); return; }
      // Linking this device: from now on new workouts on the player's own save queue automatically (src/net/sync.ts).
      markLinked(rt.storage, userId);
      const n = queueNewWorkouts({ storage: rt.storage, uid: userId, slot: g.slot, workouts: g.save.workouts, enqueue: (w, slot, uid) => b.enqueueWorkout(w, slot, uid) });
      setMessage(`${n} workouts queued. They send when you are online, and new workouts will follow.`);
    },
  };
}
