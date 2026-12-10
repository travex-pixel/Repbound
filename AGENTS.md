# AGENTS.md — REPBOUND

Read this file first if you are a coding agent (Codex, Claude Code or similar) continuing this project. It is
self-contained: you do not need any earlier conversation. Detailed references are linked; where this file
and a linked document disagree, the code and its tests win, then this file.

*Every rep shapes your legend.*

---

## 0. Start here (5 minutes)

```bash
node -v                      # Node 20.9 to 24 (package.json engines; developed on 22, Vercel runs 24)
npm ci                       # exact versions; every dependency is pinned
npm run dev                  # http://localhost:3000, development build with test hooks
npm test                     # Vitest unit suites (about 590 tests)
npm run verify               # the release gate: typecheck, lint, unit tests, asset validation, production build
```

- **Live site: https://repbound.vercel.app** (Vercel, Local Demo Mode, no environment variables). Vercel is
  connected to this GitHub repository: **every push to `ccr-0cb96369-b0s4g2` goes live in production**, and
  every pull request gets its own preview URL (Vercel posts it on the PR).
- **Branches:** `ccr-0cb96369-b0s4g2` is the repository's default branch, its production branch and, so far,
  its only branch. Do your work on your own branch cut from it, and open a pull request back into it.
  Merging, pushing straight to the default branch (that is a production deploy), deploying and publishing
  are decisions for the repository owner. Do not do them unprompted.
- **The repository is public.** Everything you commit is world-readable, including history. Never commit
  keys, tokens, personal data or private notes.
- **Status ledger:** `.harness/state.json` holds the objective, tasks (T1–T39) and acceptance criteria
  (A1–A8). Read it with `node .claude/skills/go/hx.mjs status`. It is a zero-dependency Node script, so it
  works outside Claude Code. Section 10 of this file summarises it.
- **Defects:** `docs/DEFECTS.md`. **Decisions:** `docs/DECISIONS.md`. Add to both when you change behaviour.
- The unit tests that render the hero in headless Chromium **skip** when Playwright's Chromium is missing.
  Install it with `npx playwright install chromium` (no root needed). `--with-deps` also installs Linux
  system libraries and needs root or sudo; use it only where you have that. If the browser cannot be
  installed, still run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and report
  the browser checks (rig tests, e2e, `smoke:prod`) as NOT VERIFIED rather than stopping.

---

## 1. Product vision

REPBOUND is a mobile-first fantasy RPG in which real-world workouts forge a living, evolving hero. It is a
game, not a fitness dashboard with points attached:

- The player logs a real session (lifting, running, cycling, swimming, bodyweight, racket, sport, walking,
  mobility) in under 20 seconds.
- The **Forge** turns it into experience, attributes, gear, abilities and a **physique that changes with how
  they actually train**. Arm work builds arms, leg work builds legs, cardio leans and defines the body.
- The hero lives in a **sanctuary** that grows from a campfire Camp to a Hut, a Training Hall and a
  Champion's Keep.
- The hero fights the boss **Anvilheart** and clearly labelled **simulated rivals** in seeded, replayable
  auto-battles. Friends can challenge each other once the optional Supabase backend is configured.

Pillars, in priority order when they conflict:

1. The core loop: Train → Log → Forge → Evolve → Battle → Return.
2. Personality and visible evolution of the hero.
3. Readable, satisfying combat.
4. Visual quality.
5. Performance.
6. Artist pipeline.
7. Multiplayer.
8. Deployment.

Sustainable training is a design value: rest is rewarded, overtraining earns nothing extra, being away is
never punished, and no body type is presented as better than another.

Longer statements of intent: `docs/MISSION.md` (product brief) and `docs/DIRECTIVE_2.md` (technical and
creative directive). `docs/GAME_DESIGN.md` has every rule and number.

---

## 2. Hard constraints (do not break these)

- **Original work only.** All art, code, names and music are original. Do not recreate an existing game's
  characters, art, levels or look. Concept boards in `docs/concept/` are references only; flattened concept
  art must never stand in for functional game assets.
