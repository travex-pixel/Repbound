# REPBOUND — mission (condensed from the operator's brief of 2026-12-09)

> Historical Classic reference. For current Athlete scope and navigation, see [AGENTS.md](../AGENTS.md).

> Condensed by the orchestrator so a new session can resume without the conversation. Where this
> file and the operator's later words disagree, the operator wins. Concept boards: `docs/concept/`.

**Premise.** "Every rep shapes your legend." A standalone fantasy RPG where real-world workouts forge a
living, evolving hero. RuneScape × Tamagotchi × Strava. An actual game, not a fitness dashboard.
For a private group of 5–10 friends first; a human artist will contribute art; it is also the flagship
demonstration of the Harness; a foundation for a possible commercial indie game.

**Loop.** Train → Log → Forge → Evolve → Battle → Return. Logging is fast; reward animations skippable;
big reveals only at milestones. Rest never destroys earned progress; no streak shaming.

**Must have (definition of done, abridged).**
- Living animated hero in an atmospheric sanctuary (Hearth) with a few convincing idle behaviours,
  vitality/rest/dormant states (reversible, never punitive), ≥2 sanctuary progression states.
- Manual workout logger: resistance (sets/reps/load), run/walk, cycle, swim, bodyweight, racket,
  general sport, mobility/recovery; templates, quick log, repeat last, edit, delete, metric units.
  `WorkoutSourceAdapter` interface for future Health/Strava sources (not implemented).
- Pure deterministic versioned progression: attributes Power, Fortitude, Agility, Endurance, Dexterity,
  Mastery; bounded functions, relative effort, consistency, diminishing returns; idempotent rewards,
  duplicate protection, daily/weekly limits, anti-trivial-spam, transparent recompute on edit/delete,
  manual vs verified distinction; no reward for unsafe volume.
- Character evolution (signature feature): modular layered rig, recognisable face/hair, bounded
  morphology (upper vs lower body), posture; families IRON (ember/bronze/dark steel), GALE
  (teal/silver/flowing), FLOW (ivory/gold/violet); hybrids; 4 stages Novice → Trained → Forged →
  Ascendant; titles and signature abilities from behaviour; ≥3 demo paths; obvious at phone size.
- Combat: cinematic async auto-battler; pre-fight loadout (equipment, abilities, tactics); wind-up,
  telegraphs, hitstop, impacts, hit reactions, dodges, counters, crits, stamina, signatures, victory/
  defeat; sim separate from render, seeded, versioned, event log, replay; 20–45 s; speed + skip.
- One excellent boss: distinctive silhouette, multiple readable patterns, phases, defeat sequence,
  meaningful equipment reward.
- Friends: inspect, compare, friendly duels (actual power) and balanced duels (normalised); simulated
  opponents clearly labelled; replays; W/L. Real multiplayer only with credentials — otherwise
  backend contracts, schema, migrations, RLS policies and exact setup steps. Never present simulated
  as live. Never expose raw workout history to friends by default.
- Mobile-first: Home (sanctuary) · Train · Arena · Friends. First two minutes: meet hero, premise,
  log sample workout, reward sequence, equip, first battle. Play before account creation.
  Seeded demo profiles: Day-1 beginner, Week-2 Iron, developed Gale, developed Flow, advanced hybrid;
  demo clearly separated from real data.
- Artist Studio at `/artist-preview`: morphology sliders, equipment layer swaps, stages, animations
  (idle/move/attack/hit/dodge/victory), skeleton/anchor overlay, speed, backgrounds, VFX, temporary
  local sprite import, manifest export; never modifies production assets or saves.
  `npm run validate:assets`; templates; `docs/ARTIST_GUIDE.md`; ≥1 placeholder item added purely
  through the pipeline and verified on the animated hero without gameplay code changes.
- Balance lab: `npm run simulate:balance`; training profiles over 7/30/90/365 days; thousands of
  combat sims; documented tolerances; tuned from findings; report.
- Performance and accessibility: 360×800, 390×844, 430×932, tablet, desktop; Chromium (+ WebKit if
  available); DPR caps, pooling, pause when hidden, disposal, reduced motion, touch targets, audio controls.
- Independent browser playtesting by fresh agents with screenshots, scored 1–10 with evidence; defect
  register P0–P3; no silent P0/P1.
- Docs: ASCEND reuse audit, harness adoption manifest, architecture decisions, balance report, QA
  evidence, performance findings, artist guide, playtest guide, recovery state. Final executive report.

**Boundaries.** Harness and Stickman (ASCEND) are READ-ONLY: never modify; record SHAs; verify
unchanged at milestones; no build/runtime dependency on their directories; keep attribution.
No public deploy, purchases or paid API calls without authorisation. No force-push. Normal play needs
no AI or external service. Original art only (concept boards are references, never cropped into the game).

**Scope discipline.** Not now: open world, real-time netcode, guilds, chat, big narrative, crypto,
pay-to-win, ads, wearables, native apps, AI chatbots, hundreds of items.
Pillars: Training. Evolution. Combat. Friendship.

**Agents.** Opus as director; Sonnet engineers/QA extensively; lighter agents for routine work;
4–6 concurrent where safe; bounded packets with file ownership, acceptance criteria and independent
reviewers. Never fabricate parallelism, test counts, screenshots or measurements.
