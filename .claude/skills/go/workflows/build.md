# BUILD — deliver a new feature or fix

**Frame (P1).** Acceptance always includes: (a) the new behaviour, proven by at least one new automated
test where the project has a test runner; (b) the existing suite still passes; (c) lint/typecheck/build
pass if the project has them. Add the project's quality bars from the status when the feature touches them.

**Run.** P2 → P9 as written. Notes specific to BUILD:
- Write or update the test for a behaviour in the same task as the behaviour, not at the end.
- If the baseline suite is already failing, record which tests (`hx note risk …`) and do not count them
  against this objective; do not "fix" them by weakening assertions.
- User-facing change → update the README/docs line that describes it. No new documents unless asked.
- New dependency → it is a decision: record why, and it triggers `hx-security-reviewer`.

**Done when** every criterion is `pass` with evidence, review findings of blocker/major severity are
closed, and the work is committed (and pushed where the environment allows).
