# Defect register

P0 security / data corruption / app failure · P1 broken primary journey or severe usability ·
P2 important, non-blocking · P3 minor. No P0/P1 is closed without a verifying test or screenshot.

| ID | Sev | Found by | What | Status | Evidence |
|---|---|---|---|---|---|
| D-001 | P2 | orchestrator integration check (demo histories run through the engine) | Demo histories used 5 exercise ids absent from the catalogue, so the engine could not derive body regions | Fixed 2cc317e | `tests/unit/demo.test.ts` "every exerciseId exists in EXERCISES" |
| D-002 | P1 | Forge sequencing test (`tests/unit/sequence.test.ts`) | First workouts showed **no** attribute gains: the rating floor of 3 clamped a first session's ~2.7 rating, so the core reward moment looked empty | Fixed a27fee1 (floor is now a base: 3 + 97·x/(x+K)) | sequence test "first workout … attribute" passes |
| D-003 | P2 | orchestrator integration check | "Advanced hybrid" demo derives as pure Iron (Ironclad Titan) | Assigned T12 (balance lab) | — |
| D-004 | P2 | T3 engineer's pacing measurement | Pacing faster than design: beginner Forged day 67 / Ascendant day 219; athlete Ascendant day 95 | Assigned T12 | — |
