# Operator directive 2 — integrated technical and creative directive (2026-12-09)

> Condensed by the orchestrator; it supplements docs/MISSION.md and supersedes it where they conflict.
> Continue the sprint; do not restart, repeat discovery or discard working systems.

1. **Art direction approved**: C's cel-shaded ~60 px hero + A/B threshold-and-ink-outline + A's warm
   sanctuary + B's arena lighting/effects. A foundation, not the final quality bar. No new exploration.
2. **Mandatory stack**: Next.js latest stable (App Router, TS strict) · PixiJS v8 · Tailwind CSS · Supabase
   (auth, Postgres, RLS, profiles, friends, async challenges) · IndexedDB (local saves, offline, sync queues)
   · Vercel · PWA with a maintained service-worker library · Vitest · Playwright (incl. visual regression).
   Pinned versions + lockfile. Standard Next.js deployment (not forced static export). Pixi/browser code
   behind client boundaries / dynamic imports with ssr:false; no hydration errors. ADRs for deviations.
3. **Character quality up**: expressions, features, silhouettes, proportions, shading, clothing folds,
   equipment craft, posture/weight, idle breathing, secondary motion, weapon handling, anticipation and
   follow-through. Consistent pixel scale, no blur/shimmer/inconsistent outlines. 60 px is source size,
   not on-screen size. Consider 3/4 view for sanctuary/inspection; side-on for combat.
4. **Evolution in body and movement**: arms/shoulders/torso, lower body, posture, movement and run style,
   idle, combat stance, weapon handling, signatures. Iron/Gale/Flow distinguishable without effects or
   armour colour. Four stages × three families + hybrids. Identity preserved; fictional; no body type better.
5. **Environment art up**: layered composition, architectural/material variety, handcrafted detail,
   atmospheric perspective, subtle parallax, contact shadows, local light, storytelling, ambient motion.
   Improve the art itself, not bloom/filters. An **art bible** for palette, perspective, outlines, pixel
   density, lighting and character scale.
6. **The Hearth alive**: fireplace/forge, training gear, weapon/armour displays, rest area, trophies,
   window, progression decor. Idle behaviours: rest, stretch, practise, maintain gear, sit by the fire,
   inspect trophies, react to taps. Discoverable interactions without label clutter. Visible upgrades.
   Light time-of-day; readable nights. Pleasant on rest days.
7. **Combat**: hero never lost beside the boss; readable boss silhouette and telegraphs; contrast; ground
   contact; clear camera; controlled spectacle; anticipation, hitstop, follow-through, knockback, dodges,
   counters, stamina, signatures, victory. Reuse ASCEND where useful. One exceptional boss first. PvP worth
   watching. Meaningful pre-battle tactics.
8. **Premium mobile UI**: character prominence, full-screen scenes, compact HUD, bottom nav, sheets,
   clear rewards, little scrolling, labelled stat bars with values, selective pixel type, 360/390/430 +
   tablet/desktop, 44 px targets, safe areas, svh/dvh, reduced motion, accessible controls, canvas gesture
   capture only where needed, menus never needlessly cover the character.
9. **Persistent Pixi architecture**: a GameCanvasProvider; one persistent Pixi app/WebGL context;
   explicit scenes (Hearth, inspection, progression, arena, replays); Studio may own its renderer.
   Idempotent init, Strict Mode safe, no duplicate canvases/loops, ticker+listener cleanup, scene resource
   ownership, shared texture tracking, correct disposal, context-loss recovery, pause when hidden.
10. **Budgets**: atlases ≤ 2048², track decoded texture memory, adaptive DPR (≈1.5–2 cap where
    appropriate), pooled particles, capped emitters, batching, lazy/pre-loading, optimised formats.
    Quality presets High / Balanced / Performance / Auto. 60 fps target, stable 30 fallback. Evidence only.
11. **Sim/render separation** (already the design): headless core, seeded, versioned, event logs, replay,
    speed, pause, skip; slow devices or backgrounding never change results.
12. **Local-first + multiplayer**: full local demo without Supabase; auto Local Demo Mode when config is
    absent, unobtrusive and labelled; versioned IndexedDB saves, migrations, idempotent rewards, offline
    sync queue, retry/conflict handling, explicit account linking and local-save migration; never overwrite
    connected data with demo data; demo stats never become competitive; server computes or validates
    attributes/XP/inventory/rewards/outcomes; workouts private; Realtime only for notifications.
13. **Artist Studio** as before (zero-code item proof, import/export, prototype vs final art distinguished).
14. **PWA**: manifest, original icons, standalone, theme colours, offline shell + gameplay assets, offline
    logging, graceful reconnection, versioned caches, safe updates, never cache authenticated API responses,
    never erase saves; test real offline behaviour.
15. **Testing**: guarded `window.__REPBOUND_TEST__` (fixtures, controlled clock, animation freeze, frame
    step, known replays; never bypasses authority). Chromium + WebKit where available. ≥ 30 Hearth↔Arena
    transitions and 20 consecutive battles; investigate leaks. Thousands of sims; 7/30/90/365-day histories.
16. **Vercel + CI/CD**: `.env.example` (public vs server-only); checks: lockfile install, asset validation,
    typecheck, lint, Vitest, sim smoke, Next build, critical Playwright; concurrency-cancelled CI, heavier
    suites at checkpoints; failed checks block release. Preview deploy only where access already exists;
    test the deployed app. No public release or spending without authorisation.
17. **Agents**: dedicated packets for character art, animation, morphology, environments, sanctuary
    interactions, combat FX, mobile UI, Pixi lifecycle, performance, persistence, Supabase security,
    offline/PWA, Artist Studio, balance, browser testing, CI/CD, independent creative review.
18. **Before/after**: keep the prototype screenshots as baselines; capture comparable game screenshots;
    ≥ 2 independent creative review cycles with reviewers who play the game.
19. **Priorities**: (1) complete training-to-battle loop, (2) personality and evolution, (3) combat,
    (4) visuals, (5) mobile performance, (6) artist, (7) multiplayer readiness, (8) deployment/verification.