- **No secrets in the repository.** `.env*` files are git-ignored and `.env.example` lists names only.
  - `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never import it into client code or give it a `NEXT_PUBLIC_`
    prefix; a unit test guards this.
  - Never commit real keys, tokens or personal data.
- **No spending or publishing without the owner.** No paid APIs or services, no public deployment, no
  domain, no store listing, unless the repository owner authorises it.
- **Game rules are pure and deterministic.** `src/core/` has no DOM, no `Date.now()` and no `Math.random()`.
  - Time comes from ISO strings; randomness comes from the seeded `mulberry32` in `src/core/rng.ts`.
  - The same inputs must give deep-equal outputs, and re-adding a workout id is a no-op.
  - Rule changes that alter outputs must bump `RULES_VERSION` (`src/core/progression/rules.ts`) or
    `SIM_VERSION` (`src/core/types.ts`).
- **Demonstration data is never authoritative.**
  - Demo heroes (`demo:*` slots, `source.kind: 'demo'` workouts) are never uploaded.
  - Importing a demo save into a real slot drops its demo workouts.
  - The server refuses any non-manual workout source.
  - Simulated rivals are always labelled "Simulated".
- **Never silently overwrite player data.**
  - Saves are migrated and sanitised, and repairs are reported to the player.
  - A save from a newer build opens read-only.
  - Linking an account never merges automatically.
- **Test hooks** (`window.__REPBOUND_TEST__`) exist only in development builds or builds with
  `NEXT_PUBLIC_TEST_HOOKS=1`. They touch only the local store, clock and canvas, never server rules.
  Never enable them in production.
- **Accessibility.**
  - Every control is at least 44×44 CSS px.
  - Respect `prefers-reduced-motion` and the in-game setting.
  - No information is carried by colour alone.
  - Layouts must work at 360×800, 390×844 and 430×932, on tablet, and on desktop, where the app column is
    capped at 520 px.
- **Dependencies are pinned exactly** (no `^` or `~`). Zero runtime calls to AI or paid services.
- **Honesty in docs and reports.** Mark anything not run as NOT VERIFIED. Never present simulated output,
  estimates or headless-browser timings as device measurements.
- Docs use Australian English.
- Two sibling repositories, `travex-pixel/Harness` and `travex-pixel/Stickman`, were read-only references
  during development. Do not modify them, and do not depend on their local paths. Provenance of the ideas
  adapted from Stickman: `docs/ASCEND_REUSE_AUDIT.md`, `docs/REFERENCE_REPOS.md`.

---

## 3. Architecture

Stack:

| Area | Technology |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript strict |
| Rendering | PixiJS v8 (one WebGL canvas), with Canvas2D painters composited into it |
| Styling | Tailwind CSS v4 plus `src/styles/*.css` |
| Saves | IndexedDB via `idb` |
| PWA | Serwist |
| Multiplayer (optional) | Supabase: Postgres with row-level security, edge functions |
| Tests | Vitest, Playwright |

Full description: `docs/ARCHITECTURE.md`. Decisions: `docs/DECISIONS.md` (D1–D20).

```
app/            routes: / (game), /artist-preview (Artist Studio), /dev/[lab] (rig and environment labs),
                /api/dev/assets-index (dev only), manifest, service worker (sw.ts, serwist/), ~offline
src/core/       PURE rules: types.ts (shared contracts), workouts/, progression/, character/, items/,
                combat/, social/, demo/, save/, rng.ts, time.ts
src/state/      GameStore (actions and derived state), clock, IndexedDB mirror, outbox, boot
src/render/     pixi/ (GameCanvas, Director, scenes Hearth and Arena, framing, quality), rig/ (hero skeleton,
                clips, painters), env/ (sanctuary and arena painters), boss/ (Anvilheart), engine/ (camera,
                particles, post pass), scenes/sequence.ts (Forge and battle pacing)
src/ui/         DOM interface over the canvas: Hearth, Train, Arena, Friends tabs; Forge overlay; onboarding;
                settings
src/studio/     Artist Studio (preview items, presets, body sliders)
src/assets/     artist asset registry, schema, validator support
src/audio/      procedural synth and mixer
src/net/        optional Supabase client, backend, account linking, background sync
public/assets/  artist-owned files (equipment items, body-part PNGs); index.json is generated at build
supabase/       migrations 0001 (schema and RLS) and 0002 (hardening), edge functions
scripts/        asset index and validation, new item scaffold, balance lab
tests/unit/     Vitest; tests/e2e/ Playwright
```

Data flow:

1. `app/page.tsx` renders `GameClient`, which renders `GameRoot` client-side only (`ssr: false`).
2. `boot()` opens IndexedDB, loads, migrates and sanitises the save, and creates the store.
3. The store derives `ProgressState` with `computeProgress(workouts)`, a full replay of the ledger.
4. `HeroLook` comes from `buildHeroLook()` (`src/core/character/look.ts`).
5. The UI sends scene requests to the **Director**. The one persistent **GameCanvas** shows the Hearth or
   Arena scene.

Combat:

- `runBattle()` (`src/core/combat/sim.ts`) is a 20 Hz seeded simulation that emits an event log.
- The renderer plays the log back; it never decides outcomes.

Saves:

- Saves are versioned (`SAVE_SCHEMA`) with a migration chain and a field-by-field sanitiser
  (`src/core/save/`).
- Network writes go through an outbox, stored per account, with backoff.

---

## 4. Gameplay mechanics

All numbers live in `src/core/progression/rules.ts` and `src/core/combat/rules.ts`; `docs/GAME_DESIGN.md`
explains them. Summary:

### Effort and XP

- **Effort per workout:** minutes through a diminishing session curve (asymptote 85), × intensity from RPE
  (`0.5 + 0.1 × rpe`), × category scale (walk 0.6, mobility 0.5). Sessions under 8 minutes earn no XP.
- **Limits (anti-abuse, pro-recovery):**
  - daily: 100 effort full, up to 160 at half rate;
  - weekly (ISO week): 260 full, up to 420 at half rate;
  - the 4th session in one day earns half, the 6th and later earn nothing;
  - near-duplicate entries earn nothing.
- **Bonuses:**
  - rest days: +10% per day, up to +20%;
  - rekindle after 21 or more days away: +50% on the next 3 sessions;
  - a personal best: +15%;
  - training on 3 days in one week adds weekly Mastery (consistency).
- **XP** = effort × 10. Level L needs `480 × (L − 1)^1.6` cumulative XP.

### Stages and sanctuary

| Stage | Reached at | Sanctuary |
|---|---|---|
| Novice | level 1 | Camp |
| Trained | level 4 | Hut |
| Forged | level 12 | Training Hall |
| Ascendant | level 25 | Champion's Keep |

A 3×45-minute beginner reaches Trained around day 11, Forged around day 95 and Ascendant around day 338
(balance lab).

### Attributes, families and archetypes

- **Six attributes:** Power, Fortitude (family Iron); Agility, Endurance (Gale); Dexterity, Mastery (Flow).
- **Archetypes** come from recency-weighted family shares:
  - a share ≥ 0.55 gives a pure archetype;
  - all three shares ≥ 0.22 give Balanced;
  - otherwise a two-family hybrid.
- Each archetype has a class name and per-stage titles.
- Family tiers unlock abilities.

### Physique (per muscle group)

- Nine groups: arms, forearms, shoulders, chest, back, core, glutes, thighs, calves. Each has a size and a
  definition value, 0..1, stored in `morphology.muscles`.
- **Input:** every catalogue exercise has muscle weights that sum to 1 (`src/core/workouts/muscles.ts`).
  - Compound lifts spread across several groups; isolation lifts concentrate.
  - Workouts without exercises use category and region defaults.
- **Size:** `1 − exp(−stimulus / 1700)`, from effort after the daily cap (not the weekly XP cap), × the
  group's share.
  - **Recovery safeguard:** each group banks at most 140 stimulus per ISO week.
  - Training the same group again within 20 hours keeps half the overlapping credit.
- **Definition:** driven by aerobic work, consistency (active weeks) and the group's size.
- Both values only ever grow; rest never shrinks the hero.
- Code: `src/core/character/physique.ts`. Tests: `tests/unit/physique.test.ts`.
- Measured with 3 sessions a week: arm size 0.25 after 4 weeks, 0.63 after 12 and 0.99 after 52. A year
  of endurance training gives about 0.7–0.8 definition.

### Items and abilities

- Items are data (`src/core/items/`) plus artist-added items from `public/assets/equipment/`.
- Equip slots and rarity give flat stat bonuses.
- Each hero carries up to 2 abilities and 1 signature move, plus a tactic: aggressive, measured or
  defensive.

### Combat

- 1-D duel at 20 Hz: light and heavy attacks, abilities, signature, dodge, block, counter, crit,
  stamina/winded and stagger; 60-second timeout.
- Seeded: the same seed and inputs give the same battle.
- Replays are event logs.

### Boss: Anvilheart

- Three phases (cracked core, Forgequake, Molten Barrage).
- Three tiers, unlocking at levels 1, 6 and 15, with tuned win rates (tier I 70–85%, II 45–65%,
  III 40–60%).
- Losing costs nothing.

### Rivals and friends

- Six simulated rivals, generated by running real workout histories through the engine, and always
  labelled.
- Challenges come in two modes:
  - **friendly:** real stats;
  - **balanced:** both sides normalised to the same attribute budget, items and level ignored.

### Balance lab

`npm run simulate:balance` runs 17 training profiles × 7/30/90/365 days plus about 60k seeded battles
and checks 76 tolerances. It writes `docs/BALANCE_REPORT.md` and `docs/balance/*.json`. `--smoke` runs a
fast, write-nothing check of 12 invariants (used in CI).

---

## 5. Character: customisation, physique rendering, dress

Contract: `HeroAppearance`, `Physique`, `HeroLook.dress` and `Settings.sanctuaryOutfit` in
`src/core/types.ts`. Helpers: `src/core/character/appearance.ts` (`appearanceOf`, `sanitizeAppearance`,
`APPEARANCE_COUNTS`) and `physique.ts` (`muscleMorphOf`).

- **Frames:** `male` and `female`, each constructed and painted separately: torso, pelvis, limb tapers, head,
  jaw, brows and lashes. Saves made before frames existed read as `male`.
- **Appearance options:** these are indices, taken modulo the counts in `APPEARANCE_COUNTS`.
  - skin tone ×8; hair colour ×8; eye colour ×6;
  - hairstyle ×6 per frame;
  - face shape ×4; eye shape ×3; brow style ×3; nose ×3; mouth ×3;
  - facial hair ×4, male frame only;
  - mark ×5 (0 = cheek plaster, the default; none; freckles; scar; beauty mark);
  - build (cosmetic) and height (±3% stature);
  - training wear `{top, bottom, color}`.
- **House markers on every hero:** the off-white headband and the red scarf. Stage, family, equipment and
  physique never change the face.
- **Dress** (`HeroLook.dress`, applied in `buildHeroLook`):
  - `gear`: stage outfit plus equipped item layers, weapon and aura;
  - `training`: the training-wear slot, with no items and no weapon;
  - `minimal`: the identical reference outfit for physique inspection (shorts, plus a sports top on the
    female frame), with no weapon and no aura.
  - Combat always uses `gear`.
- **Rendering of the physique:** `dimsFor(morphology, stage, frame, height)` in `src/render/rig/skeleton.ts`
  sets per-group widths, up to 2× base at size 1.
  - Physique may add at most 2 px of height and never changes the head.
  - Definition is drawn as cel lines (pec line, delt separation, biceps peak, abdominals, quad sweep, calf
    diamond).
- **Specifications:** `docs/RIG_SPEC.md` (body, dims, dress, overrides) and `docs/RIG_SPEC.head.md` (head,
  features, hairstyles, palettes, artist checklist).
- **Artist overrides:** `public/assets/characters/hero/parts.json` may replace any body part with a PNG
  (`chest`, `thighF`, …). Use `chest@female` (and similar) for a frame-specific variant, which falls back to
  the generic part. Validated by `npm run validate:assets`. Guide: `docs/ARTIST_GUIDE.md`.
- **Artist Studio** (`/artist-preview`):
  - frame and dress toggles;
  - per-group size and definition sliders (9 + 9);
  - presets: novice, arm, chest, leg, endurance, balanced;
  - equipment preview, backgrounds and zoom.
  - The Studio does **not** yet have face, hair or skin pickers.

---

## 6. Art direction (summary of `docs/ART_BIBLE.md`)

- Warm, hand-made pixel fantasy: "every frame should feel like a lantern in the dark". Warm light against
  cool violet-ink shadow.
- Pixel construction:
  - a clean 1 px ink outline, one cel-shadow tone and bright highlights;
  - chibi proportions (head about 1/3 of height);
  - an alpha-threshold and outline pass keeps rotated limbs crisp.
- Everything is drawn procedurally by painters in `src/render/` (hero rig, environments, boss), plus
  optional artist PNGs. There are no external sprite sheets.
- Families read without effects or colour:
  - Iron: a low, wide stance and a heavy step;
  - Gale: on the toes, a forward lean and a bounce;
  - Flow: tall, centred and calm.
- Gait cadence differs too: Iron 0.78×, Flow 0.92×, Gale 1.22×. Silhouette tests in
  `tests/unit/render.rig.test.ts` enforce the family differences.
- Glow is encoded as colour with alpha coverage, never as black boxes (D19).
- In combat the hero is drawn in front of the boss with a warm 1 px halo. The fight is framed on the pair.
- Fonts (bundled via `@fontsource`, OFL): Cinzel for titles and numerals, Alegreya Sans for body text,
  Pixelify Sans only in the Studio.
- UI tokens: `src/styles/tokens.css`.

---

## 7. Run, test and deploy

### Run

| Purpose | Command |
|---|---|
| Development (hot reload, test hooks on, no service worker) | `npm run dev` |
| Production build, as players get it | `npm run build && npm start` (`prebuild` regenerates `public/assets/index.json`) |
| Local Demo Mode | the default when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset |
| Artist Studio | `/artist-preview` |
| Rig and environment labs (development only) | `/dev/riglab`, `/dev/envlab` |

Local Demo Mode keeps saves on the device and uses simulated rivals.

Demo heroes can be entered from Settings or the title screen: `day1`, `iron-week2`, `gale-developed`,
`flow-developed`, `hybrid-advanced`.

### Test

| Command | What |
|---|---|
| `npm test` | all Vitest suites: rules, saves, RLS in PGlite (real migrations), PWA rules, UI helpers, rig and head silhouettes in headless Chromium |
| `npm run typecheck` / `npm run lint` | `tsc --noEmit`, ESLint |
| `npm run validate:assets` | artist assets under `public/assets` |
| `npm run simulate:balance` (`-- --smoke`) | balance lab |
| `npm run test:e2e` | Playwright, all specs; builds with `NEXT_PUBLIC_TEST_HOOKS=1` and serves on `E2E_PORT` (default 3301) |
| `npm run test:e2e:critical` | `@critical` specs only (journey, PWA offline); CI runs these |
| `npx playwright test <spec> --project=chromium` | one spec; `--update-snapshots` regenerates visual baselines |
| `npm run smoke:prod -- <url>` | production smoke test of a running build or the live site, taps only (`scripts/smoke-prod.mjs`) |

E2E specs (`tests/e2e/`, details in `docs/QA_E2E.md`):

| Spec | Covers |
|---|---|
| `journey` | first two minutes, taps only, then reload |
| `viewports` | 5 sizes × 4 tabs, no horizontal scroll, 44 px targets |
| `stress` | 30 scene trips, 20 battles, context loss, leak counters |
| `visual` | screenshot baselines |
| `reduced-motion` | onboarding forge and battles with reduced motion |
| `pwa` | the shell opens offline |
| `studio` | Artist Studio |

The test hook API is in `src/ui/GameRoot.tsx`: `store`, `clock.set(iso)`, `storage.flush()`, and
`canvas.freeze/step/stats/loseContext/creations/textures`. While the arena scene is mounted,
`window.__REPBOUND_RENDER__.arena()` returns the fighters' on-screen rectangles in CSS px
(`src/render/pixi/scenes/arena.ts`, `probe()`); the journey spec uses it to check the results framing.

Gotchas:

- `TypeError ... WasmHash._updateWithBuffer` during `next build --webpack` means the webpack cache is
  corrupt. Run `rm -rf .next/cache/webpack`. Avoid running `next dev` and `next build` from the same
  checkout at the same time.
- Inside a git worktree with a symlinked `node_modules`, use `next build --webpack`; Turbopack fails
  there. The e2e config already uses `--webpack`.
- The e2e specs rewrite `docs/qa/e2e-*.png`. Revert them (`git checkout docs/qa`) unless you mean to
  update the evidence.
- Visual baselines are Chromium + SwiftShader specific. After an intended visual change, inspect the diff
  images in `test-results/` before running `--update-snapshots`.
- Headless timings are relative only. No real-phone or GPU numbers exist.

CI: `.github/workflows/ci.yml` runs assets, typecheck, lint, unit tests, balance smoke, build and the
`@critical` e2e on pull requests. `full.yml` (manual or weekly) runs everything. Neither workflow has
been observed running on GitHub (NOT VERIFIED).

### Deploy

Procedure and the pre-deploy check in `docs/DEPLOYMENT.md`. The owner deploys from the Vercel dashboard; the
authoring session deployed nothing.

- **Vercel:**
  1. Import the repository; the Next.js preset is detected. Production branch: `ccr-0cb96369-b0s4g2`.
  2. Leave the install and build commands at their defaults (`npm run build` runs `prebuild`, which generates
     the asset index). Node comes from `engines` (`>=20.9.0 <25`, so 24.x on Vercel). Keep the upper bound
     until a newer Node major has been tested.
  3. Set only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (optional).
  4. Never set `SUPABASE_SERVICE_ROLE_KEY` or `NEXT_PUBLIC_TEST_HOOKS` there.
  5. Without Supabase the app runs in Local Demo Mode.
  6. After each production deploy: `npm run smoke:prod -- https://<project>.vercel.app`.
- **Supabase (optional):** see `supabase/README.md`.
  1. `supabase db push` applies `0001_init.sql` and `0002_hardening.sql`.
  2. Bundle `src/core/social/server.ts` into `supabase/functions/_shared/core.js` with esbuild.
  3. Deploy `submit-workouts` and `resolve-challenge`.
  4. Never run against live Supabase from tests.
- Work through the security checklist in `docs/DEPLOYMENT.md` before any public release.

---

## 8. Conventions

- **Commits:** small and focused, with a conventional prefix (`feat(rig):`, `fix(ui):`, `docs:`, `chore:`).
  Run `npm run typecheck && npm run lint && npm test` before every commit, and the relevant e2e spec for
  visible changes.
- **New behaviour needs a test.** Rules get unit tests. Visible rig changes get silhouette or pixel tests
  (`tests/unit/helpers/silhouette.ts`). Flows get Playwright.
- **Shared contracts** live in `src/core/types.ts`. Change them additively, and update the sanitiser
  (`src/core/save/sanitize.ts`) so old saves still load.
- **Record decisions** in `docs/DECISIONS.md` and defects in `docs/DEFECTS.md` (P0–P3, with evidence).
- **Screenshots** used as evidence go in `docs/qa/`; scratch output stays out of the repository.
- **Harness files:** `.claude/` and `.harness/` belong to the Claude Code harness used during development.
  - `CLAUDE.md` is that tool's instruction file.
  - You may read `.harness/state.json` and update it with `node .claude/skills/go/hx.mjs task done <id>
    --note "…"`, or ignore it, but do not delete it.

---

## 9. Status: what is done, partial and planned

### Completed and verified

Unless noted, verified by the unit suite, plus e2e in headless Chromium.

- **Core loop:** onboarding, fast workout logger (templates, custom sessions, distance presets), Forge
  reward sequence (scene, stage-up moment, gains card that names the muscles built, sanctuary reveal,
  equip prompt), persistence across reload in IndexedDB.
- **Progression engine:** effort, caps, bonuses, XP and levels, stages, attributes, families, archetypes,
  vitality, unlocks. Deterministic, versioned and idempotent.
- **Physique model:** per-muscle-group size and definition from exercise history, with a weekly recovery
  cap.
- **Rig:**
  - separate male and female bodies and heads;
  - per-group physique shaping and definition lines;
  - all face, hair and skin options; dress modes;
  - family stance and gait, stage proportions, expressions, secondary motion.
- **Combat:** seeded simulation, replays, Anvilheart with 3 phases and 3 tiers, KO collapse, pair framing,
  tactics, abilities, signature moves.
- **Sanctuary:** 4 tiers, day and night, light pools, hero lit by the fire, tap targets matched to the art.
- **Social:** 6 labelled simulated rivals, friendly and balanced challenges, rival ordering with
  level-gap advice.
- **Balance:** the lab passes 76 of 76 tolerances. Demo profiles match their intended stage and
  archetype.
- **Artist pipeline:**
  - add an item with no code (`public/assets/equipment/dusk-mantle` is the example);
  - body-part PNG overrides, including frame-specific ones;
  - `validate:assets`; the Studio with physique sliders.
- **PWA:** offline shell; updates wait for the player (an in-game toast).
- **Save safety:** migrations, sanitiser, backups, read-only for newer saves, import with backup.
- **Security fixes:**
  - demo data cannot become account progress;
  - the outbox is stored per account;
  - a failed account lookup never reads as an empty account;
  - SQL hardening migration `0002` (rate limiter, quotas, versioned edit and delete, block and friendship
    RPC fixes, `hero_config` CHECK), tested in PGlite.
- **Accessibility:** the dock is keyboard-operable and five viewport layouts have tests. The later
  Settings audit found two controls below 44 px on this default. Reduced-motion and device evidence are
  scoped in [release quality](docs/RELEASE_QUALITY.md).
- **E2E:** the historical handoff recorded 22/22 Chromium passes. The fresh default run at
  `336edb6` had 10/22 passes; 12 failed on missing favicon console responses. See [release quality](docs/RELEASE_QUALITY.md).
- **Acceptance A1–A6 pass:**
  - clean-clone verify;
  - the first-two-minutes journey;
  - determinism;
  - balance lab;
  - artist item without code;
  - reference repositories untouched.

### Implemented but not good enough yet

- **Physique readability (top priority, task T37).** The body changes are real and tested (silhouette
  difference: arm vs leg specialist 0.16; each build vs novice 0.07–0.16; male vs female 0.085). But at
  phone game scale the arm, chest and endurance builds are subtle, and the two frames differ only
  modestly. Legs, torso width and the female hips read; biceps and chest are hidden by the guard pose and
  the 22 px head.
  - **Goal:** a novice, an arm, a chest, a leg, an endurance and a balanced build, on both frames, must
    read at a glance at 390×844 in the minimal outfit, with no weapon or aura.
  - **Levers:** higher size ceilings for arms, chest and shoulders; an idle or inspection pose that opens
    the arms; stronger shading and definition at detail 1; female bust and waist and male shoulder breadth
    pushed further.
  - Keep the 2 px height limit and the head unchanged.
- **Face options** (nose, mouth, brow) differ by only 1–3 px and are hard to tell apart at 1×. The bob and
  pixie hairstyles read as flat caps.

### Partial

- **T36 server hardening.** The SQL side is done (migration 0002). Not done:
  - the edge functions do not yet call the new SQL functions or `sanitizeHeroConfig`, and
    `_shared/core.js` is not regenerated;
  - the client does not queue edit and delete ops, and Settings does not list rejected or conflicted ops;
  - two-tab single-writer locking (`navigator.locks`);
  - CSP and security headers, edge-function CORS, the build guard against `NEXT_PUBLIC_TEST_HOOKS` with a
    real Supabase URL, removing the unused `@supabase/ssr`, and pinning Actions to SHAs.
  - Details: `docs/DEFECTS.md` D-016..D-020.
- **Training wear (T33).** The data model exists (`appearance.wear`: singlet, tee, sports top, none ×
  shorts, leggings, trousers × colour), but `training` dress still paints the reference outfit. Painting
  each garment on both frames is not done. Then the Hearth and the inspection views should use training
  wear when `settings.sanctuaryOutfit === 'training'` (the default), with combat staying in gear. That
  scene wiring is not done either.

### Planned (not started)

- **T39 sound on Android.** The owner reports no sound on Android on the live site. Not yet reproduced or
  diagnosed. Spec and leads in section 12.
- **T38 link preview for Messenger, Messages (iMessage) and WhatsApp.** Today the live page has a title and
  description only: no `og:image`, no Open Graph or Twitter tags, no `metadataBase` and no apple-touch-icon,
  so a shared link shows no picture. Spec in section 11.
- **T34 customisation UI:**
  - character creation and an appearance editor for frame, face features, hairstyle, skin, hair and eye
    colour, build, height and training wear;
  - a Settings choice for the sanctuary outfit;
  - frames for the demo heroes and rivals;
  - face, hair and skin pickers in the Studio.
  - Today onboarding offers the existing skin and hair choices only, and every hero defaults to the male
    frame.
- **T35 independent physique QA:**
  - a sheet of six builds × two frames in the minimal outfit at 390×844;
  - a test that the same level and gear with different histories look different;
  - an e2e that logs workouts in the running game and screenshots the body changing.
- **T29 second creative review** (independent reviewers score the build 1–10) and **T15 quality assault**
  (playtest, design, accessibility and security review; fixes).
- **T16 final executive report.**
- **T169 sharing and sound rehearsal.** The combined T38/T39 build produced a signal after a suspended context resumed. The first touch produced a signal with both audio implementations. The release audit links the tested three-file resolution and lists the outstanding device checks.

- **T162 replay check:** The combined Friends and Arena rehearsal shows Forgequake in the recap and preserves a saved rivalry record during replay. See the 390×844 evidence in the release audit.
- **T161 Chromium sweep:** The complete suite on the overnight rehearsal build is recorded in `docs/RELEASE_QUALITY.md` with the visual references used.
- **T160 release rehearsal:** See the overnight workout editor comparison in `docs/RELEASE_QUALITY.md` for the interaction between a pending app update and vitality rollover.
- **Visual merge references:** the T126 rehearsal combines the Hearth outfit and shortcut, then the Arena vents, bell, mantle and Train icon. T134 adds the Hut rope to the reviewed 390×844 Hearth reference in docs/RELEASE_QUALITY.md.
- **Returning-player update:** a local Chromium player retained their complete save when applying the production-mode candidate through PR 66, including an offline reload. See the T123 audit in docs/RELEASE_QUALITY.md.
- **D-023 on default:** three immediate reloads during the first Forge confirmation lost the workout. The save fix preserved both the workout and equipped reward in three branch trials and three combined trials.
- **Remaining verification:** physical phones and GPU performance, live Supabase and Deno edge runtime.
  Hosted PR jobs and Vercel builds have run. A full hosted e2e job failed; Safari and per-browser outcomes
  on the combined release candidate remain unverified. See [scope and results](docs/RELEASE_QUALITY.md).

---

## 10. Outstanding priorities (in order)

1. **T38 link preview** (section 11). Small, and the owner is sharing the link now: do it first.
2. **T39 sound on Android** (section 12). A mobile-first game must not be silent on Android.
3. **T37 physique readability.** See section 9. This is the game's signature mechanic: a player's training
   history must be unmistakable in the hero's body. Add a contact-sheet test or e2e screenshot of the six
   builds on both frames, and judge it at real phone scale.
4. **T33 training wear** on both frames, and the Hearth and inspection views showing it.
5. **T34 customisation UI** (onboarding and appearance editor, sanctuary-outfit setting, demo and rival
   frames, Studio face and hair pickers).
6. **T35 physique QA**, including the in-game progressive-change e2e.
7. **T36 remaining hardening** before any Supabase project is turned on.
8. **T29 creative review cycle 2 and T15 quality assault;** fix what they find; keep `docs/DEFECTS.md`
   current.
9. **Release readiness:** Preserve both T38/T39 ledger records when combining the first two PRs and repeat the device checks in the release audit. Repeat the Friends replay and tactic-change checks, the T160 overnight draft check and T161 Chromium suite on the merge candidate. Compare the T126 Arena and T134 Hearth image references on the merged release and repeat T123 on the hosted release and installed mobile PWA. For the remaining gates, use the [T104 quality audit](docs/RELEASE_QUALITY.md) to prioritise the confirmed D-023 workout loss and recheck the merged candidate, physical devices and hosted gates before the T16 report.

`node .claude/skills/go/hx.mjs next` prints the same list from the task ledger, in dependency order.

Product decision for the owner, not a defect: the first boss fight is seeded and "never rigged", targeting a
70–85% win rate for a brand-new hero, so roughly one new player in four or five loses their first fight
(seen on the live site: `docs/qa/live-defeat-390.png`; "Fight again" retries at once). Do not change this
without the owner's say.

---

## 11. Link preview spec (T38)

Goal: sharing https://repbound.vercel.app in Messenger, Messages (iMessage) and WhatsApp shows a large,
crisp preview image of the real game, the title and a one-line description.

- **Tags** (Next.js Metadata API in `app/layout.tsx`, or the file conventions `app/opengraph-image.png`,
  `app/opengraph-image.alt.txt`, `app/twitter-image.png` and `app/apple-icon.png`, which emit the tags for you):
  - `metadataBase: new URL('https://repbound.vercel.app')`, so every image URL in the tags is absolute https.
  - `og:type` website, `og:url`, `og:site_name` REPBOUND, `og:title` "REPBOUND: Every rep shapes your legend",
    `og:description` one line under about 120 characters (for example "A fantasy RPG where your real workouts
    forge a living hero."), `og:locale` en_AU, `og:image` with `og:image:width` 1200, `og:image:height` 630,
    `og:image:type` image/png and `og:image:alt`.
  - `twitter:card` summary_large_image with the same title, description and image.
  - `apple-touch-icon`, 180×180, opaque background (Messages falls back to it; it is also the iOS home-screen
    icon). Make it from `public/icons/icon-512.png`.
- **The image:** 1200×630 PNG (1.91:1), sRGB, kept small (aim under 300 KB; WhatsApp is widely reported to skip
  large preview images, so check current behaviour rather than trusting that figure).
  - Content: the real game, not concept art (`docs/concept/` must not be used) and nothing recreated from
    another game. For example, the title camp scene at night with the hero by the fire, captured from the
    running game at a fixed clock and seed, plus the REPBOUND wordmark (Cinzel) and the tagline "Every rep
    shapes your legend."
  - Pixel art at integer scale with nearest-neighbour sampling, never blurred by resampling.
  - Safe area: WhatsApp often shows a small, centre-cropped square thumbnail, while Messages and Messenger
    show the wide image. Keep the hero and the wordmark inside the central 630×630 square, and make the
    wordmark readable when the image is about 300 px wide.
  - Reproducible: a script (for example `npm run og:image`) renders and writes the PNG from a running
    production build; commit both the script and its output. Add a unit test that the PNG is 1200×630 and
    under the size budget (read the IHDR chunk; no new dependency needed).
- **Verify and report honestly:**
  - `curl -s https://<preview-or-live-url>/ | grep -E 'og:|twitter:|apple-touch'` shows absolute URLs, and the
    image URL returns 200 `image/png`. Add those checks to `scripts/smoke-prod.mjs`.
  - Do it on the pull request's Vercel preview URL first, before merging. Note that `og:url` and
    `metadataBase` point at production by design.
  - Messenger: the Facebook Sharing Debugger (developers.facebook.com/tools/debug) shows the preview and can
    re-scrape it. WhatsApp and Messages cache previews per URL, so test with a fresh URL such as
    `https://repbound.vercel.app/?v=2`.
  - The checks in the three apps need the owner's phone and a Facebook login. Ask the owner to send the
    link in all three and report back; until then, mark them NOT VERIFIED.

---

## 12. Sound on Android (T39)

**Report (owner, 2026-12-09):** sound does not work on Android on https://repbound.vercel.app. Not yet known:
which browser (Chrome, Samsung Internet, or the in-app browser of WhatsApp or Messenger), whether it is
silent from the start or goes silent after switching apps or locking the screen, and whether the phone's
media volume (not the ringer) was up. Ask the owner these first.

**How sound works:** `src/audio/synth.ts` synthesises every sound in memory (22,050 Hz mono, no audio files);
`src/audio/sfx.ts` (`SfxPlayer`) plays them through Web Audio; `src/ui/hooks.ts` `installTapSounds()` unlocks
audio and plays a tick on button clicks; `src/ui/GameApp.tsx` applies the Sound and Volume settings (on and
70% by default).

**Leads from reading the code (unproven):**
1. `installTapSounds()` calls `sfx.unlock()` only once, on the first `pointerdown` (`{ once: true }`). In
   Chrome on Android, a touch `pointerdown` does not count as a user gesture (touch gestures count from
   `pointerup`, `touchend` and `click`), so the AudioContext can be created suspended. Nothing retries, and
   `SfxPlayer.play()` silently drops every sound while the context is not `running`.
2. `SfxPlayer.suspend()` and `resume()` have no callers. If Android suspends or interrupts the context when
   the app goes to the background or the screen locks, nothing resumes it, and sound stays off until a
   reload.

An emulated Pixel 7 in headless Chromium (with `--autoplay-policy=user-gesture-required`, touch taps on the
live site) did reach `running`, so emulation neither confirms nor rules these out. Verify on a real phone.

**Fix direction:**
- Unlock on every gesture until the context is `running`: listen to `pointerup`, `touchend`, `click` and
  `keydown`, and do not use `once`.
- Call `ctx.resume()` from those handlers whenever the state is `suspended` or `interrupted`.
- Resume on `visibilitychange` (visible) and `pageshow`, retrying on the next gesture if the browser refuses.
- Optionally start a one-sample silent buffer inside the unlocking gesture.
- Keep "sound is never essential": no errors, no blocked UI.

**Diagnosis aid:** add a small line under Settings → Sound showing the audio state (running, suspended,
interrupted, unavailable) and a "Test sound" button, so the owner can report from the phone. Chrome remote
debugging (`chrome://inspect` with the phone on USB) shows the real console and `AudioContext.state`.

**Tests:** unit-test `SfxPlayer` and the unlock wiring with a fake AudioContext that starts suspended and only
resumes inside a gesture handler, and that drops back to suspended on a visibility change. Keep
`npm run smoke:prod` green.

**Done when:** the owner confirms sound on their Android phone, both from a fresh start and after switching
apps and back, and records the phone, browser and version in `docs/DEFECTS.md` (D-025). Until then, mark it
NOT VERIFIED.

