# RESUME — restore an interrupted project

The status block above is the recorded state. Your job is to reconcile it with reality and keep going.

0. **An "UNADOPTED REQUEST" appears in the status** → the operator asked for it and it is not yet in
   state. With no active objective, it is the objective they asked for: route 6, piping its text in with
   `hx request --stdin` if it is from an earlier turn. With one active, it is route 4 or 5 as the
   SKILL says: never start it without asking.
1. **No active objective on this branch** → a new session often starts on a new branch, so look before
   concluding there is nothing: `hx find`. If it reports an objective ACTIVE on another branch, tell the
   operator in one line and ask once (AskUserQuestion): continue it here (`git merge <that branch>`, then
   `hx status`) · leave it. If nothing is found, show the workflows they can start (`/go build …`,
   `audit`, `polish`, `optimise`, `validate`, `produce`, `review`, `release`), any parked objectives
   (`hx unpark`) and the last journal heading (`grep '^## ' .harness/journal.md | tail -3`). Stop there.
2. **Reconcile.** Read the Git lines in the status.
   - *"branch is now … a normal continuation"*: nothing to do. Sessions get new branch names; the work is
     in this history.
   - *"BRANCH CHANGED"*: the recorded work is not in this history. Confirm with the operator before editing.
   - *Uncommitted changes*: look (`git status --short`, `git diff --stat`). If they belong to the task
     marked `doing`, they are the interrupted work: continue it. If you cannot tell whose they are, do
     not edit or discard them: ask.
   - *Commits since the checkpoint*: read their subjects; update task status to match what is really
     there (`hx task done <id> --note "found committed in <sha>"`).
   - *`state.json` has merge conflict markers*: `hx resolve`, then `git commit`. One objective on both
     sides is merged field by field; two different ones: it keeps the live one and parks the other in full.
3. **Ground truth.** Run the project's test command once. Trust that over any recorded "pass".
4. If the status shows NEEDS OPERATOR, put that question to the operator now. If NEXT says a plan is
   waiting for the operator's go-ahead, this `/go` is the go-ahead: start the first ready task.
5. **Tell the operator in 5 lines or fewer**: objective, what is done, what you are doing next. Then
   continue the objective's workflow from NEXT (read `workflows/<workflow>.md`) without waiting, unless
   you are blocked.

**Do not** re-plan from scratch, redo tasks marked done, re-research recorded decisions, or retry
anything listed under "Tried and failed" the same way.

**State missing or invalid** → `hx check` says what is wrong. Repair it from `git log`, the journal and
CLAUDE.md; tell the operator what you reconstructed and what you could not.
