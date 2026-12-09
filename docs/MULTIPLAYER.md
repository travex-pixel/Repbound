# REPBOUND multiplayer: friends, rivals and the private alpha

Written for a private group of 5-10 friends. Status labels: TESTED (a test ran), NOT VERIFIED (written, not run).

## What exists

| Part | Status | Evidence |
|---|---|---|
| Six simulated rivals (`src/core/social/rivals.ts`), real engine end to end, always `simulated: true` | TESTED | `tests/unit/social.test.ts` |
| `buildChallengeSetup` (friendly keeps real stats, balanced normalises both sides), `rivalryRecord`, `compareCards` | TESTED | same |
| `SocialBackend` interface and `LocalSocialBackend` (add by code, challenge, read battle) | TESTED | same |
| `resolveChallenge`, `cardFromLedger` (the pure server logic, run locally) | TESTED | same |
| SQL schema and RLS (`supabase/migrations/0001_init.sql`) | static check only: every table has RLS and a policy, no client write policy on server tables, idempotency key present. NOT VERIFIED against Postgres | `tests/unit/social-sql.test.ts` |
| Edge functions `submit-workouts`, `resolve-challenge` | NOT VERIFIED. Never deployed or run. The esbuild bundle of the core builds and loads in Node; loading it in Deno is untested | `supabase/functions/` |
| Any live multiplayer, auth, sync, realtime | NOT VERIFIED, not run. No credentials or network in the authoring environment | n/a |

Local Demo Mode (no Supabase variables) uses `LocalSocialBackend`. Its results are labelled simulated; they are never
presented as live players. The default rivals:

| Rival | Archetype | Level | Age of history |
|---|---|---|---|
| Mara Quill | gale (marathon runner) | 43 | 10 months |
| Tobias Hale | iron (powerlifter) | 34 | 7 months |
| Linh Arrowood | flow (climber and yogi) | 25 | 5 months |
| Jory Vance | flow+gale (tennis) | 34 | 8 months |
| Rook Delacroix | gale+iron (CrossFit-style hybrid) | 35 | 6 months |
| Pip Ashdown | flow+iron (returning beginner) | 3 | 2 weeks |

Levels are for `nowIso = 2026-12-09T07:30:00+10:00` and move with the date.

## Trust model

- **Manual workouts are self-reported.** The app cannot know you lifted. A submitted workout is stored with
  `self_reported = true` and is never called verified; only a future service-side import (Health, Strava) may store false.
- **The server recomputes.** Clients submit workout inputs and gameplay choices (a requested loadout, a challenge
  target). Attributes, XP, level, items, rewards and battle outcomes are recomputed on the server from the stored
  ledger with the same pure rules (`computeProgress`), or validated against them. A claimed loadout is clamped to what
  the ledger has unlocked. Equipped items are not read from the client: the server derives the best earned items.
- **Battles are server-authoritative.** `resolve-challenge` loads both ledgers, picks the seed and time itself, builds
  the `BattleSetup`, runs `runBattle` and stores the record. The event log is not stored; it is reproduced by running
  the stored setup (replay). Clients cannot insert or update snapshots, challenges or battles (privileges revoked and
  no write policy).
- **Why balanced duels exist.** Self-reporting means anyone can log inflated volume. Balanced duels rescale both
  fighters to the same attribute total, level and standard kit, so only the shape of training matters, and faking
  volume buys nothing. Friendly duels use real stats and are for fun among people who trust each other.
- **Idempotency.** Workouts have a unique `(owner_id, id)` and `(owner_id, client_op_id)`; a retry from the offline
  outbox is a no-op, so replays never double-credit.

## Privacy

Friends see a `PublicHeroCard` (name, level, stage, archetype, attributes, look, combat stats, record) and shared
challenge results. There is no policy letting anyone but the owner read `workouts`, and cards and results contain no
workouts, notes, locations or health data (tested for rivals and for `resolveChallenge`). Friend codes only let
someone send a request; the accepted state gates everything else. Deleting an account cascades to all rows.

## Activation (NOT VERIFIED; full steps in `supabase/README.md`)

1. Create a Supabase project and link the CLI. 2. Enable email sign-in. 3. `supabase db push`.
4. Bundle the core with esbuild into `supabase/functions/_shared/core.js`. 5. Deploy both functions.
6. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the app environment (the service role key
   stays server-side). 7. Implement a `SupabaseSocialBackend` against the same `SocialBackend` interface (not written
   yet) and select it when those variables are present. 8. Run the two-account smoke test.

## Threats and mitigations

| Threat | Mitigation |
|---|---|
| Client sends inflated attributes or a fake result | Never read: server recomputes from ledgers; no write path to challenges or battles |
| Inflated or fake workouts | Self-reported flag, validation, future-date and window limits, balanced duels, daily and weekly caps in the rules |
| Reading a friend's workouts | No policy for non-owners on `workouts`; card has no workout data |
| Replay or double submission | Idempotency keys; challenges use a server UUID and seed |
| Forging a seed to pick a winner | Seed is `crypto.getRandomValues` on the server |
| Friend-code guessing | 31^6 codes, requests need acceptance, nothing is revealed about a code's owner; add a rate limit before wider use |
| Challenge spam | 20 per hour per challenger in the function; friends only |
| Service role key leak | Server-only secret, never in the app bundle; rotate if exposed |
| Rules drift between client and server | Single shared core, rules and sim versions stored on snapshots and challenges; redeploy the bundle with the app |
| Cheating by editing the local save | Only affects local play; the server ledger is the source for anything friends see |
| Large payloads | Size checks on JSON columns, batch limit of 50 workouts |
