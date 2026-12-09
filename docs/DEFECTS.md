# Defect register

P0 security / data corruption / app failure · P1 broken primary journey or severe usability ·
P2 important, non-blocking · P3 minor. No P0/P1 is closed without a verifying test or screenshot.

| ID | Sev | Found by | What | Status | Evidence |
|---|---|---|---|---|---|
| D-001 | P2 | orchestrator integration check (demo histories run through the engine) | Demo histories used 5 exercise ids absent from the catalogue, so the engine could not derive body regions | Fixed 2cc317e | `tests/unit/demo.test.ts` "every exerciseId exists in EXERCISES" |
| D-002 | P1 | Forge sequencing test (`tests/unit/sequence.test.ts`) | First workouts showed **no** attribute gains: the rating floor of 3 clamped a first session's ~2.7 rating, so the core reward moment looked empty | Fixed a27fee1 (floor is now a base: 3 + 97·x/(x+K)) | sequence test "first workout … attribute" passes |
| D-003 | P2 | orchestrator integration check | "Advanced hybrid" demo derives as pure Iron (Ironclad Titan) | Assigned T12 (balance lab) | — |
| D-004 | P2 | T3 engineer's pacing measurement | Pacing faster than design: beginner Forged day 67 / Ascendant day 219; athlete Ascendant day 95 | Assigned T12 | — |
| D-005 | P1 | orchestrator, playing the build in Chromium | Battle results appeared the moment a fight started: React Strict Mode re-sent the same battle request and the director finished the "superseded" battle | Fixed 4d0a2b5 (an identical battle/forge request is a no-op) | `tests/e2e/journey.spec.ts` fights to results by playback; `docs/qa/e2e-journey-*.png` |
| D-006 | P1 | orchestrator, battle screenshots | The hero was lost behind the much larger boss | Fixed 4d0a2b5 (hero drawn in front, body standoff, 1 px warm halo) | `docs/qa/battle-hero-separation.png` |
| D-007 | P2 | orchestrator, onboarding screenshots | Character creation hid the hero behind the sheet; the Forge hero was tiny | Fixed 0bdb782 (integer 2× close-up, hero framed above the sheet, dimmer behind the hero) | `docs/qa/ui-02-look-390.png`, `ui-06-forge-390.png` |
| D-008 | P2 | orchestrator, results screenshot | Result numbers were hard to read: Pixelify Sans made "2" read as an S at 22 px | Fixed 966a27d (Cinzel lining tabular figures) | before: `docs/qa/ui-11-results-390.png`; after: checked by eye in a Chromium screenshot (no visual test covers the results panel yet) |
| D-009 | P3 | T14 QA (`viewports.spec.ts`) | Two controls under 44×44 CSS px: demo banner Exit (49×36) and the dock drag handle (358×24); the handle had no keyboard access | Fixed (commit 'fix(ui): 44 px targets…': both 44 px; handle focusable, Enter/Space) | `viewports.spec.ts` "every control is at least 44x44" now a normal test |
| D-010 | P2 | orchestrator review of ARTIST_GUIDE | `characters/hero/parts.json` overrides were validated but never drawn by the rig | Fixed ea65eb4 | `tests/unit/render.rig.test.ts` "a PNG for body:chest replaces the painted chest" (Chromium) |
| D-011 | P3 | orchestrator | Several dependency ranges were not pinned (`^`/`~`), against the directive | Fixed 966a27d | `grep '"\^' package.json` → none |
| D-012 | P2 | orchestrator, arena screenshot at 360×800 | Docked tabs (Arena, Friends, Train prepare): the fighters' feet stood under the dock, because the floor was framed at 47% of the height while the dock's top edge is at ~46% | Fixed (commit 'fix(ui): 44 px targets…'): the floor is computed from the dock's CSS geometry and the measured safe-area inset, 14 px above the dock | `tests/unit/framing.test.ts` (5 viewports × 2 insets); `docs/qa/e2e-viewport-360x800-arena.png` |

## Verification that is blocked (not defects)

| What | Why | Status |
|---|---|---|
| WebKit / Safari journey | The WebKit browser is not installed in this environment, and installing browsers is not allowed here | `playwright.config.ts` has a webkit project; it skips with the reason. NOT VERIFIED |
| Real phones, GPU frame times, battery | No devices available | NOT VERIFIED; SwiftShader numbers in `docs/QA_E2E.md` are relative only |
| Live Supabase (auth, edge functions, PostgREST) | No project or credentials | RLS verified in PGlite (`tests/unit/rls.test.ts`); live service NOT VERIFIED |
| GitHub Actions workflows | Not run on GitHub | YAML parsed locally only |
| Vercel preview deploy | No authorised access | Not deployed; `docs/DEPLOYMENT.md` has the steps |
