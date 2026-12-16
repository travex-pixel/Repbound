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
| D-013 | P0 | security review (T15) | Demo workouts could become authoritative: export a demo hero, import it as the player, link and upload; the server accepted `source.kind: 'demo'` and relabelled it 'manual' | Fixed: the server refuses any non-manual source; the client never queues demo-sourced workouts; importing into a real slot drops demo workouts and says so | `tests/unit/save.test.ts` "a demo save imported into the player slot…"; `tests/unit/supabase-sync.test.ts` "never queues demonstration workouts", "refuses any workout that is not self-logged" (source text; Deno runtime not run) |
| D-014 | P1 | security review (T15) | The outbox was shared across accounts: after A signed out and B signed in on the same device, A's queued workouts drained with B's token | Fixed: ops carry the account id; a drain sends only the signed-in account's ops, and only while this device is linked to it | `tests/unit/supabase-sync.test.ts` "a second account on the same device never sends the first account's queued ops" |
| D-015 | P1 | security review (T15) | A failed account lookup read as "empty account", which offered to upload into an account that has progress | Fixed: no link plan is shown unless both lookups succeed | code review of `src/ui/settings/useAccount.ts` (no unit harness for the hook; not exercised against a live Supabase) |
| D-016 | P2 | security review (T15) | submit-workouts has no rate, volume or backdating limit (a scripted client can bank years of capped training) | Partly fixed (database side only). Migration 0002 adds `rate_take` (atomic one-statement counter) and `submit_workout_rows` (daily quota, total cap, backdating window, enforced under a per-account lock). NOT done: the `submit-workouts` and `resolve-challenge` edge functions do not yet call them, so the live functions still use the old checks; constants and README text are not written. Open until the functions are wired | `tests/unit/hardening-sql.test.ts` "rate_take", "submit_workout_rows" (PGlite is single-connection, so true parallelism is not exercised; atomicity rests on the single-statement upsert and the advisory lock). Residual risk: self-reported data cannot be verified |
| D-017 | P2 | security review (T15) | Edits and deletes are never sent; rejected ops are not shown; the server never returns 409 | Partly fixed (database side only). `edit_workout_row` and `delete_workout_row` apply only on a matching stored version, return `conflict` otherwise, and recognise replays. NOT done: the client does not queue edit/delete ops, the edge function does not call them, the 409 mapping already exists in `errors.ts` but nothing triggers it, and Settings does not list rejected or conflicted ops. Open | `tests/unit/hardening-sql.test.ts` "edit and delete with versions" |
| D-018 | P2 | save review | Simultaneous tabs could overwrite the player and outbox | One document now owns the Web Lock. Athlete requires ownership and Classic offers an explicit temporary mode when unavailable. | Chromium · `tests/e2e/device-writer.spec.ts`. Installed PWA plus tab on a real device NOT VERIFIED. |
| D-019 | P3 | security review (T15) | A blocked requester can delete the block row and request again; `are_friends(a,b)` answers for any pair; `hero_config` is not validated on the server | Partly fixed. Fixed in SQL: only the addressee deletes a blocked row; `add_friend_by_code` is rate limited (30/hour, every call counted; unknown code now returns NULL instead of raising); `are_friends(a,b)` revoked from authenticated and policies use `are_friends_with_me`; `incoming_friend_requests()` names the requester; `hero_config` is shape-checked by CHECK. `sanitizeHeroConfig` (shared core, exported via `server.ts`) exists. NOT done: the edge functions do not call `sanitizeHeroConfig` yet, `_shared/core.js` not regenerated, and the Friends UI still shows 'A friend request is waiting' without the name | `tests/unit/hardening-sql.test.ts` "friends", "hero_config shape"; `tests/unit/rls.test.ts` |
| D-020 | P3 | security review | Security headers, edge CORS, test hooks, dependencies and CI | Partial. Test builds reject remote Supabase and deployed Vercel environments. Other hardening remains open. | `tests/unit/build-env.test.ts` |
| D-021 | P1 | handoff check, e2e journey screenshot at 390×844 | After a fight the fighters were hidden behind the results card and the lower third of the screen was empty: the scene still lifted the pair clear of a bottom results sheet, but the card had moved to the top | Fixed: the battle framing stays put after the KO, so the winner and the fallen boss show below the card | `tests/e2e/journey.spec.ts` polls the arena probe until the hero is below the card and on screen (failed with the old framing, passes now); `docs/qa/e2e-journey-10-results.png` |
| D-022 | P3 | handoff check, visual baseline diff | The battle HUD cut the boss name to "Anvilheart, the Hollow Guar…" at 390 px | Fixed: the HUD shows "Anvilheart (Dormant)"; the full name stays in the bar's label and the tooltip | `tests/unit/ui-format.test.ts` "hudName"; `tests/e2e/__screenshots__/visual.spec.ts/battle-mid.png` |
| D-023 | P3 | production-build smoke test | Immediate reload sometimes lost the last change | Writes now start after the synchronous action. Athlete waits for confirmation and offers retry and recovery on failure. | Chromium · `tests/e2e/save-at-reload.spec.ts` and `tests/e2e/athlete.spec.ts`. Browser eviction and lost devices still require an external backup. |
| D-024 | P3 | live smoke test (`npm run smoke:prod` on https://repbound.vercel.app), 390×844 | On a defeat, the hero's knocked-out pose lies partly off the left edge of the screen | Open | `docs/qa/live-defeat-390.png` |
| D-025 | P1 | owner report | Samsung Galaxy S23, Chrome, media volume up, silent from first launch | Open. Repeated unlock gestures and foreground recovery implemented, with audio diagnostics. | Fake suspended context and Chromium Settings checks pass. Browser version, audible launch and app switching on the S23 NOT VERIFIED. |
| D-026 | P2 | Athlete viewport checks | Short screens required scrolling in the Hearth and Physique view. | Fixed with adaptive stage bounds and a compact region selector. | The viewport matrix in `tests/e2e/athlete.spec.ts` checks the document and inner panel at 360×560 through desktop. Native keyboards remain NOT VERIFIED. |
| D-027 | P1 | short-screen logging | Detailed logging could push Save below the visible panel and interrupt entry with native validation. | Quick details use inline checks and paired fields. Gym has its own scroll area and visible Finish control. | `tests/e2e/athlete.spec.ts` checks short Sprint and Strength screens. Native keyboards NOT VERIFIED. |
| D-028 | P2 | training points | A saved session could show zero points without an explanation. | Show the credit reason in Journey, Mirror and the reward. No scoring change. | `tests/unit/athlete-gym.test.ts` reproduces a capped day with rounded scores 0, 0, 28, 103. |

## Verification that is blocked (not defects)

| What | Why | Status |
|---|---|---|
| WebKit / Safari journey | The WebKit browser is not installed in this environment, and installing browsers is not allowed here | `playwright.config.ts` has a webkit project; it skips with the reason. NOT VERIFIED |
| Real phones, GPU frame times, battery | No devices available | NOT VERIFIED; SwiftShader numbers in `docs/QA_E2E.md` are relative only |
| Live Supabase (auth, edge functions, PostgREST) | No project or credentials | RLS verified in PGlite (`tests/unit/rls.test.ts`); live service NOT VERIFIED |
| GitHub Actions workflows | Not run on GitHub | YAML parsed locally only |
| Vercel deploy | Done by the owner: https://repbound.vercel.app (Git integration, from 44174b6) | Live site passed `npm run smoke:prod` on 2026-12-09 in headless Chromium; real phones NOT VERIFIED |

### Athlete regression notes

- P2 · A broad athlete's walking elbow could touch the edge of the portrait after increasing
  shoulder definition. Constrained the walking hand anchor. Checked by the stride sweep in
  `tests/unit/athlete-render.test.ts`.
- P2 · Switching between quick strength splits reused the last strength duration even when it
  belonged to another split. Recall the last matching targets until the user edits the minutes.
  Covered by the sample and memory journey in `tests/e2e/athlete.spec.ts`.
- P2 · Bench press rotated a standing character over the pad, leaving the feet unsupported
  and the grips disconnected from the load. Use a side pose with planted shoes, fixed bench
  and one projected bar path for both grips. The grip and reversal tests in
  `tests/unit/athlete.test.ts` cover flat and incline.
- P1 · With saved sessions, Home and Train could exceed the available height on phones
  between the earlier viewport tests. At 412 × 750 the overflow measured 12 and 10 CSS
  pixels respectively. At 393 × 724 empty Favourites moved the filter bar by 176 pixels.
  Budget the remaining space for the scene and activity grid. The returning-athlete test
  in `tests/e2e/athlete.spec.ts` checks the filter position and scroll extents.
- P2 · Small collection previews inherited the Home label width and broke short
  words across lines at 360 px. Scope the label alignment inside the dialog
  and keep its two tabs in the same place. The monthly book flow in
  `tests/e2e/athlete.spec.ts` checks for overflow and tab movement at 360 × 560.
- P2 · At maximum height the headphone band touched the edge of the sprite.
  Inset its top edge. The Chromium portrait test checks all four kits on
  both frames at three starting builds.
- P1 · The first scoring round could show a save warning and block Exit.
  The high score was queued after the outfit write had already flushed.
  Queue both before confirming. The Athlete tests now play a scoring round
  from both Home and Shop and round-trip the earned kit in a backup.
- P2 · Adding the soundtrack selector left 13 px of scroll at 360 × 560.
  Reduce spacing between closed settings groups on short displays. Keep
  the existing tap targets and allow expanded groups to scroll.

### Athlete impact and input fixes

- The finish, region history and weekly summary could attribute work to a capped region and miss
  legitimate regional work when the score limit was reached. Derive all three from the actual
  capped region ledger. Verify a mixed split, duplicates, a short session and late-week training.
- The timing meter kept moving between press and release. Latch its displayed value on contact,
  cancel on pointer exit, and retain the marker through the shot. Preserve untimed keyboard play.
- The example previously required an extra tap before the athletes matched, and its frame choice
  was lost on creation. Start with a matched comparison and carry over only the initial appearance.
- The range remounted at zero when the next basketball attempt opened. Keep one thumb
  through flight, resume in the same direction, and preserve manual aim until the player
  adjusts it. Touch regression covers a centre tap, mode change and cancelled contact.
- Relaxed wrists could show gaps and upper-body development produced abrupt shoulder
  contours. Overlap the cuff and knuckles, soften the taper and check both frames at
  the starting, upper, lower and mixed training examples.
- The pickleball scoreboard wrapped mid-word on short screens. Use stacked
  labels at short heights and separate the retry action from live court taps.
  Cover a return, missed bounce, retry, reload and practice on a 360 × 560 screen.
- The walking ankles used the same phase for their lift, and flexing ended in
  rectangular fists. Alternate stance and swing, taper limbs in their local axes
  and keep the grip and sneaker attached to the moving hand and ankle.
- Long hair covered the front of the neck in the creator. Split the front locks
  at the jaw and reserve the full hair panel for rear views.
- Keep the fitting preview anchored when switching to the outfit rail. Give the
  selected outfit an explicit accessible name so its checkmark cannot change
  the button name. Exercise selection, undo and reload on a compact viewport.
- The 2026 medal catalogue squeezed nine rows into the dialog height on mobile.
  Use content-sized tracks with internal scrolling. The Athlete browser test
  checks tile clipping and shelf recovery from a backup.
- A comparison based only on the last session missed days off before the
  30-day checkpoint. Evaluate the actual date. Reserve space for Compare
  above mobile navigation and test at four viewport sizes.
- A timing cue can change between pressing and releasing a touch control.
  Hurdles uses the displayed frame on pointer down for both jump controls.
  Verify both edges of the pad, repeated taps in flight, misses and practice
  without adding anything to the training journal.
- A score alone cannot recreate the player's jumps. Validate the hurdle
  trace against both the saved score and each timing window, and omit the
  ghost on malformed data. Check that a retry keeps the previous race as its
  opponent even as the player sets a new record.

### Athlete · Lakeside living
- The old camp repeated a fixed sequence and could leave an action tied to
  a removed prop. Restart the scene when its layout changes, skip the last
  ambient destination and use the chosen furniture for the next interaction.
- Repeated inputs must not reset elapsed time between flight frames.
  Apply lift independently of the simulation clock and cap long background gaps.

### Athlete note round-trip
- A 1,000 character Gym session note was accepted, then reopened with 500
  characters. Keep the save, editor and restore limits aligned at 2,000.
  Verify a backup after reloading and retry rejected writes with the same
  identity. Text truncated by older builds cannot be reconstructed.
- In shared heats, rendering every runner on every controller increased
  feedback delay. Keep the field on the spectator view and show the local
  lane in larger races. Derive the final result from the server clock.

- A stripped equipment suffix can turn a machine press into a barbell PR.
  Use equipment-aware Hevy matches and require an explicit choice for
  unknown lifts. Recheck the imported key after restoring a backup.

- Copy Text previously left both dumbbell presses unmatched and displayed
  every movement picker. Resolve the equipment-specific names separately
  from barbell records and expand only unrecognised lifts by default.

- A full-width outfit title intercepted taps on the comparison switch during
  testing. Stack the switch below Rear and exercise both states at 360 × 560.
  Offset the Home hoop when the fir is equipped to keep its star clear of
  the net. Basketball still uses its original court coordinates.
- Selected pet items originally included a decorative tick in their accessible
  name. Keep the label stable and expose selection via aria-pressed so the
  same button can be used to remove an item.
- In a close-up the rim still lined up with the athlete's head during the
  tree interaction. Mount a compact hoop above the fir, move its hit target
  with it, and check that it opens the full court at the shortest viewport.

### Dink Wall waited indefinitely on reduced motion
A visible first bounce accepted a return five seconds later with either
device or app motion reduction. Practice had been selected implicitly and
its control hidden. Separate the mode from drawing, use elapsed active
milliseconds at pointer down and consume crossed events before a hit.
The timed deadline includes 7% follow-through, during which the ball still
travels. Only the explicit Practice option waits. See dink-clock.spec.ts.

### Court and bar silhouettes

The pickleball paddle used the same circular head as a strung racket and
rows used two dumbbells as plates. Give the paddle its own local silhouette,
turn basketball panels under fixed lighting, and use a continuous shaft with
collars for the front bar. Check grip and plate clearance in the guided view,
the smaller activity icons and the actual courts.

### P2 · Identical top weights hide progress between sessions

Reproduced with three sets at 70 kg. Moving from 8/8/7 to 8/8/8 showed one
extra rep at completion, but Records still only showed kg. Compare total
reps at 70 kg in Records and from the next guided set. Expect 23 then 24
after a confirmed save, including on retry. Covered by guided.spec.ts and
recordSeries.test.ts.

### P3 · Train can briefly overflow after resizing

On the 1280 × 800 to 360 × 560 transition, Chromium occasionally kept the
large screen's tile sizes for a frame. The grid needed 307 px inside 235 px
and pushed the scroll height 15 px above the viewport. Let rows take their
share of the available height with a 44 px floor and allow the icons to
shrink inside them. Exercise both empty and returning Train states.

### P3 · Weekly goal selector wrapped at 390 px

On Chromium the native dialog width limit left 318 px of content at a
390 px viewport. The seven day buttons needed 320 px including gaps. The
dialog now uses its own viewport-relative width and limit. Check all seven
touch targets at 360, 390 and 430 px with tests/e2e/goals.spec.ts.
