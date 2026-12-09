# RELEASE — prepare a verified release, without publishing it

Nothing in this workflow publishes, deploys, tags-and-pushes, merges or opens a pull request. It ends
with a verified release candidate and the exact commands for the operator.

**Frame (P1).** Acceptance: every project check passes on the exact release commit from a clean
checkout; release notes exist; the version is consistent wherever the project records it; nothing was
published.

**Run.**
1. **Scope.** Last release: `git describe --tags --abbrev=0` (or the project's changelog). List what
   changed since, in user terms.
2. **Version and notes first.** Propose the bump (semver: breaking / feature / fix) and apply it only
   where the project already keeps a version. Draft the release notes or CHANGELOG entry from the
   commits: what changed for users, migrations, new environment variable *names*, known issues.
   Commit both to the working branch. That commit is the release candidate.
3. **Clean verification of that commit.** The checks must run on a clean checkout of the release
   candidate, not your working tree: `git worktree add --detach <temp-dir> <sha>` (or
   `hx-release-manager` told to verify that sha and change nothing). Install, then every command in the
   status (lint, typecheck, test, build, e2e). Record the sha in the evidence. If you only ran them in
   the working tree, or on an earlier commit, the criterion is not met: record what you actually ran
   and leave "clean checkout" unverified. Remove the temporary worktree afterwards.
4. **Risk check.** Open review findings, unverified criteria, failing or skipped tests, rollback path.
5. **Stop.** Hand over: the release commit, the evidence, and the exact commands that would publish it
   (tag, push, merge, deploy), **not run**.

If the operator asked for a publishing step up front, or approves one afterwards: finish the verification
first, tell them what is about to happen, `hx approve "<their words>"`,
run exactly that step, and expect the permission prompt from the guard.
