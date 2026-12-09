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

## Independent findings that changed the plan

- The render audit corrected the orchestrator's assumption that ASCEND's synth was live Web Audio: it renders
  PCM offline and plays through Howler. D6 (play via AudioBuffer, drop Howler) follows from that.
- The sim audit established ASCEND has no replay log or sim version, so replay had to be designed in (D4).
- ASCEND has no LICENSE file: reuse is recorded as owner-directed (D7) with source headers.

## Checkpoints

See `.harness/journal.md` and `git log`.
