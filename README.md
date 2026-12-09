# REPBOUND

*Every rep shapes your legend.* Play it: **https://repbound.vercel.app**

A mobile-first fantasy RPG where real-world workouts forge a living hero. You log a session; the Forge
turns it into experience, attributes, gear and a body that changes with how you train. Your hero lives
in a sanctuary that grows from a campfire to a champion's keep, and fights the boss Anvilheart and
clearly labelled practice rivals in seeded, replayable auto-battles.

Local-first: it works with no account and keeps everything on the device (IndexedDB). Supabase
multiplayer is optional and off unless configured.

**Continuing development?** Read [`AGENTS.md`](AGENTS.md) first: vision, architecture, constraints,
how to run, test and deploy, and what is done, partial and planned.

## Quick start

Node 20.9 to 24 (`engines` in `package.json`; Vercel builds on 24).

```bash
npm ci
npm run dev            # http://localhost:3000 — development build, test hooks on
```

Production build, as players get it (service worker on, test hooks off):

```bash
npm run build && npm start
```

## Commands

| Command | What it does |
|---|---|
| `npm run verify` | typecheck, lint, unit tests, asset validation and production build (the release gate) |
| `npm test` | Vitest unit suites (progression, combat, saves, RLS in PGlite, rig silhouettes in headless Chromium, …) |
| `npm run test:e2e` | Playwright: journey, viewports, stress, visual, reduced motion, PWA, Studio (builds first) |
| `npm run test:e2e:critical` | only the `@critical` specs (what CI runs on pull requests) |
| `npm run validate:assets` | checks everything under `public/assets` (artist items and body-part overrides) |
| `npm run new:item` | scaffolds a new equipment item folder for an artist |
| `npm run simulate:balance` | the balance lab: headless training profiles and seeded duels |

## Where things are

```
app/            Next.js App Router: page, Artist Studio (/artist-preview), dev labs, service worker, offline page
src/core/       game rules — pure, deterministic, versioned (progression, combat, items, saves, social)
src/state/      game store, IndexedDB storage, outbox, boot
src/render/     rig, environments, boss, and the Pixi scenes that compose them (one WebGL context)
src/ui/         the DOM interface over the canvas
src/net/        optional Supabase backend, account linking and sync
public/assets/  artist-owned files: equipment items and body-part PNGs (no code needed)
supabase/       database migration (RLS) and edge functions
tests/          unit/ (Vitest) and e2e/ (Playwright)
```

## Documentation

- Start here: `AGENTS.md` (handoff guide for any coding agent or new developer)
- Design: `docs/GAME_DESIGN.md`, `docs/MISSION.md`, `docs/DIRECTIVE_2.md`
- Look and feel: `docs/ART_BIBLE.md`, `docs/ART_DIRECTION.md`, `docs/RENDERING.md`
- Artists: `docs/ARTIST_GUIDE.md` and the Studio at `/artist-preview`
- Engineering: `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/MULTIPLAYER.md`, `docs/DEPLOYMENT.md`
- Quality: `docs/PLAYTEST_GUIDE.md`, `docs/QA_E2E.md`, `docs/DEFECTS.md`, `docs/qa/` (screenshots)
- Provenance: `docs/ASCEND_REUSE_AUDIT.md`, `docs/REFERENCE_REPOS.md`, `docs/HARNESS_ADOPTION.md`,
  `docs/HARNESS_EVIDENCE.md`

## What is verified and what is not

Verified in this environment (commands and evidence in `docs/HARNESS_EVIDENCE.md` and `.harness/`):
clean-clone `npm ci && npm run verify`; the first-two-minutes journey and the stress, visual and
reduced-motion suites in headless Chromium; RLS against the real migration in PGlite; the live Vercel site
with `npm run smoke:prod`.

Not verified here: Safari/WebKit (browser not installed), real phones and GPU frame rates, a live Supabase
project, and GitHub Actions runs. `docs/DEFECTS.md` lists these as blocked
verification.

Feature status (completed, partial, planned) and the ordered priorities are in `AGENTS.md` §9–10.

## Credits

Original game, art and code. Fonts: Cinzel, Alegreya Sans and Pixelify Sans (SIL Open Font Licence 1.1).
Some engine feel and synthesis ideas are adapted, with the owner's direction, from the ASCEND project
(`docs/ASCEND_REUSE_AUDIT.md`).
