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
