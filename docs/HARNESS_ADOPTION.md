# Harness adoption manifest

REPBOUND is built with the Development-Harness (`/home/user/Harness`, v0.6.0, read-only reference).

## What the harness actually provides (inspected, not assumed)

| Capability | Mechanism | Status here |
|---|---|---|
| Persistent project state | `.harness/state.json` + `journal.md` written only through `hx` (`.claude/skills/go/hx.mjs`) | **Adopted.** Objective, 6 acceptance criteria, tasks T1–T16, decisions, evidence |
| Recovery / continuation | `hx status` briefing, `hx checkpoint --commit`, `hx find`, journal | **Adopted.** Checkpoint after every task; working branch pushed as backup |
| Planning + dependency order | `hx task add --deps`, `hx next` | **Adopted** |
| Specialist subagents | `.claude/agents/hx-*.md`: architect, engineer (Sonnet), qa (Sonnet), researcher (Sonnet), reviewer, design-reviewer, security-reviewer, release-manager | **Adopted.** Engineers/QA/researchers pinned to Sonnet; Haiku used for mechanical ports |
| Parallel implementation | git worktrees, file-disjoint tasks, orchestrator merges | **Adopted with an adaptation**: worktrees are created explicitly by the orchestrator under `.claude/worktrees/<name>` (branch `wt/<name>`) because this session's `worktree.baseRef` setting is not loaded (multi-repository session) |
| Concurrency limit | `limits.parallel_agents` | **Raised 3 → 5** (operator asked for 4–6) |
| Quality gates | criteria need evidence to pass; `hx done` refuses unreviewed M+/UI work; fix-attempt and review-round budgets | **Adopted** |
| Briefs | `hx brief <task>` gives criteria, constraints, quality bars, rules | **Adopted**: every engineer prompt starts from its brief |
| Guard hook | PreToolUse guard on push/publish/deploy/destructive commands | **Not active in this session** (several repositories attached, so project hooks are not loaded). Adaptation: `hx vet '<command>'` before any push, delete or publish |
| Quality bars | browser-game profile + three REPBOUND bars | **Adopted** (`.harness/config.json`) |
| Live eval (`eval/run.sh`) | real `claude -p` sessions | Not used (not needed for a product build) |

## Project-specific adaptations

- Shared contracts (`src/core/types.ts`, `docs/ARCHITECTURE.md`, `docs/GAME_DESIGN.md`, `docs/RENDERING.md`)
  are orchestrator-owned and committed **before** parallel work starts, so worktrees branch from them.
- Each engineer owns an explicit set of paths; `src/core/types.ts` changes go through the orchestrator.
- Reference-repository integrity is a scripted check (`scripts/check-refs.sh`), run at each milestone.
- Independent reviewers and QA agents get criteria and diff scope, never the implementer's account.

## Delegation strategy

Opus (orchestrator): contracts, decisions, integration, merges, final review of consequential work.
Sonnet `hx-engineer`: one bounded packet each, in its own worktree, with tests. Sonnet `hx-researcher`:
read-only audits. Haiku: mechanical ports and repetitive work. Fresh reviewers (`hx-reviewer`,
`hx-design-reviewer`, `hx-security-reviewer`, `hx-qa`) for verification waves.

## Evidence of effectiveness

Recorded as it happens in `docs/HARNESS_EVIDENCE.md` (delegated tasks and outcomes, reuse, defects found
independently, regressions prevented, gates passed, checkpoints). No time or cost savings are claimed.
