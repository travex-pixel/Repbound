# Release quality review

**The default branch passes the deterministic game checks. The current evidence does not clear a multiplayer launch or a phone-quality release sign-off.** A first-run example can become a real workout. Chrome on the owner's Galaxy S23 is silent from launch. The full local Chromium run on the default build ended with twelve failures. Each feature PR below requires owner review and merge before it changes production.

## Default build tested

Reviewed `336edb6`, Node 24.22.3 and Debian Chromium 156.0.8078.79. The production-mode test server ran locally with the e2e hooks compiled in. The test-hook build is deliberately separate from a player build. These results were recorded on 9 December 2026.

| Check | Observed result |
| --- | --- |
| Fresh install | In a new directory populated by `git archive 336edb6`, `npm ci` installed 481 packages using the environment's npm cache. npm warned about a deprecated ESLint version and packages with uncovered install scripts. |
| Default baseline | Typecheck, lint, 592/592 unit tests and the production build passed. |
| Full Chromium e2e | 10/22 passed. Twelve specs failed their final empty-console assertion on requests for `/favicon.ico` returning HTTP 404. Affected groups were first-run journey, reduced motion (2), stress (2), viewport checks (5), arena and battle snapshots (2). Treat the suite as red until it passes on the same candidate. T83 tracks the favicon. |
| Offline shell | Independently repeated `pwa.spec.ts` on the local default production-mode build. Chromium reopened the shell offline after one online visit (1/1, 19.0 s). Installing and updating the PWA on a physical phone is unverified. |
| Persistence, account isolation and storage policies | 86/86 checks across seven suites for saves, demo profiles, SQL hardening, row-level security, account linking, sync and vitality. The separate persistence suite passed 9/9. SQL policy cases used PGlite; these runs did not exercise a hosted account or Deno edge runtime. |
| Balance and art assets | `npm run simulate:balance -- --smoke` passed 12/12 invariants on two deterministic runs. `npm run validate:assets` passed for the one registered item and one PNG. |
| Production smoke | `npm run smoke:prod -- https://repbound.vercel.app` failed at navigation with ERR_CERT_AUTHORITY_INVALID in this Cloud environment. This differs from a previous successful smoke recorded in the defect register. Production interactions are NOT VERIFIED by the fresh run. |
| Hosting and CI | The ordinary PR job installs dependencies and Chromium, checks types/lint/rules/build and runs critical e2e. A passing PR job does not establish a green full browser sweep. On the WebKit workflow PR, the hosted full balance job passed using the same core and simulation sources as default. The subsequent split run at `d125cd5` passed the WebKit first-workout journey and the full balance lab. Its full Chromium step passed 18/22. The title differed by 1,563 pixels, Hearth by 2,045, Arena by 3,296 and the frozen battle by 887. T106 tracks inspection of the hosted expected, actual and difference images. Downloading the hosted Playwright artifact returned HTTP 403, so the differing regions and cause are unverified. The completed WebKit journey covers desktop browser automation. Physical Safari remains NOT VERIFIED. [Initial workflow](https://github.com/travex-pixel/Repbound/actions/runs/48413851581) · [Split workflow](https://github.com/travex-pixel/Repbound/actions/runs/48416352388) |

## Isolated favicon comparison

The control at `336edb6` returned HTTP 404 for `/favicon.ico`. A copy of that production-mode build with only the icon from `0e69f52` returned HTTP 200 with type `image/x-icon`. Both servers had the same Next build ID and served byte-identical service workers. The one-worker Chromium suite on the copy passed 21/22 in 6.7 minutes. All twelve previous console failures passed, as did all four existing image comparisons. No snapshot was updated. The offline case timed out waiting 15 seconds for the service worker to control the reloaded page. An isolated repeat on the same server passed in 4.9 seconds. The timeout's cause remains unverified. [Favicon PR](https://github.com/travex-pixel/Repbound/pull/38)

## Local rehearsal with changes from PRs 1–53

A temporary checkout started at `336edb6`. It applied source, assets, tests, package and configuration changes from the frozen PR heads in number order. Overlapping source changes were reconciled locally. It excluded documentation, workflow changes and proposed visual baseline updates. The browser-suite checkout matched the rehearsal byte for byte across 317 files in the app, source, tests, public assets, scripts, Supabase files, package files and Next configuration. The four reference PNGs matched the originals on default. Later PRs and revisions fall outside this result. [Exact PR revisions](qa/release-rehearsal/pr-heads.tsv)

| Check on the rehearsed source | Observed result |
| --- | --- |
| Typecheck, lint and unit tests | `npm run typecheck`, `npm run lint` and `npm test -- --maxWorkers=1 --testTimeout=120000` passed. Vitest reported 625/625. |
| Registered art and production build | `npm run validate:assets` passed for one registered item and one PNG. `npm run build -- --webpack` built the production app with existing bundler warnings. |
| Smoke without test hooks | `npm run smoke:prod -- http://localhost:3474` passed all ten steps. It checked sharing metadata, first workout, Forge, fight, save/reload, four tabs, offline reload, static files, demo and Studio. The browser reported zero page errors, console errors or failed requests. |

The separate production-mode test build ran `npm run test:e2e -- --project=chromium --workers=1 --grep-invert "visual baseline"` and passed **41/44 in 10.5 minutes**. All 40 non-snapshot cases passed, including practice isolation, multi-tab ownership, fresh and returning journeys, Forge, sound diagnostics, offline reload, Studio, reduced motion, stress and five viewport sizes. The existing frozen-battle image matched within tolerance. Three image assertions failed against the default baselines. Inspection of each expected, actual and difference image showed:

| Snapshot | Differing pixels | Visible changes at 390×844 |
| --- | ---: | --- |
| [Title comparison](qa/release-rehearsal/title-comparison.jpg) | 2,511 | The workout premise appears above “Create my hero”. The previous action read “Begin your legend”. The bedroll and text edges also differ. |
| [Demo Hearth comparison](qa/release-rehearsal/hearth-comparison.jpg) | 6,417 | Brann wears training clothes. “Repeat last workout” takes the primary position while Hero becomes secondary. The Train glyph changes. |
| [Arena comparison](qa/release-rehearsal/arena-comparison.jpg) | 1,172 | The Dormant boss has furnace vents. The cloak, Train glyph and some text edges also differ. |

A separate repeatability check set up references outside both worktrees. It used the three inspected rehearsal images and the original frozen-battle reference. The same frozen build matched all four within tolerance in 27.0 seconds. The recorded result against the repository’s original images remains 41/44. Review the combined changes against the intended visual baselines on the actual merge candidate before accepting any new golden images. The three local differences came from this rehearsal. T106 separately tracks four hosted differences on the WebKit workflow branch.

At 390×844 the title explained how to grow the hero, the defeat panel named Anvilheart’s finishing move and suggested strength work, and the Hearth offered a direct repeat action. These captures come from the local production smoke. The owner still needs the actual merged release candidate for S23 audio, link previews in messaging apps and physical-phone acceptance. [Title](qa/release-rehearsal/01-title.png) · [Defeat](qa/release-rehearsal/03-results.png) · [Hearth](qa/release-rehearsal/04-hearth.png)

### Targeted follow-up after PR 53

Adding PRs 54–55 to the rehearsal passed the full balance lab (60,264 simulated battles, 76/76 checks) and the focused equipment, progression and sync suites (79/79). Adding PR 56 then passed the store/save suites (21/21). The workout-sync harness from PR 51 exercised the T95 write helper against local PGlite through create, offline edit and delete, replay after a lost response, and a divergent account conflict. Live Supabase remains NOT VERIFIED. The 625-test unit run, browser run and production smoke above cover the earlier PRs 1–53 source only.

The separate source rehearsal through PR 57 passed typecheck, lint and the full unit suite (634/634 across 52 files). Phone acceptance on this combined source is NOT VERIFIED. The 41/44 Chromium result above belongs to the earlier source freeze.

### Dependencies for owner review

- Merge the versioned workout writer before its client. PR 57 supplies the server responses used by PR 51. The rehearsal through PR 57 reconciled the response object for the PR 55 snapshot-retry case and extended its fixture for the new API variants. That case passed. The linked workout create, offline edit/delete, lost-response replay and account-conflict script also passed against the PR 57 implementation in that checkout. [Server, PR 57](https://github.com/travex-pixel/Repbound/pull/57) · [Client, PR 51](https://github.com/travex-pixel/Repbound/pull/51) · [Snapshot retry, PR 55](https://github.com/travex-pixel/Repbound/pull/55)
- Merge immediate-reload save durability before the single-writer change. Tested alone, PR 53 reproduced the immediate-reload loss. With PR 18 included, its three local two-tab cases passed. A handoff between a physical installed PWA and its browser remains NOT VERIFIED. [Durability, PR 18](https://github.com/travex-pixel/Repbound/pull/18) · [Single writer, PR 53](https://github.com/travex-pixel/Repbound/pull/53)

## Combined check through PR 64

The local application and test sources included PR 64 (e40a2ae), the updated physique in PR 14 (7c496ae), date-only history in PR 62 (fc0d0e9) and the reload regression in PR 18 (1d57334). The working copy reconciled overlapping application edits. The four reference PNGs were checked against default 336edb6 before the run.

The full production-mode Chromium suite passed **49/52 in 6.0 minutes**. All 48 functional tests passed, including the immediate workout and equip reloads, practice isolation, offline play, Studio, viewport controls and the 20-battle stress test. The frozen battle matched its reference. The title, Hearth and Arena comparisons exceeded tolerance at 2,511, 6,417 and 1,172 pixels respectively. For all three, the new expected, actual and diff PNGs had exactly the same decoded pixels as the inspected PR 1–53 comparison images above. No reference PNG was updated.

Typecheck, lint and all 639 unit tests passed in the application rehearsal. The separate build with test hooks disabled passed asset validation, webpack production build and all ten production smoke checks. The owner’s physical S23, messenger cards and the final hosted release candidate remain open. Vercel declined recent builds under its daily deployment quota.

## Combined check through PR 67

The local application rehearsal included the Proving Ring bell from PR 67 (`9399e55`), the rollover of Train goals and history from PR 8 (`f17cde1`), and the save-reload tests from PR 18 (`4ee0fdd`). Typecheck, lint and 639 unit tests passed. The full balance lab passed all 76 tolerances across 60,264 battles. Asset validation, the production webpack build and all ten hooks-off production smoke checks passed. All seven 390×844 smoke captures were inspected.

### Resolving the image files

The first targeted Chromium run used PR 67’s two Arena images and the default title and Hearth images. Both save-reload cases, the midnight rollover and the frozen battle passed. The title, Hearth and Arena exceeded tolerance by reporting 2,511, 6,417 and 1,172 differing pixels respectively.

A second comparison used only image changes already committed on the feature branches. For each file, it copied the pixels that differed from `336edb6` into a common reference. No two branches changed the same pixel to different colours. Title, Hearth and the frozen battle passed. Arena still had 872 differing pixels. Visual inspection found the split Dusk Mantle, the Train glyph and text edge differences. The Arena reference below includes the inspected mantle and glyph regions from the combined build. Remaining pixels use the composed branch references.

| Screen | References for this rehearsal |
| --- | --- |
| Title | PR 12, `9dab65f`. |
| Hearth | Training outfit from PR 15, `4bd4502`, and Hearth shortcut from PR 10, `91021f7`. [Combined reference](qa/release-rehearsal/pr67/hearth.png) |
| Arena | Furnace vents from PR 49, `5d6e2e3`, and bell from PR 67, `9399e55`. On the 390×844 image, the mantle rectangle starts at (32, 318) and measures 48×45 px. The Train glyph rectangle starts at (133, 784) and measures 26×31 px. [Combined reference](qa/release-rehearsal/pr67/arena.png) · [In-game capture](qa/release-rehearsal/pr67/arena-in-game.png) |
| Frozen battle | PR 67, `9399e55`. |

With these references in a disposable test checkout, the full production-mode Chromium suite passed **56/56 in 5.1 minutes**. This included all four image comparisons, the 20-battle stress run, offline play, the midnight rollover and both immediate-reload cases. A local WebKit install and its approved retry returned HTTP 403 while downloading the browser. The previously documented hosted WebKit journey ran on a different revision.

These references are available for the owner’s merge review. The live test references in this audit branch still belong to the default revision. The hosted CI artifact inspection tracked by T106 and physical-device checks remain open.

## Combined check through PR 74

The local rehearsal added the Hut rope, Studio image checks and navigation, browser annotations, and the offline and missing-page changes to the previous application checkout. The [seven PR revisions](qa/release-rehearsal/pr74/heads.tsv) identify the inputs. The release rehearsal combines the application and tests locally. Each PR still needs its documentation and ledger changes reconciled when merged.

The Hut rope changes 472 pixels within a 22×44 px rectangle starting at (104, 324). Those pixels do not overlap the outfit and shortcut changes from the previous release check. The two 390×844 Hearth references show the update. [Before](qa/release-rehearsal/pr67/hearth.png) · [After](qa/release-rehearsal/pr74/hearth.png) · [In-game capture](qa/release-rehearsal/pr74/hearth-in-game.png)

Typecheck, lint, asset validation, 639 unit tests and both production builds passed. The balance lab passed 76/76 tolerances across 60,264 battles. The production smoke command passed all ten checks with test hooks disabled. The hooks-enabled build supplied the deterministic browser journey tests.

The full Chromium run passed 60/61 in 7.1 minutes, including all four visual checks and the 20-battle stress test. The remaining assertion expected Shift+Tab from Close to land on Import save. In the combined Settings screen, the final action was the new Artist Studio link and it correctly received focus. After updating PR 45’s regression to check the last button or link, the targeted test passed on both the combined build and the standalone PR. [Test correction and keyboard screenshots](https://github.com/travex-pixel/Repbound/pull/45/commits/601fa0c)

The local rehearsal used Chromium. Hosted combined behaviour, physical Galaxy S23 sound, native share cards and combined WebKit remain NOT VERIFIED.

## Returning player across a release update

A fresh production build of default `336edb6` and the combined application through PR 66 ran behind the same local origin. Both had test hooks disabled. A fresh Chromium profile at 390×844 created a hero, logged the Full body template in the player slot, equipped the Forge reward, completed a boss fight and chose Reduced motion → On. After a settled write and reload, Settings → Export save contained one workout, one battle, equipped gear and the saved motion preference.

With the old app still open, the local server switched to the candidate. A browser service-worker update check made the in-game Update button available. After tapping Update, the candidate’s Hearth showed Repeat last workout. Its full JSON export matched the parsed baseline export, including timestamps, workout IDs, equipment, battle history and settings. Closing the tab, reopening the game and reloading offline produced a third identical export. A separate fresh profile with service workers blocked also retained its entire export across the two builds.

| Before updating · 390×844 | After updating · 390×844 |
| --- | --- |
| ![Default Hearth after the first boss fight](qa/release-rehearsal/upgrade-before-390.png) | ![Same hero and equipped gear on the updated Hearth](qa/release-rehearsal/upgrade-after-390.png) |

Two earlier trials clarify the timing. An immediate reload on default lost the reduced-motion setting before any upgrade. The successful runs allowed 1.5 seconds after changing the setting, then checked the exported value on the old build. In another trial a new tab still served the old Hearth during the 30-second observation window. The successful service-worker trial explicitly tapped Update. Automatic update discovery time, an installed mobile PWA and a hosted rollout remain NOT VERIFIED.

## Overnight workout draft and pending update

This T160 rehearsal applies five feature revisions to the previous local save-and-workout rehearsal checkout. It exercises their interactions on production base `336edb6`. The application and tests were assembled locally. Combining the production smoke runner required retaining both PR 38’s HTTP error check for icons and PR 97’s console resource paths.

| PR | Revision | Change |
|---|---|---|
| [#95](https://github.com/travex-pixel/Repbound/pull/95) | [a968c16](https://github.com/travex-pixel/Repbound/commit/a968c169e54d537a4fd97935f1d8536d7385fc78) | Defer update prompts |
| [#96](https://github.com/travex-pixel/Repbound/pull/96) | [ca2569c](https://github.com/travex-pixel/Repbound/commit/ca2569c111b6e02bc6b0075c62e5037a1a389bad) | Name exercise controls |
| [#97](https://github.com/travex-pixel/Repbound/pull/97) | [14b4acb](https://github.com/travex-pixel/Repbound/commit/14b4acb709653d5d44437b66da83d228f7b5cf29) | Include resource paths in smoke errors |
| [#98](https://github.com/travex-pixel/Repbound/pull/98) | [7378328](https://github.com/travex-pixel/Repbound/commit/7378328775e656059172c7435c5bba3668c110d0) | Name the outgoing ability |
| [#99](https://github.com/travex-pixel/Repbound/pull/99) | [32d938e](https://github.com/travex-pixel/Repbound/commit/32d938e4b8df312dbe608ea39b34e4507a7bdd04) | Refresh vitality when the day changes |

A test player logged a walk on Saturday morning in Los Angeles. On Sunday the player opened the saved workout, selected Easy and left the draft open. The test dispatched the waiting-worker event and advanced Chromium’s clock across the 23-hour spring transition. On default, the update covered the editor and the badge still read Energised. The comparison below uses the same synthetic player and clock on each build.

| Default · 390×844 | Local candidate · 390×844 |
|---|---|
| ![Pending update over a workout draft after midnight](qa/release-rehearsal/overnight/before-390.png) | ![Workout draft after midnight with updated vitality](qa/release-rehearsal/overnight/after-390.png) |

On the candidate the badge advanced to Rested, Easy stayed selected and the update waited until the editor closed. Dismissing the pending update left the complete save equal to its initial value. The two inspected screenshots also show the exact-duration and optional-distance controls already present in this rehearsal.

Typecheck, lint and all 644 unit tests passed in the combined checkout. Both production-mode builds passed. The hooks-off smoke completed all ten steps with zero page errors, console errors or failed requests. Nine focused Chromium cases passed across the overnight draft, the Train day boundary, Hearth vitality, loadout swaps, exercise labels, deferred updates, read-only Settings and keyboard focus.

Six additional Chromium cases passed for device writer ownership, temporary play, practice isolation and immediate save persistence.

Chromium simulated local time and the waiting-worker event for the overnight case. A real service worker handled the offline reload in production smoke. Hosted combined behaviour, native overnight suspension and physical phone audio remain NOT VERIFIED.

To repeat the interaction, copy the [rehearsal spec](qa/release-rehearsal/overnight/overnight-draft.spec.ts.txt) to `tests/e2e/overnight-draft.spec.ts` in the assembled checkout. Use the repository’s normal Chromium project.

### Complete Chromium sweep on the overnight rehearsal

The complete local Chromium run passed 78 of 78 tests in 6.6 minutes on the same build as the overnight test. All four visual comparisons passed. The four visual references were byte-identical to those in the PR 74 rehearsal. Thirty Hearth/Arena round trips and twenty boss battles kept one canvas, ten live textures and fifteen scene objects when measured back on Hearth. Three battles played through to the end at 4× speed. The WebGL context-loss test recovered and rendered subsequent frames.

| Earlier checked-in journey · 390×844 | Current combined journey · 390×844 |
|---|---|
| ![Earlier first-fight victory recap](qa/e2e-journey-10-results.png) | ![Combined defeat recap with recovery advice](qa/release-rehearsal/full99/results-390.png) |

These are different fights. The captures show the earlier and current results screens. They provide no estimate of the first-fight win rate. Visual review found a move displayed as “forgequake” in the recap. T162 tracks using its display name “Forgequake”.

### Rival selection, tactics and saved replays

A disposable build based on the preceding recap rehearsal combined #13 at `22ac92c`, #46 at `68b9792`, #79 at `c255af7` and #100 at `4867c06`. The comparison sheet kept both the replay-version notice and the explanation of Balanced mode.

A level 1 hero saw that level 3 Pip was two levels ahead. A demo player followed the Balanced result tip to Abilities and used the selected Defensive tactic in the next fight. Replaying a compatible duel preserved the entire save. An older-rules duel retained its record and explained why replay was unavailable. The fixed boss replay showed Forgequake and 335 HP remaining.

| Same knockout before T162 · 390×844 | Combined replay · 390×844 |
| --- | --- |
| ![Recap uses the internal move ID](https://raw.githubusercontent.com/travex-pixel/Repbound/c5f57c6fa306d62a0fc7e4e368181aba0548c675/docs/qa/finisher-before-390.png) | ![Recap shows Forgequake](qa/release-rehearsal/rivals/finisher-390.png) |

The [390×844 rival comparison](qa/release-rehearsal/rivals/comparison-390.png) shows the record, replay control and both duel modes together.

- `npm run typecheck`, `npm run lint` and `npm test -- --maxWorkers=1 --testTimeout=120000` passed on the combined source (649 tests in 54 files).
- `npm run validate:assets` checked two items and two PNGs with zero errors. `npm run build` passed with test hooks enabled and in a separate production build with hooks off.
- `npm run test:e2e -- --project=chromium result-recap.spec.ts rival-replay.spec.ts rival-level-gap.spec.ts viewports.spec.ts` passed all 13 cases. The four-tab checks recorded zero undersized controls across five viewport sizes.
- `npm run smoke:prod -- http://localhost:3617 /tmp/r107-smoke` passed all ten steps. It reported zero failed requests, console errors and page errors.

This was a local rehearsal of the named revisions. Hosted combined visuals, physical-device behaviour and the complete set of 100 final heads remain **NOT VERIFIED**.

## Sharing and audio together

Tested the first two proposed changes together in a detached local checkout of [T38 at 28827a4](https://github.com/travex-pixel/Repbound/pull/1) and [T39 at 6c92a66](https://github.com/travex-pixel/Repbound/pull/2), based on production revision `336edb6`.

**Merge rehearsal.** Git combined the application, assets, tests and defect register automatically. Three files needed reconciliation. In `.harness/state.json`, retain both completed implementation records (T73 and T74), keep the two device-acceptance tasks T38 and T39 open, and preserve the highest allocated task number. In AGENTS.md, keep both partial-status entries and both acceptance steps in section 10, and remove the obsolete planned entries. In docs/DECISIONS.md, keep both decisions. The rehearsal used a detached checkout with no merge commit or deployment.

The [three-file resolution](qa/release-rehearsal/share-audio/reconciled-records.patch) shows the exact changes from the records in PR #1 at `28827a4` to the combined records with PR #2 at `6c92a66`. To reproduce the records for review, run `git apply --check <patch-path>` followed by `git apply <patch-path>` in a disposable checkout of `28827a4`. Compare the resulting three files with the proposed merge result. The patch covers only those pinned records. Verification matched all three files byte for byte to the tested rehearsal and retained every task from both parents with unique IDs.

**Touch and audio.** Chromium used a fresh touch-enabled 390×844 context with autoplay requiring a gesture. A test-only analyser observed PCM samples from the real player's master gain. A tap on the demo button produced a nonzero signal with both the original audio implementation and the combined build. That leaves the owner's first-launch report unresolved.

With Settings open at 70% volume, the probe suspended the real AudioContext and dispatched a persisted pageshow event. The old audio implementation stayed suspended through the event and two subsequent taps, with a measured peak of zero. In the combined build, pageshow restored the running state before the next gesture. The probe observed silence immediately before tapping Test sound and a peak of 0.306 afterward. This exercises recovery from a controlled interruption in desktop Chromium. Actual app switching, locking, speaker output on the Galaxy S23 and sharing in the three native messaging apps remain **NOT VERIFIED**. [Before at 390×844](qa/release-rehearsal/share-audio/before-390.png) · [After at 390×844](qa/release-rehearsal/share-audio/after-390.png)

**Combined production build.** Typecheck, lint, 595 unit tests and `npm run build` passed. `npm run test:e2e -- --project=chromium sound.spec.ts pwa.spec.ts` passed all three cases. `npm run smoke:prod -- http://localhost:3627 /tmp/r112-smoke` passed all ten steps, including a crawler visit without JavaScript and an offline reload. `npm run og:image -- http://localhost:3627` regenerated the 1200×630 card and `cmp` matched the PNG already in PR #1 byte for byte. SHA-256 `06a40ec2add670777b8028aed4177e150146b09d1a3ba0e731d488ee2f79e237`.

## Release order for unresolved issues

| Priority for review | Default behaviour and impact | Separate PR evidence or remaining gate |
| --- | --- | --- |
| 1 · Real workout history | The highlighted onboarding example writes a 60-minute session as the player, awards 632 XP and can be repeated from history. This is separate from the import and account safeguards for demo-tagged workouts (D-013). | Review the isolated-practice flow. The combined practice-isolation check passed. Recheck the player’s ledger, inventory and XP after practice on the release candidate. [UX review](https://github.com/travex-pixel/Repbound/pull/4) · [Practice change](https://github.com/travex-pixel/Repbound/pull/6) |
| 2 · Save durability | D-023 can roll back the last action on an immediate reload. D-018 separately concerns competing tabs/PWA writers. The ordinary delayed reload path does not cover either timing boundary. | The default lost a manual 60-minute workout in 3/3 same-click reload trials. The fix restored one workout and its separately equipped Ember Wraps in 3/3 branch trials and 3/3 combined trials. Treat D-023 as P1 until the fix ships. Device termination and physical PWA handoff remain open. [Immediate-reload evidence](https://github.com/travex-pixel/Repbound/pull/18) |
| 3 · Phone audio and sharing | D-025: Chrome on Samsung Galaxy S23, silent from the very first launch, media volume up. Default link metadata also lacks the image expected by the owner's messengers. | The sound PR exercises suspended-context recovery. Confirm audible sound on the S23 on first launch and after switching apps. The sharing PR supplies a 1200×630 image and central square crop. Use the Facebook debugger and fresh URLs in Messenger, Messages and WhatsApp on the deployed candidate. These checks are NOT VERIFIED. [Sound](https://github.com/travex-pixel/Repbound/pull/2) · [Sharing](https://github.com/travex-pixel/Repbound/pull/1) |
| 4 · Browser and accessibility | The default full-browser failures above prevent a clean sign-off. Volume measured 32 px high; one speed button measured 43.45 px wide. Reduced-motion playback completing does not establish that every input responds within 100 ms. | The Settings correction met 44×44 at five widths. Eight press samples on another branch ranged from 36.6–103.7 ms, including one over 100 ms. Verify the combined native control paths and actual audio/visual latency before claiming that target. Physical Safari, screen-reader use, sunlight legibility, sustained GPU frame times and battery remain NOT VERIFIED. [Settings](https://github.com/travex-pixel/Repbound/pull/9) · [Pressed controls](https://github.com/travex-pixel/Repbound/pull/30) · [WebKit coverage](https://github.com/travex-pixel/Repbound/pull/28) |
| 5 · Defeat and progression readability | D-024 clips the defeated hero at the left edge. The result screen says “Train, and return” without a next exercise. The two near-similar female physique presets remain a visual review item. | Recheck defeat framing, the recap and phone-scale silhouettes on the merged candidate. First-fight win policy is the owner's design decision. [KO frame](https://github.com/travex-pixel/Repbound/pull/26) · [Result recap](https://github.com/travex-pixel/Repbound/pull/13) · [Creative scorecard](https://github.com/travex-pixel/Repbound/pull/31) |

### Before enabling any Supabase project

Keep the local-only path available. The default has tested database policies and validation helpers, but the edge and client paths do not yet supply the complete contract.

- **D-016 / D-019.** On default, workout submission writes rows directly, and challenge resolution counts submissions before reserving capacity. Stored hero configurations and large ledgers need consistent validation at every calculation boundary. Proposed changes cover challenge reservations, stored profiles, ledger completeness and requester names. Verify the remaining workout-submission path, ownership checks and actual concurrent limits on an authorized test deployment. [Reservation](https://github.com/travex-pixel/Repbound/pull/19) · [Hero profiles](https://github.com/travex-pixel/Repbound/pull/22) · [Ledger completeness](https://github.com/travex-pixel/Repbound/pull/29) · [Request names](https://github.com/travex-pixel/Repbound/pull/25)
- **D-017 / D-018.** Exercise acknowledged and rejected edits/deletes, version conflicts, retries, account switches and simultaneous tabs through the client and edge functions. SQL helper tests alone cannot verify player-facing recovery or multi-client ordering.
- **D-020.** Review the release test-hook guard, document headers, CORS/OPTIONS handling and CI dependencies as individual changes. T104 corrects the stale test filename in the default config comment. Verify the headers on the real document and service worker and repeat the offline journey. The headers PR tests specific directives; release-appropriate CSP coverage and live edge responses still need review. [Build guard](https://github.com/travex-pixel/Repbound/pull/24) · [Document headers](https://github.com/travex-pixel/Repbound/pull/32) · [Action pinning](https://github.com/travex-pixel/Repbound/pull/33) · [Unused package](https://github.com/travex-pixel/Repbound/pull/36)

No live Supabase project, credentials or owner data were used for this review. T15 remains open for the combined release candidate, device checks and any future hosted acceptance. T16 can use this audit as evidence; merging a feature PR alone does not complete those gates.
