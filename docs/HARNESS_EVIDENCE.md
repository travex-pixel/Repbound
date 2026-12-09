# Harness evidence log

What the harness and its agents actually did on REPBOUND. Facts only; each line names its evidence.

## Delegated work packets

| # | Packet | Agent (model) | Isolation | Outcome | Evidence |
|---|---|---|---|---|---|
| 1 | ASCEND audit: render/anim/VFX/audio | hx-researcher (Sonnet) | read-only | Done: Canvas2D recommended; 11 feel behaviours portable as maths; synth is offline PCM (corrected the brief) | report → docs/ASCEND_REUSE_AUDIT.md |
| 2 | ASCEND audit: sim/combat/save/tests | hx-researcher (Sonnet) | read-only | Done: port RNG/damage, adapt events/telegraphs/boss/forecast/saves, rebuild World.ts | report → docs/ASCEND_REUSE_AUDIT.md |
| 3 | Art prototype A (miniature hero) | hx-engineer (Sonnet) | prototypes/a only | Done: best environment; weakest hero rig (self-scored 5–6) | prototypes/a/shot-390.png |
| 4 | Art prototype B (dark pixel fantasy) | hx-engineer (Sonnet) | prototypes/b only | Done: best combat feel and boss silhouette (self-scored 6–7) | prototypes/b/shot-390.png |
| 5 | Art prototype C (anime adventure) | hx-engineer (Sonnet) | prototypes/c only | Done: most readable hero (self-scored 5–6.5) | prototypes/c/shot-390.png |
| 6 | T5 save store, item/ability catalogue, demo histories | hx-engineer (Sonnet) | worktree wt/savecat | Done: 24 items, 10 abilities, 5 demo profiles, migrations 0→1; 32 tests; merged 1815e67 | orchestrator re-ran vitest (32/32) and tsc (exit 0) after merge |
| 7 | T3 workouts catalogue, progression engine, vitality, archetypes | hx-engineer (Sonnet) | worktree wt/progression | Done: 60 tests; pacing found faster than design (→ D-004, T12) | merged 2158ed2 |
| 8 | T4 deterministic combat sim, abilities, Anvilheart | hx-engineer (Sonnet) | worktree wt/combat | Done: 22 tests; 0.3 ms per battle | merged 2f960f1 |
| 9 | T6 stage, loop, feel layer, hero rig and clips | hx-engineer (Sonnet) | worktree wt/render-rig | Done: 42 rig/engine tests; riglab renders under Next | merged 512980f; `docs/qa/riglab-next-390.png` |
| 10 | T7 sanctuary tiers, arenas, Anvilheart rig | hx-engineer (Sonnet) | worktree wt/render-env | Done: 4 tiers, ring/wilds, 17 boss clips | merged 262c740; `docs/qa/env-*.png` |
| 11 | T8 audio: synth to Web Audio buffers, mixer | hx-engineer (Haiku) | worktree wt/audio | Done: 37 tests; 28 sounds render in ~424 ms | merged 7de3971 |
| 12 | T9 asset schema, registry, validate:assets | hx-engineer (Sonnet) | worktree wt/assets | Done: 16 tests; validator PASS | merged 3f29c6c |
| 13 | T17 mobile UI shell, onboarding, tabs, logger | hx-engineer (Sonnet) | worktree wt/ui | Done: 7 screens, 32 QA shots | merged c6f9ef5; `docs/qa/ui-*.png` |
| 14 | T18 social core: rivals, challenges, Supabase contracts | hx-engineer (Sonnet) | worktree wt/social | Done: rivals always labelled simulated | merged 00e4912 |
| 15 | T11 Artist Studio and zero-code item | hx-engineer (Sonnet) | worktree wt/studio | Done: zero-code item commit touches only `public/assets` (A5) | merged 0dd77b1; 0c7357f |
| 16 | T24 character art wave 2 | hx-engineer (Sonnet) | worktree wt/charart | Done: family silhouette tests in Chromium | merged 40995fa; `docs/qa/rig-*-after.png` |
| 17 | T21+T22 PWA (Serwist), CI workflows, deployment notes | hx-engineer (Sonnet) | worktree wt/platform | Done: pwa.spec passed on webpack and Turbopack builds; workflows NOT run on GitHub | merged 9e72eb1 |
| 18 | T23 Supabase backend, RLS in PGlite, account linking | hx-engineer (Sonnet) | worktree wt/supa | Done: 22 RLS tests against the unchanged migration; live Supabase NOT VERIFIED | merged 158e63b |
| 19 | T14 e2e journey, viewports, stress, visual, reduced motion | hx-qa (Sonnet) | worktree wt/e2e | Done: 19 passed, WebKit skipped (not installed); found D-009 | merged ed99cc3; `docs/QA_E2E.md`, `docs/qa/e2e-*.png` |
| 20 | T12 balance lab | hx-engineer (Sonnet) | worktree wt/balance | Done: 76/76 tolerances; stats ×4 so gear no longer dominates; `docs/BALANCE_REPORT.md` | merged 20a5f06; fix 1bd9a66 |
| 21 | T25 creative review cycle 1 (plays the build) | hx-design-reviewer (Opus) | read-only worktree wt/review1 | Done: findings became fix packets T26–T28 | 6584b8a |
| 22 | T28 evolution in body and gait | hx-engineer | worktree wt/evo | Done | merged c5c8b50 |
| 23 | T26/T27 review fixes: render (R1) and UI (R2) | hx-engineer ×2 | worktrees wt/rfx, wt/uifx | Done | merged 55ec341, 79dd82e; 9194093, 46e7330 |
| 24 | T30 physique core: per-muscle-group size and definition | hx-engineer | worktree wt/physique | Done; late-week fix by the orchestrator | merged 63130b1; c94bc14 |
| 25 | T31/T32 rig: male and female heads and bodies, per-group physique, dress modes | hx-engineer ×2 | worktrees wt/head, wt/body | Done (readability still weak: T37) | merged ff1a64b, e53b098, 5e5475c |
| 26 | T36 server hardening (SQL side) | hx-engineer | worktree wt/harden | Partial: migration 0002 tested in PGlite; edge functions not wired | merged 7597240 |

