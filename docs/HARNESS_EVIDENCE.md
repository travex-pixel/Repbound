# Harness evidence log

What the harness and its agents actually did on REPBOUND. Facts only; each line names its evidence.

## Delegated work packets

| # | Packet | Agent (model) | Isolation | Outcome | Evidence |
|---|---|---|---|---|---|
| 1 | ASCEND audit: render/anim/VFX/audio | hx-researcher (Sonnet) | read-only | Done: Canvas2D recommended; 11 feel behaviours portable as maths; synth is offline PCM (corrected the brief) | report → docs/ASCEND_REUSE_AUDIT.md |
| 2 | ASCEND audit: sim/combat/save/tests | hx-researcher (Sonnet) | read-only | Done: port RNG/damage, adapt events/telegraphs/boss/forecast/saves, rebuild World.ts | report → docs/ASCEND_REUSE_AUDIT.md |
| 3 | Art prototype C (anime adventure) | hx-engineer (Sonnet) | prototypes/c only | Done: 327-line canvas prototype, self-scored 5–6.5/10 with named weaknesses | prototypes/c/shot-390.png |

## Independent findings that changed the plan

- The render audit corrected the orchestrator's assumption that ASCEND's synth was live Web Audio: it renders
  PCM offline and plays through Howler. D6 (play via AudioBuffer, drop Howler) follows from that.
- The sim audit established ASCEND has no replay log or sim version, so replay had to be designed in (D4).
- ASCEND has no LICENSE file: reuse is recorded as owner-directed (D7) with source headers.

## Checkpoints

See `.harness/journal.md` and `git log`.
