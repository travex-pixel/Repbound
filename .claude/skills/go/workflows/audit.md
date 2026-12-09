# AUDIT — evaluate an existing product, then implement the strongest improvements

**Frame (P1).** Take the lenses from the objective; if none are given choose at most three that matter
for this product from: correctness, UX, performance, security, accessibility, maintainability.
First criterion: "a ranked findings list exists, each finding backed by evidence". The fix criteria are
added after ranking (step 3).

**Run.**
1. **Evidence first.** Run the product's own checks (tests, build, lint) and, for a UI, look at it
   (screenshots at phone and desktop widths if a browser is available). Read-only specialists may run in
   parallel, one per lens: `hx-reviewer` (correctness), `hx-design-reviewer`, `hx-security-reviewer`.
2. **Rank.** One list, ordered by impact × confidence ÷ effort. Each finding: what, where, evidence,
   proposed change, effort (S/M/L). Drop findings with no evidence.
3. **Select.** Take the top findings that fit the budget (default: the top 3, or the operator's number).
   For each: `hx accept add "<finding fixed>" --verify "<check>"` and a task.
4. **Implement** the selected ones as BUILD-sized tasks (P5–P8).
5. **Hand over** with the fixed items and the full remaining ranked list, so nothing found is lost.
   Serious unfixed items also go in state: `hx note risk "…"`.

**Do not** rewrite working code for taste, or expand scope beyond the selected findings.
