# REPBOUND

Read `AGENTS.md` first: it is the project guide (vision, architecture, constraints, run, test, deploy,
status and priorities) and applies to every coding agent, Claude included.

<!-- harness:start (managed by the harness installer; remove with install.mjs --uninstall) -->
## Harness

This repository uses the engineering harness (v0.6.0). Project state is in `.harness/state.json`;
from the repository root, read it with `node .claude/skills/go/hx.mjs status` instead of re-deriving context.
`/go` resumes the current objective; `/go <what you want>` starts one (it picks build, audit, polish,
optimise, validate, produce, review or release); `/go status` only reports. Only the main session writes `.harness/`.
Ask the operator before publishing, deploying, merging or pushing to the default branch, pull requests,
spending, external messages, destructive operations, credentials, or touching other repositories.
<!-- harness:end -->
