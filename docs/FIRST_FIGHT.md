# Should the first boss fight guarantee a win?

**Recommendation for the owner: retain the seeded first challenge.** A player can reach the Hearth after either result. The Forge has already credited the workout and awarded its gains before the fight begins. A defeat leaves that progress intact and gives the player an immediate rematch.

The current tier-I target is 70–85% wins for a level-2 hero. The automated boss test uses one measured-tactic build with Forge Strike and 300 seeds. Its win rate describes that build and seed set; the proportion of new players who abandon the game after a defeat is unknown.

## What a fresh hero faces

With the Full body template and its Ember Wraps equipped, a new hero won 674 fights and lost 326 across 1,000 seeds. Skipping the equip prompt produced 672 wins on the same seeds. The first loss is a common outcome for this route. The route still lets the player keep the workout and continue to Hearth.

Each row below starts a new in-memory player, confirms one built-in template with its initial form values, keeps the initial tactic and abilities, and faces Dormant Anvilheart. Both gear choices use seeds 1–1,000. All trials ended in a win or loss. The table gives wins per 1,000 fights on production revision `336edb6`.

| First workout | Hero level | Starter gear | Equip all Forge rewards |
|---|---:|---:|---:|
| Push day or Pull day | 2 | 668 | 674 |
| Leg day or Full body | 2 | 672 | 674 |
| 5 km run, Easy walk or Swim laps | 1 | 659 | 659 |
| Cycle commute | 1 | 660 | 660 |
| Calisthenics | 1 | 662 | 662 |
| Yoga flow | 1 | 656 | 656 |
| Tennis match | 2 | 715 | 727 |
| Five-a-side football | 2 | 717 | 730 |

Each level-2 route unlocked Ember Wraps. The level-1 routes offered no new gear, so both columns use the same result. Reproduce the table with `npx tsx scripts/balance/first-fight.ts`. The script uses the Train form, game store and combat simulator, and emits win, loss and draw counts for each template.

Actual template choices, equip choices and player retention are unmeasured. Keep the existing level-2 balance tolerance for its specified lab opponent and loadout. For the owner's tutorial decision, use the first-session examples above.

## What each choice teaches

| Choice | First-session benefit | Cost |
|---|---|---|
| Keep the seeded fight | A first win earns the Emberheart Gauntlets by the same rules as a later win. A close loss establishes a reason to return. | A player can interpret “Defeat” as losing the workout. The current “Train, and return” line leaves that question open. |
| Guarantee the opening win | Every player sees victory, a boss item and the equip prompt in session one. | The opening fight teaches a different difficulty from the rematch and brings forward the rare item for every new player. |

If the owner chooses a guaranteed opening, make it an explicitly labelled training encounter with a separate setup. Define whether it awards the normal first-clear item before implementation. Preserve recorded replays, make tutorial completion idempotent across reloads and run the balance lab for subsequent fights with any newly guaranteed equipment.

For the recommended seeded fight, give the result one useful explanation from the battle record and one attainable next step. A player who already trained today should be able to take their hero home without being prompted to do another workout immediately.

## Existing phone-size evidence

Both images are repository captures at 390×844. They show two possible outcomes of the current encounter. This proposal changes no gameplay, so the same captures represent the interface before and after this PR.

| First defeat | First victory |
|---|---|
| ![Defeat with immediate retry and a route to Hearth](qa/live-defeat-390.png) | ![Victory with first-clear gauntlets and equip action](qa/e2e-journey-10-results.png) |

**Owner decision pending.** Select the seeded challenge or commission a labelled training encounter. The effect on first-session retention and comprehension is NOT VERIFIED.
