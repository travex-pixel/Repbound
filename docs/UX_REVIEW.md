# REPBOUND mobile UX review

At 390×844 the first-time path reached the Forge, an equipment reveal and a boss victory. A reload brought the same hero back to the Hearth. The most consequential problem appeared earlier: the highlighted tutorial example became a 60-minute strength workout in the real hero’s history and earned 632 XP.

## Playthrough

Reviewed 9 December 2026 with Playwright touch input in system Chromium, a 390×844 CSS viewport, device scale 1 and reduced motion requested. The Vercel preview hostname returned a proxy CONNECT 403. These captures come from the local production build of PR #1 at `6883d4f`, using only player controls. Both phone acoustics and the preview deployment are **NOT VERIFIED**. Each image below is a full viewport capture.

| Player | Actions and outcome |
|---|---|
| First visit | Began on the [title](qa/ux-review/title.png), named a hero, changed [hair](qa/ux-review/look.png), continued past the [premise](qa/ux-review/premise.png), selected the [sample](qa/ux-review/first-train.png) and confirmed it. The [Forge](qa/ux-review/forge.png) named the muscle groups and revealed [Ember Wraps](qa/ux-review/equip.png). Entered the [Arena](qa/ux-review/arena.png), used 4× during the [fight](qa/ux-review/battle.png), won and returned to the Hearth. |
| Returning | After a reload, level 2 and the hero name persisted on the [Hearth](qa/ux-review/return-hearth.png). Opened [Train](qa/ux-review/return-train.png), used Repeat last and confirmed the [populated form](qa/ux-review/repeat.png). Opened [Friends](qa/ux-review/friends.png), which explained local mode and labelled the practice rivals, and opened [Settings](qa/ux-review/settings.png). |
| Demo and Studio | A separate, fresh browser profile entered the [Iron, Week Two demo](qa/ux-review/demo-hearth.png). The demo banner identified the temporary slot and offered Exit. Opened its [Arena](qa/ux-review/demo-arena.png). Visited [Artist Studio](qa/ux-review/studio.png), paused the model, then inspected a body preset. |

## Fix queue

P1 means trust or progression is at risk. P2 means the experience works but an important step lacks feedback, loses context or takes avoidable effort. P3 means a local clarity issue.

| Task | Severity and evidence | Change and acceptance check |
|---|---|---|
| T41 | **P1. Sample becomes a real workout.** “Log a sample session to see how it works” prefilled lifts and weights. Confirming awarded a level, ability and gear. After reload, Repeat last offered those same lifts. [Confirmation](qa/ux-review/sample.png) · [Reward](qa/ux-review/forge.png) | Offer the example through a clearly labelled demo slot. A fresh real hero must still be able to log a session they actually performed. Check that trying the example leaves their ledger, inventory and XP intact. |
| T42 | **P2. Confirmation taps request an unknown sound.** Begin, Continue, Forge it and Fight declare `data-sfx="confirm"`. The synthesiser and mixer register `ui_confirm`. The cast in the global click listener lets the invalid name through. This source finding is separate from Android audio activation. [Affected button](qa/ux-review/first-train.png) | Map or type-check the declared sound names. A test should exercise a real confirmation action and verify the player receives the registered cue. Audible latency still needs a device. |
| T43 | **P2. Results list statistics but give little coaching.** The card reported 4,066 damage, zero crits, two dodges and two signatures. It gave no explanation of which events mattered or what to train next. Equip and To your Hearth both used primary styling. [Victory](qa/ux-review/results.png) | Lead with one observation supported by the battle log, followed by one relevant training suggestion. Distinguish reward equip from navigation. Exercise victory, defeat and draw, including fights without a new item. |
| T44 | **P2. Returning players cannot repeat a session in two taps from Hearth.** The primary Hearth action is Hero. A repeat required Train → Repeat last → Forge it. The form opens in two taps, but saving takes three. [Hearth](qa/ux-review/return-hearth.png) · [Train](qa/ux-review/return-train.png) | Put a route to the populated repeat form on the Hearth when eligible. Retain editable values and explicit confirmation. Two taps should commit one real repeat, and cancelling should commit zero. |
| T45 | **P2. Two Settings controls miss 44 px.** The Volume input’s layout box measured 358×32 CSS px and the 1× default speed button measured 43.45×44. A tab-only target audit missed these controls. [Settings](qa/ux-review/settings.png) | Give the range control and each speed option a minimum 44×44 hit area, then measure them with the sheet open at the supported phone widths. |
| T46 | **P2. A physique edit hides its visual result.** Tapping Endurance left the 194 px-high preview at y=−773 while the preset button was at y=400. The sliders changed; the hero was offscreen. [Before scrolling](qa/ux-review/studio.png) · [After selecting](qa/ux-review/studio-preset.png) | Keep a compact live model visible while changing the physique on a phone. Test the selected control and preview together and make sure the final sliders remain reachable. |
| T47 | **P3. The title does not explain the workout loop.** “Every rep shapes your legend” offers atmosphere. The first explicit explanation of logging real training appears after the player chooses a name and look. [Title](qa/ux-review/title.png) · [Later explanation](qa/ux-review/premise.png) | Add one short promise that connects logging a real workout to growing the hero. Keep Begin as the primary action. Check both lines and both buttons at 360 and 390 px. |

