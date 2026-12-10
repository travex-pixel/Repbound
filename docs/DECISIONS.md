# Decisions

Newest last. Each records what was decided, why, and what would reverse it.

**D1 — Stack: Vite + React + TypeScript, no Next.js.** REPBOUND is a client-only game; ASCEND's Next.js
App Router adds SSR concerns with no benefit here. Vite gives two static entries (`/` and
`/artist-preview/`) with no rewrites, fast builds, Vercel-compatible output. Reverse if server rendering
or API routes become necessary (they are not: multiplayer would use Supabase directly).

**D2 — Renderer: low-resolution Canvas2D pixel renderer, not PixiJS.** Internal canvas ≈ CSS size ÷ 2
(195×422 on a 390×844 phone) upscaled with nearest-neighbour. Chosen because (a) it produces the
"premium pixel-inspired" look of the concept boards natively, (b) 82k pixels per frame is cheap on weak
phones and avoids DPR and GPU texture limits, (c) the ASCEND audit found every reusable piece of feel code
(pose channels, damped blending, hit-stop table, camera spring/trauma, particles) is plain maths, while
ASCEND's Pixi code is scene-graph-specific. Reverse if profiling shows Canvas2D cannot hold 60 fps.

**D3 — Progression is a pure function of the workout ledger.** `computeProgress(workouts)` replays every
workout under the current rules version. This gives idempotency, duplicate protection, transparent edits
and deletes, and versioned formulas for free. Cost is negligible (a year of daily logs is < 400 entries).

**D4 — Combat is a discrete 20 Hz tick simulation on a 1-D line,** rebuilt rather than ported from ASCEND's
real-time World.ts (2,253 lines, live input, no replay log). Events carry ticks; a battle is reproduced from
`BattleSetup` (sim version, seed, both combatants). The renderer interpolates.

**D5 — Saves in localStorage with a backup key,** following ASCEND's SaveManager pattern (versioned
migrations, sanitiser, backup rotation, read-only when a save is newer than the code), without IndexedDB:
a save is tens of kilobytes. Reverse if saves approach 1 MB.

**D6 — Audio is synthesised (ported from ASCEND's offline synth),** played through Web Audio
`AudioBuffer`s instead of Howler. No audio files are needed, so there is nothing to license.

**D7 — ASCEND reuse is by the owner's direction.** ASCEND has no LICENSE file; it belongs to the same
owner, whose mission brief directs reuse of its proven technology. Ported files carry a header naming the
source file. See `docs/ASCEND_REUSE_AUDIT.md`.

**D8 — Harness adoption: installed, not forked.** The kit was installed with `install.mjs` (v0.6.0,
browser-game profile). `parallel_agents` raised from 3 to 5 at the operator's request for 4–6 concurrent
workers. See `docs/HARNESS_ADOPTION.md`.

**D9 — Artist assets live in a top-level `assets/` folder, bundled by Vite's `import.meta.glob`.**
Dropping `assets/equipment/<id>/item.json` + PNGs adds an item with no index file and no code change;
Vite fingerprints the PNGs for caching. (Acceptance A5 said `public/assets`; the intent — data and PNGs
only, no `src/` change — is unchanged.) Reverse if assets must be swapped without a rebuild.

**D10 — Typography: Cinzel (titles), Alegreya Sans (body), Pixelify Sans (numbers and stats),**
bundled from `@fontsource/*` (SIL OFL 1.1, served from our own build; no font CDN at runtime). Three
faces: a carved fantasy display face, a warm humanist body face readable at 14 px, and a pixel face that
ties numbers to the pixel-art world. Reverse if the bundle weight matters more than identity.

**D11 — React talks to the canvas only through `Director` (`src/render/director.ts`).** The UI asks for
scenes (`hearth`, `forge`, `arena`, `battle`, `rivals`, `preview`, `title`); the director draws them and
reports battle HUD values back. This let the UI and the renderer be built in parallel, and keeps React
out of the frame loop.

## Directive 2 (2026-12-09) — stack decisions superseded by the operator

**D12 — Next.js 16 (App Router) replaces Vite (supersedes D1).** Mandated. Routes `/` (game) and
`/artist-preview` (Studio). Pixi and every browser-only module load through `next/dynamic` with
`ssr: false` inside small client components; pages stay server components, so there is nothing to
hydrate in the canvas tree. Vite remains only as Vitest's internal engine.

**D13 — PixiJS v8 composes every scene (supersedes D2), with the pixel look preserved.** One persistent
Pixi `Application` (GameCanvasProvider) renders at a low internal resolution (CSS size ÷ pixel scale,
`antialias: false`, `resolution: 1`, nearest scaling, CSS `image-rendering: pixelated`). The procedural
Canvas2D painters and the hero rig built in wave B are kept: static scene layers are baked once into
textures; each animated character renders into its own small canvas (threshold + ink outline) that is
uploaded to a texture per frame. Pixi provides the single WebGL context, batching, parallax containers,
particles, blend-mode lighting, context-loss handling and texture ownership. On DPR: the internal canvas is
deliberately DPR-independent because the art is pixel art. Quality presets change the pixel scale cap,
particle budgets and post effects, not the DPR.

**D14 — IndexedDB saves (supersedes D5)** through `idb`, behind the existing `StorageLike` seam: an
in-memory mirror loaded at boot and written behind to IndexedDB (flushed on `pagehide` and
`visibilitychange`), so SaveStore's tested rules (backup rotation, read-only newer schema, corruption
fallback) are unchanged. One-time import from localStorage. An IndexedDB outbox queues server operations.