Rows 22–26: the model per agent is not recorded in this table.

Model per agent is the `requestedModel` recorded in each agent's transcript. The orchestrator re-ran
typecheck, lint and the unit suite after every merge before pushing.

## Independent findings that changed the plan

- The render audit corrected the orchestrator's assumption that ASCEND's synth was live Web Audio: it renders
  PCM offline and plays through Howler. D6 (play via AudioBuffer, drop Howler) follows from that.
- The sim audit established ASCEND has no replay log or sim version, so replay had to be designed in (D4).
- ASCEND has no LICENSE file: reuse is recorded as owner-directed (D7) with source headers.
- The T3 engineer's pacing measurement showed heroes ascending much faster than designed (D-004), which
  made the balance lab (T12) a tuning task, not only a report.
- T14 QA found visual baselines unstable between runs (700–2400 px) until scenes were seeded and frozen,
  and two controls under 44 px (D-009).
- T23 found that the migration runs unchanged in PGlite (Postgres in WASM) once pgcrypto is loaded, so RLS
  is tested against the real SQL rather than a mock.

## Handoff verification (2026-12-09, final code of the authoring session)

- `npm run typecheck`, `npm run lint`: clean. `npm test`: 592 passed, 43 files.
- Visual baselines: the 4 failures after the rig, R1, R2 and balance merges were inspected image by image
  (new hero rig and dress, pair framing, HP ×4 retune), then regenerated with `--update-snapshots`.
- The inspection found D-021 (fighters hidden behind the results card) and D-022 (truncated boss name in
  the battle HUD); both fixed. The journey spec's new hero-below-card check failed with the old framing
  and passes with the fix.
- Full Chromium e2e on the final code: 22 passed in 3.4 min (`E2E_PORT=3311 npx playwright test --project=chromium --trace off`); WebKit not installed, so not run.
- `scripts/check-refs.sh`: Harness eb62addd… and Stickman 761ee672… unchanged and clean.

## Deploy readiness (2026-12-09)

- `vercel build --prod` on a fresh clone (Vercel CLI, Next.js defaults, no environment variables): passed. It
  warned that the open `engines` range would put the site on Node 26.x; the range is now `>=20.9.0 <25`, and the
  CLI then selects 24.x.
- Node 24, Turbopack production build: `scripts/smoke-prod.mjs` passed (no page, console or HTTP errors); the full
  Chromium e2e suite passed against a Turbopack build with test hooks (22 specs).
- Found D-023 (a save can miss IndexedDB on an immediate reload). Not verified: Vercel's own build machines and
  the live URL.

## Live site (2026-12-09)

- The owner deployed https://repbound.vercel.app through Vercel's GitHub integration (commit status "Vercel:
  success" on 44174b6).
- `npm run smoke:prod -- https://repbound.vercel.app`: PASS. All steps passed: new player through the first
  fight, reload, tabs, service worker and offline reload, static files, demo hero and Studio, with no page,
  console or HTTP errors.
- That run's first fight was a defeat, which the seeded 70–85% design allows (`docs/qa/live-defeat-390.png`).
  It also surfaced D-024. `curl` of the live page found no `og:image` or apple-touch-icon; that work is T38.

## Checkpoints

See `.harness/journal.md` and `git log`.
