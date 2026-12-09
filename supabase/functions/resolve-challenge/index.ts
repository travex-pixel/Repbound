// Edge function contract: resolve-challenge (Deno). NOT VERIFIED: never deployed or run in the authoring environment.
//
// POST { opponentId: string, mode: 'friendly' | 'balanced' }   Authorization: Bearer <user JWT>
// The client sends ONLY who it wants to fight and in which mode. Attributes, levels, items, seeds and results are
// never read from the request: both sides are recomputed from their stored workout ledgers with the shared core.
//
// Shared core import: `../_shared/core.js` is a generated bundle of src/core/social/server.ts (the game rules are
// TypeScript without file extensions, which Deno cannot import directly). Build it with the command in
// supabase/README.md before `supabase functions deploy`. It is git-ignored.
// @ts-ignore generated bundle, no type declarations
import { resolveChallenge } from '../_shared/core.js';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { withGameCors } from '../_shared/cors.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(withGameCors(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; // server only; never sent to a client
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

  // 1. Who is asking: verify the caller's JWT with the anon client. Never trust a user id from the body.
  const authed = createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u, error: uErr } = await authed.auth.getUser();
  if (uErr || !u.user) return json({ error: 'unauthenticated' }, 401);
  const me: string = u.user.id;

  // 2. Validate the request shape: two fields, nothing else is used.
  let body: { opponentId?: unknown; mode?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const opponentId = body.opponentId;
  const mode = body.mode;
  if (typeof opponentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(opponentId) || opponentId === me) return json({ error: 'bad opponent' }, 400);
  if (mode !== 'friendly' && mode !== 'balanced') return json({ error: 'bad mode' }, 400);

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  // 3. Friendship must be accepted (the same rule the RLS helper public.are_friends encodes).
  const { data: friends, error: fErr } = await db.rpc('are_friends', { a: me, b: opponentId });
  if (fErr) return json({ error: 'lookup failed' }, 500);
  if (!friends) return json({ error: 'not friends' }, 403);

  // 4. Light rate limit: at most 20 challenges per hour per challenger.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from('challenges').select('id', { count: 'exact', head: true }).eq('challenger_id', me).gte('created_at', since);
  if ((count ?? 0) >= 20) return json({ error: 'slow down' }, 429);

  // 5. Load both ledgers and profiles with the service role (RLS bypassed on purpose, server side only).
  const load = async (id: string) => {
    const [{ data: p }, { data: w }] = await Promise.all([
      db.from('profiles').select('display_name, hero_config').eq('id', id).single(),
      db.from('workouts').select('data').eq('owner_id', id).order('performed_at', { ascending: true }).limit(5000),
    ]);
    if (!p) throw new Error('profile missing');
    const cfg = (p.hero_config ?? {}) as { appearance?: unknown; loadout?: unknown };
    return {
      playerId: id,
      hero: { name: p.display_name, appearance: cfg.appearance ?? { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 }, createdAt: new Date().toISOString() },
      loadout: cfg.loadout ?? { abilities: [], signature: 'forge-strike', tactic: 'measured' },
      workouts: (w ?? []).map((r: { data: unknown }) => r.data),
    };
  };
  let challenger, opponent;
  try { [challenger, opponent] = await Promise.all([load(me), load(opponentId)]); } catch { return json({ error: 'profile missing' }, 404); }

  // 6. Server seed and time. The client has no say in either.
  const seedBytes = crypto.getRandomValues(new Uint32Array(1));
  const seed = seedBytes[0];
  const nowIso = new Date().toISOString();
  const challengeId = crypto.randomUUID();
  const battleId = crypto.randomUUID();

  // 7. Recompute both cards from the ledgers, build the BattleSetup (balanced normalises both sides), run the sim.
  const r = resolveChallenge({ mode, challenger, opponent, seed, nowIso, battleId });

  // 8. Persist atomically-enough for an alpha: challenge, then battle, then both snapshots.
  const { error: cErr } = await db.from('challenges').insert({
    id: challengeId, challenger_id: me, opponent_id: opponentId, mode, status: 'resolved', seed,
    setup: r.record.setup, result: r.summary, rules_version: r.rulesVersion, sim_version: r.simVersion, resolved_at: nowIso,
  });
  if (cErr) return json({ error: 'store failed' }, 500);
  const { error: bErr } = await db.from('battles').insert({
    id: battleId, challenge_id: challengeId, challenger_id: me, opponent_id: opponentId, winner: r.summary.winner, record: r.record,
  });
  if (bErr) return json({ error: 'store failed' }, 500);
  await db.from('hero_snapshots').upsert([
    { owner_id: me, card: r.challengerCard, rules_version: r.rulesVersion, sim_version: r.simVersion, snapshot_at: nowIso },
    { owner_id: opponentId, card: r.opponentCard, rules_version: r.rulesVersion, sim_version: r.simVersion, snapshot_at: nowIso },
  ]);

  // 9. Return the summary only. The event log is reproduced on the client by running the stored setup (replay).
  return json({ challengeId, battleId, mode, summary: r.summary, setup: r.record.setup, simulated: false });
}, Deno.env.get('REPBOUND_ALLOWED_ORIGINS')));
