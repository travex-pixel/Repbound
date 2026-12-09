# REPBOUND backend (Supabase): setup

STATUS: contract only. Nothing here has been run against a Supabase project; the authoring environment had no
credentials and no network. Treat every step as NOT VERIFIED until you have done it. See `docs/MULTIPLAYER.md`.

Without these variables the app runs in Local Demo Mode (simulated rivals, clearly labelled). With them it uses
Supabase for accounts, friends, snapshots and challenges. Never commit values.

## Environment variable names (names only)

| Name | Where | Public? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app build / hosting | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | app build / hosting | yes (safe only because RLS is on) |
| `SUPABASE_SERVICE_ROLE_KEY` | edge function secret (Supabase injects it) | NO, server only, never in the app bundle |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | edge functions (injected by Supabase) | n/a |

Note: the app is a Next.js app, which inlines `NEXT_PUBLIC_*` variables at build time. `src/net/config.ts` reads exactly those two names.

## Steps

1. Create a project at supabase.com (free tier is enough for 5-10 friends). Note the project ref.
2. Install the CLI and link: `supabase login`, then `supabase link --project-ref <ref>`.
3. Auth: in the dashboard enable Email (magic link) sign-in. Turn off open sign-ups if the alpha is invite-only.
4. Run the migration: `supabase db push` (applies `supabase/migrations/0001_init.sql`).
5. Check RLS: in the SQL editor, `select tablename, rowsecurity from pg_tables where schemaname = 'public';` must show
   `true` for profiles, friendships, workouts, hero_snapshots, challenges, battles.
6. Bundle the shared game core for the edge functions (the rules are extensionless TypeScript that Deno cannot import
   directly). From the repository root:
   `npx esbuild src/core/social/server.ts --bundle --format=esm --platform=neutral --outfile=supabase/functions/_shared/core.js`
   Re-run it whenever `src/core/` changes, then redeploy: the server must run the same rules version as the client.
7. Deploy: `supabase functions deploy resolve-challenge` and `supabase functions deploy submit-workouts`.
   (JWT verification stays on, the default.)
8. Secrets: the service role key and URL are injected into functions by Supabase. Nothing to set for the two
   functions as written. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the app's hosting
   environment from Project Settings, API.
9. Smoke test with two accounts: sign both in, `select public.add_friend_by_code('<code>')` as one, accept as the other
   (`update friendships set status = 'accepted'`), submit a workout through `submit-workouts`, then call
   `resolve-challenge`. Confirm from the first account that selecting the other's `workouts` returns zero rows.

## Layout

- `migrations/0001_init.sql`: tables, constraints, indexes, privileges, RLS policies, `add_friend_by_code`.
- `functions/submit-workouts/`: validate and store workout inputs idempotently, recompute, return the snapshot.
- `functions/resolve-challenge/`: recompute both sides from ledgers, run the sim with a server seed, store the battle.
- Realtime is optional and for notifications only (e.g. "a challenge finished"); game state never depends on it.

## Hardening migration (0002, T36 partial)

`migrations/0002_hardening.sql` adds the atomic rate limiter, the quota/cap/backdating/versioned workout write
functions, friend-request hardening and the `hero_config` shape check. NOT VERIFIED on Supabase (PGlite only:
`tests/unit/hardening-sql.test.ts`). The submit endpoint uses the write RPCs. The configured per-account limits are 50 new rows per 24-hour window, 5,000 workouts total, up to five years of backdating (1,825 days), and one day of future clock skew. Replaying a stored row uses no quota. The date window applies to edits only when the performed date changes. Self-reported workouts cannot be verified, so a determined user can still bank training within the limits.

A create request accepts the existing `workouts: [{opId, workout}]` batch (maximum 50). A versioned request accepts `mutation: {kind, opId, id, baseVersion, before?, workout?}`. Supply a workout only for an edit. Optional `account` binds a request to the expected signed-in user. Responses identify each accepted, rejected, retriable or conflicted operation and include stored versions for successful creates and edits. A single conflict returns HTTP 409. Daily quota exhaustion returns 429 for a fully deferred batch.

Migration 0004 stores a service-only receipt for each successful edit or deletion. A replay cannot change a replacement workout with the same id. The optional original workout is compared inside the same transaction as the version check. Receipts disappear if their owning account is deleted.
