# REVIEW — independently challenge completed work against its acceptance criteria

**Scope.** Default: the current objective's diff (`git diff <base>...HEAD`). Or what the operator named:
a branch, commit range or pull request. If the work was not done under the harness there are no recorded
criteria: derive them from the task description, PR text or commit messages and label them INFERRED.
For a standalone review of work with no active objective: `hx objective "Review <what>" --workflow review`
and one criterion, "findings reported with evidence", which you pass when the report is delivered.

**Run.**
1. `hx review round`.
2. Spawn `hx-reviewer` with `hx brief review` plus the scope. Do not summarise the implementation for
   it and do not tell it what you think is fine. Add `hx-security-reviewer` or `hx-design-reviewer`
   only when their trigger is present (see P3). Reviewers run in parallel; they are read-only.
3. Reviewers must **reproduce, not read along**: run the tests themselves, exercise edge cases, try to
   make each criterion fail.
4. Check each finding before recording it: can you see the cited line or reproduce the failure? Discard
   what you cannot confirm (say how many). Record the rest: `hx review add … --sev … --where …`.
5. **Report**, most severe first, each with evidence and a one-line fix direction. State what was not
   covered.

**This workflow reports; it does not fix** unless the operator asked for "review and fix".
Recorded blocker and major findings become the NEXT action, so a bare `/go` picks the fixes up.