## Patterns studied

In wger’s gym mode, previous logs appear at the point of exercise entry. REPBOUND already retains the data needed to repeat a session. T44 shortens the path to those editable values while keeping confirmation. [wger gym log source](https://github.com/wger-project/flutter/blob/0c0ff53de0c8ad03f8ed72a1bb325033779e7c4f/lib/features/routines/widgets/gym_mode/log_page.dart)

Shattered Pixel Dungeon’s run history separates summary statistics, talents, items and badges, with more score detail available on demand. For REPBOUND, a short result and an actionable takeaway should fit before the detailed numbers. The battle log already supplies the evidence. [Run history source](https://github.com/00-Evan/shattered-pixel-dungeon/blob/0fbf411d7e785c4cd99e2459d5361e2c534d65f6/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/windows/WndRanking.java)

## Legibility and touch checks

On the solid panel colour (#221a15), the normal text token (#f1e6d2) measures 13.85:1 and the muted token (#b5a48d) measures 7.06:1 using the WCAG relative-luminance formula. These values apply to those flat colour pairs. Texture behind the Hearth copy and reflections outdoors need separate inspection. Browser layout measurements identified the Settings controls in T45.

## Limits

The inspected route completed with reduced motion requested. Motion safety for other animation paths remains unmeasured. No timed first-impression study, physical sunlight reading test, instrumented end-to-end 100 ms audio/visual latency test or real-device accessibility audit was run. These checks remain **NOT VERIFIED**. Live friend linking and network challenges require a configured backend. No production save was touched. The tutorial fight’s win policy remains the owner’s decision.

## Retest of the proposed fixes

A local production-mode build combined the seven review fixes (#5, #6, #9–#13) with the favicon, accessible Settings names, Studio motion preference, keyboard focus and save-import confirmation (#38, #43–#45, #48). The checkout started at `336edb6`. Two overlapping edits needed reconciliation. The title keeps the new workout promise and confirmation sound. The sheet keeps its accessible name and keyboard focus handling. Typecheck and lint passed. All 22 selected Chromium cases passed in 4.8 minutes, covering the player journey, sound, results, Hearth repeat, Settings, imports, Studio and viewport controls. This combination has not been deployed.

| Player action | Observed result |
|---|---|
| Create a hero, practise in a demo, reload, exit the demo | The player's complete exported save and XP matched their pre-practice values. Confirming a workout in the player slot then produced exactly one workout and positive XP. |
| Finish the first fight, return to Hearth, reload | The result explained the finishing hit and suggested what to train. The hero returned with the same workout, level and equipped item. |
| Repeat from Hearth | The first tap opened the populated confirmation. Cancelling kept the workout count unchanged. Confirming with the second tap added one session. |
| Open Settings with a keyboard | The sheet and switches exposed their visible names. Tab cycled within the sheet, and Escape returned focus to Menu. Volume and all three battle-speed controls measured at least 44×44 CSS px at five tested widths. |
| Edit a hero in Studio | The preview remained visible during mobile physique editing. System reduced motion paused the canvases until Play was selected. |

| Title · 390×844 | Battle results · 390×844 | Returning Hearth · 390×844 |
|---|---|---|
| ![Title with the workout promise](qa/ux-review/combined/title.png) | ![Victory with the finishing hit, training suggestion and equipment reward](qa/ux-review/combined/results.png) | ![Hearth with Repeat last workout](qa/ux-review/combined/hearth.png) |

These captures are from local Chromium. Physical-device sound, sunlight legibility, human first-impression timing and end-to-end feedback latency remain **NOT VERIFIED**.

## Touch feedback retest

**P2 · Holding a control could give a touch player no visible response.** On the earlier press-feedback implementation, eight Full body tile holds in touch-emulated Chromium produced no gold edge within 500 ms. A mouse press had shown the edge on the same tile. PR #30 now sets the pressed appearance on primary touch and clears it on release or cancellation. The focused regression also checks that cancelling leaves the workout editor closed. [Before at 390×844](https://raw.githubusercontent.com/travex-pixel/Repbound/0d403a0/docs/qa/touch-tile-before-390.png) · [After at 390×844](https://raw.githubusercontent.com/travex-pixel/Repbound/0d403a0/docs/qa/touch-tile-after-390.png)

In a local production build of that fix, the Iron demo hero held each control eight times with reduced motion on. The table measures time from the page receiving pointerdown until an animation-frame callback first observed the gold edge in computed style.

| Control held | Range across eight holds | 390×844 evidence |
|---|---:|---|
| Train tab on Hearth | 38–53 ms | [Train held while Hearth remains open](qa/ux-review/held-train-tab.png) |
| Full body workout tile | 18–25 ms | [Tile held before opening the editor](qa/ux-review/held-full-body.png) |
| 1× battle speed in Settings | 3–41 ms | [Held speed option](qa/ux-review/held-speed.png) |

All 24 style observations fell within 100 ms in this run. Physical touch-to-display and touch-to-speaker timing and the hosted preview remain **NOT VERIFIED**.
