// Edge function contract: submit-workouts (Deno). NOT VERIFIED: never deployed or run in the authoring environment.
//
// POST { workouts: Array<{ opId: string, workout: Workout }> }   Authorization: Bearer <user JWT>
// The client (its IndexedDB outbox) submits workout INPUTS only. XP, attributes, level, items and rewards are never
// accepted: they are recomputed here from the stored ledger and returned as a server-derived snapshot.
// Identical creates and versioned retries are acknowledged. Divergent writes return a conflict.
// @ts-ignore generated bundle (see resolve-challenge/index.ts and supabase/README.md)
import { cardFromLedger, validateWorkout, RULES_VERSION, SIM_VERSION } from '../_shared/core.js';
import { createClient } from 'jsr:@supabase/supabase-js@2';

import { writeWorkoutRequest } from './write.ts';
const MAX_LEDGER = 5000;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; // server only
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

  const authed = createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u, error: uErr } = await authed.auth.getUser();
  if (uErr || !u.user) return json({ error: 'unauthenticated' }, 401);
  const me: string = u.user.id;

  let body: unknown;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const nowMs = Date.now();
  let write;
  try { write = await writeWorkoutRequest(me, body, (fn, args) => db.rpc(fn, args), validateWorkout); }
  catch { return json({ error: 'workout write failed' }, 500); }
  if (write.status !== 200) return json(write.body, write.status);

  // Recompute from the whole stored ledger, never from the batch.
  const [{ data: p }, { data: w }] = await Promise.all([
    db.from('profiles').select('display_name, hero_config').eq('id', me).single(),
    db.from('workouts').select('data').eq('owner_id', me).order('performed_at', { ascending: true }).limit(MAX_LEDGER),
  ]);
  if (!p) return json({ error: 'profile missing' }, 404);
  const cfg = (p.hero_config ?? {}) as { appearance?: unknown; loadout?: unknown };
  const nowIso = new Date(nowMs).toISOString();
  const card = cardFromLedger({
    playerId: me,
    hero: { name: p.display_name, appearance: cfg.appearance ?? { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 }, createdAt: nowIso },
    workouts: (w ?? []).map((r: { data: unknown }) => r.data),
    loadout: cfg.loadout ?? { abilities: [], signature: 'forge-strike', tactic: 'measured' },
    simulated: false, nowIso,
  });
  // The public card is stored for friends; it contains no workouts.
  await db.from('hero_snapshots').upsert({ owner_id: me, card, rules_version: RULES_VERSION, sim_version: SIM_VERSION, snapshot_at: nowIso });

  return json({ ...write.body, snapshot: card, rulesVersion: RULES_VERSION, simVersion: SIM_VERSION });
});
