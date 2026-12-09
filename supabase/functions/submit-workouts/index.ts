// Edge function contract: submit-workouts (Deno). NOT VERIFIED: never deployed or run in the authoring environment.
//
// POST { workouts: Array<{ opId: string, workout: Workout }> }   Authorization: Bearer <user JWT>
// The client (its IndexedDB outbox) submits workout INPUTS only. XP, attributes, level, items and rewards are never
// accepted: they are recomputed here from the stored ledger and returned as a server-derived snapshot.
// Idempotent: a retried op (same opId, or same workout id) is a no-op and returns the same snapshot.
// @ts-ignore generated bundle (see resolve-challenge/index.ts and supabase/README.md)
import { cardFromLedger, validateWorkout, RULES_VERSION, SIM_VERSION } from '../_shared/core.js';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const MAX_BATCH = 50;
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

  let body: { workouts?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  if (!Array.isArray(body.workouts) || body.workouts.length > MAX_BATCH) return json({ error: 'bad batch' }, 400);

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const nowMs = Date.now();
  const accepted: string[] = [];
  const rejected: { opId: string; errors: string[] }[] = [];

  const rows: Record<string, unknown>[] = [];
  for (const item of body.workouts as { opId?: unknown; workout?: unknown }[]) {
    const opId = typeof item?.opId === 'string' && item.opId.length >= 1 && item.opId.length <= 64 ? item.opId : null;
    if (!opId) { rejected.push({ opId: String(item?.opId ?? ''), errors: ['bad opId'] }); continue; }
    // Same validator the client uses (src/core/workouts/validate.ts): ranges, categories, exercise ids.
    const v = validateWorkout(item.workout);
    if (!v.ok) { rejected.push({ opId, errors: v.errors }); continue; }
    const w = v.workout;
    // Only self-logged workouts enter the ledger. Demo (and, until verified import exists, external) sources are
    // refused rather than relabelled, so demonstration data can never become authoritative progression.
    if (w.source.kind !== 'manual') { rejected.push({ opId, errors: ['source not accepted'] }); continue; }
    const at = Date.parse(w.performedAt);
    // Not in the future (1 day of clock skew), not older than the ledger window.
    if (!Number.isFinite(at) || at > nowMs + 86_400_000 || at < nowMs - 5 * 365 * 86_400_000) { rejected.push({ opId, errors: ['performedAt out of range'] }); continue; }
    // A submitted workout is self-reported and never "verified".
    rows.push({
      owner_id: me, id: w.id, client_op_id: opId, performed_at: new Date(at).toISOString(),
      data: w, self_reported: true, updated_at: new Date(nowMs).toISOString(),
    });
    accepted.push(opId);
  }

  if (rows.length) {
    // Idempotency: conflicts on (owner_id, id) are ignored, so replays and double-taps change nothing.
    // (Edits are a separate, explicit operation in a later version; v1 treats a known id as already stored.)
    const { error } = await db.from('workouts').upsert(rows, { onConflict: 'owner_id,id', ignoreDuplicates: true });
    if (error) return json({ error: 'store failed' }, 500);
  }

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
  const { error: snapshotError } = await db.from('hero_snapshots').upsert({ owner_id: me, card, rules_version: RULES_VERSION, sim_version: SIM_VERSION, snapshot_at: nowIso });
  if (snapshotError) return json({ error: 'snapshot unavailable' }, 503);

  return json({ accepted, rejected, snapshot: card, rulesVersion: RULES_VERSION, simVersion: SIM_VERSION });
});