**D15 — Artist assets move to `public/assets/`** (Next serves only `public/`); `scripts/asset-index.ts`
generates `public/assets/index.json` before `dev` and `build`, and a dev-only route rescans on request,
so dropping a folder still adds an item with no code change (supersedes D9's mechanism, not its intent).

**D16 — PWA via Serwist** (`serwist` + `@serwist/turbopack` 9.6.0 for Next 16's Turbopack build, the maintained successor of next-pwa): versioned precache
of the app shell and game assets, runtime cache for same-origin static assets only, never for Supabase or
authenticated API calls; updates wait for the next launch, so no save is ever touched.

**D17 — Tailwind CSS v4** for the DOM UI with theme tokens in `@theme`; the canvas is unaffected.

**D18 — Scene composition: Canvas2D painters as textures inside one Pixi stage; scenes are long-lived.**
The rig, environment and boss painters (wave B) stay Canvas2D and are composed by Pixi as textures:
environment layers merged into runs (static runs baked once, dynamic runs re-uploaded), one canvas per
actor, one FX canvas. Two scenes cover the game: the Hearth also hosts the title, look preview and Forge;
the Arena also hosts rivals and battles. Requests between those apply in place, so the Forge starts in
the room the player was looking at and a fight begins with a camera move rather than a cut. Integer 2×
zoom for close-ups. *Why:* reuses the tested painters and post pass (D13) while giving one WebGL context,
GPU compositing, texture ownership and cross-fades. *Cost:* per-frame texture uploads (one per actor,
one per dynamic run, one FX canvas); measured in e2e stress runs, and Saver drops the dynamic runs.

**D19 — Canvas glows are encoded as colour plus coverage, not as black-backed additive bitmaps.**
Light pools (`PoolPainter`) store the light colour at full value with its strength in alpha and nothing
outside the circle. *Why:* under D18 a dynamic run is a transparent canvas composited normally by Pixi;
the old black-backed bitmap drawn with `lighter` left a translucent black rectangle per pool and replaced
the scene inside it (review cycle 1, P1-3). The new encoding gives the same additive result on an opaque
Canvas2D target, so the labs and the Studio are unchanged. *Rule:* any future glow painter follows the
same encoding.

**D20 — Docked framing follows the DOM dock's geometry.** Tabs with a dock frame the world so the floor
line sits 14 CSS px above the dock's top edge, computed from the dock's CSS (46dvh, 50dvh at ≤ 700 px,
the 64 px nav and the measured bottom safe-area inset) in `src/render/pixi/framing.ts`. *Why:* a fixed
fraction (47% of the height) put the fighters' feet under the dock (D-012). *Cost:* the numbers are
duplicated between CSS and TypeScript; `tests/unit/framing.test.ts` mirrors them and the comment in
`framing.ts` names the CSS rule, so a change to one must change both.

**Release quality and defect triage (T104).** Audited default 336edb6 against its actual baseline, inspected production-mode and CI evidence, and ranked save, phone, browser and pre-Supabase gates in docs/RELEASE_QUALITY.md. T15 remains open for integrated and device checks.

Prioritise D-023 as P1 on the shipping branch. Losing a confirmed workout affects the core training ledger. The integration audit distinguishes the same-click browser regression from abrupt device termination.

**Returning-player release evidence (T123).** Compare complete Settings exports from the same browser origin before updating, after accepting the in-game Update prompt and after an offline reload. The old-build export must already contain the actions under test.

**Visual reference conflicts (T126).** For the combined rehearsal, compose pixel changes against the same default image. Inspect residuals against the rendered game before accepting a changed region. The reference files in the release audit document the exact branch combination tested.

**T134 — Reuse the reviewed Hearth reference for the next rehearsal.** The rope’s 472 changed pixels occupy a region untouched by the previous reference changes. Apply that pixel difference to the PR 67 reference and compare the result with the running combined game.

**T160 — Test update deferral while vitality changes.** Use a local player, a pending worker notification, an unsaved effort edit and the spring daylight-saving transition in one rehearsal. Compare the entire player save after dismissing the draft.

**T161 — Keep the earlier image references for the full browser sweep.** Compare the combined application with the four images from the PR 74 rehearsal. Report comparison failures against those references before accepting any new images.

**T162 — Verify the recap against a saved fight.** Replay the same seeded boss knockout and compare the move name and remaining HP. Check the rival replay record separately so the copy change cannot hide a duplicate result or reward.

**T169 — Measure the sound signal during release checks.** Observe samples at the master gain after Test sound. A running context alone cannot confirm that a cue reached the output graph. Physical speaker playback still needs a device check.
