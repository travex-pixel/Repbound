# ASCEND reuse audit

ASCEND (`/home/user/Stickman`, HEAD `761ee67`) was audited read-only on 2026-12-09 by two independent
`hx-researcher` agents (rendering/animation/audio; simulation/combat/persistence/testing). Their
findings were cross-checked by the orchestrator against the files cited. ASCEND is a Next.js 15 +
PixiJS 8 + React 19 real-time action RPG; REPBOUND is a Vite + Canvas2D asynchronous auto-battler, so
the reuse is mostly **patterns and pure maths**, not scene code.

**Licence.** ASCEND has no LICENSE file and is `"private": true`. It belongs to the same owner, whose
brief directs reuse (D7). Every ported file names its source in a header comment. Fonts in ASCEND
(Instrument Sans/Serif, SIL OFL 1.1) are **not** reused; REPBOUND uses system fonts plus its own pixel
glyphs. ASCEND's audio is synthesised in code (no licensed samples), so porting it brings no
third-party licence.

## Classification

| ASCEND source (lines) | What it is | Verdict | REPBOUND destination | Why |
|---|---|---|---|---|
| `src/game/engine/rng.ts` (37) | mulberry32 seeded RNG, no imports | **Port and clean** | `src/core/rng.ts` | Pure, serialisable; add `fork()` substreams so loot and combat draws do not share a stream |
| `src/game/combat/damage.ts` (40) | `atk·power·crit·def·variance`, `def → 30/(30+def)` floor 0.15 | **Port and clean** | `src/core/combat/damage.ts` | Proven, pure, readable curve |
| `src/game/combat/statuses.ts` (54) | burn/slow/shield/stun… refresh rules | **Adapt pattern** | `src/core/combat/sim.ts` | REPBOUND needs few statuses; keep "refresh duration, keep max value" |
| `src/game/engine/events.ts` (172) | `GameEvent` union + queue drained by renderer | **Adapt pattern** | `src/core/types.ts` `BattleEvent` | Keep the sim→renderer event seam; add tick stamps and a setup header so logs replay |
| `src/game/engine/World.ts` (2,253) | real-time world, input, modes, loot, summons | **Reject / rebuild** | `src/core/combat/sim.ts` | Monolith with live input, float positions, sim-time slow-mo, no replay log or version. Rebuilt as a 20 Hz discrete duel sim (D4) |
| `World.ts:1308-1340` `beginAttack/progressAttack` | windup → attack → recover state machine | **Adapt pattern** | `src/core/combat/sim.ts` | The clearest readable-telegraph model in ASCEND |
| `src/game/bosses/hollowWarden.ts` (460), `data/sovereigns.ts` (120), `bosses/sovereigns.ts` (823) | boss phases at hp thresholds; declarative mechanics with warn/strike/end steps | **Adapt pattern** | `src/core/combat/boss.ts` | Keep declarative phases and telegraph events; rebuild the logic for a duel |
| `src/game/progression/readiness.ts` | "forecast": fight the real boss headless with fixed seeds | **Adapt pattern** | `src/core/combat/forecast.ts` | Honest readiness from the real sim, never a fudge |
| `src/game/progression/stats.ts` (485), `power.ts` (203) | linear stat steps, caps, ×1.5 milestones, power breakdown | **Adapt pattern (partly reject)** | `src/core/combat/stats.ts` | Ceilings and breakdown idea kept; unbounded milestone compounding rejected (brief demands bounded progression) |
| `src/persistence/SaveManager.ts` (248), `SaveSchema.ts` (353), `migrations/index.ts` (166) | IndexedDB saves, backup rotation, sanitiser, ordered migrations, read-only when newer | **Port pattern, rebuild code** | `src/core/save/` | Same safety rules on localStorage (D5); no IndexedDB dependency for a small save |
| `src/game/render/anim/pose.ts` (559), `anim/ease.ts` (81) | 15-channel Float32 pose, antic/contact/follow keyframes, frame-rate-independent damping `tgt + (cur−tgt)·e^(−λdt)` | **Adapt pattern** | `src/render/rig/` | Renderer-agnostic and the most valuable animation idea; channels differ for a chibi rig |
| `src/game/render/rigs/Rig.ts` (1,143) | Pixi Graphics rig, part caches, white-flash copies | **Reject / rebuild** | `src/render/rig/HeroRig.ts` | Pixi scene-graph code tuned for ~100 px figures; proportions and draw order inform the new rig |
| `src/game/render/fx/hitStop.ts` | hit-stop table (s): normal .033, crit .035, heavy .06 local/.033 global, kill .033, phase .1 global; global freeze ≤ 12% of any second | **Port numbers** | `src/render/engine/feel.ts` | Tuned values with a cap that prevents stutter |
| `src/game/render/Camera.ts` | kick spring (k 240, damping 22), trauma shake `trauma²·10px·noise`, decay 1.6/s, punch zoom .26 s | **Port maths** | `src/render/engine/camera.ts` | Pure maths; magnitudes halved for a 195 px canvas |
| `src/game/render/Particles.ts` (155), `Trail.ts` (334) | 420-sprite pool, emit spec, drag `pow(drag, dt·60)`, reduced-motion ×0.4 | **Adapt pattern** | `src/render/engine/particles.ts` | Pool + emit spec kept as a typed-array pool drawing 1–2 px rects |
| `src/game/render/DamageNumbers.ts` (969), `clarity.ts` | numbers policy: pop 1.25× over .08 s, life .72 s (crit .95), cap 8 figures (6 on narrow phones) | **Adapt pattern** | `src/render/engine/numbers.ts` | Keep the caps and timing; draw with a pixel font |
| `src/game/audio/synth.ts` (1,280) | offline PCM synth (filters, envelopes, struck partials, WAV encode), 101 recipes, seeded noise | **Port and clean** | `src/audio/synth.ts` | Self-contained DSP; prune to REPBOUND's ~25 sounds; play via Web Audio buffers, not Howler (D6) |
| `src/game/audio/mix.ts` (117) | per-category density budgets (e.g. hit 4 per 400 ms) | **Port and clean** | `src/audio/mix.ts` | Prevents audio mush in fast battles |
| `src/game/audio/AudioManager.ts`, `cues.ts` | Howler wrapper; ASCEND event → sound map | **Reject** | — | Howler not needed; cues are ASCEND-specific |
| `vitest.config.ts`, `tests/e2e/helpers.ts`, `viewports.spec.ts` | node-env unit tests; `window.__ASCEND__` hook behind `?debug=1`; 7-viewport no-scroll + in-viewport control checks | **Adapt pattern** | `tests/` | Add what ASCEND lacks: a deterministic clock/step hook so e2e is not timing-based |
| GameController lifecycle (`GameController.ts:438-452`, `:307`) | pause loop/audio on `visibilitychange`, flush save on `pagehide`, resync accumulator on return | **Adapt pattern** | `src/render/engine/Stage.ts`, `src/state/` | Proven mobile lifecycle |

## Measured or recorded lessons carried over

- ASCEND clamps DPR to 2 and caps backdrop textures at 16 MB (`BattleRenderer.ts:424`, `docs/rebirth/EVIDENCE.md:266`).
  REPBOUND's fixed low-resolution canvas sidesteps both.
- A 13-minute soak in ASCEND showed flat entity, node and heap counts after fixing a health-bar leak on world swap
  (`docs/DESIGN.md:1248-1260`): REPBOUND stress-tests repeated battle entry/exit for the same class of leak.
- ASCEND's boss forecast slices a 9,000-step real-time sim into 6 ms chunks; REPBOUND's 20 Hz duel sim is
  ~60× fewer steps per fight (measured in the balance lab).

## What was not reused, and why

Next.js app shell, Pixi scene graph, BattleRenderer (3,553 lines), cinematic directors (Monarch, Sovereign,
Apex), summons/army, economy, gift codes, fonts. They solve problems REPBOUND does not have, or are
specific to ASCEND's content.

## Port log

Filled in as ports land (source → destination, commit).
