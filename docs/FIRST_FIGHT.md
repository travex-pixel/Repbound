# Should the first boss fight guarantee a win?

**Recommendation for the owner: retain the seeded first challenge.** A player can reach the Hearth after either result. The Forge has already credited the workout and awarded its gains before the fight begins. A defeat leaves that progress intact and gives the player an immediate rematch.

The current tier-I target is 70–85% wins for a level-2 hero. The automated boss test uses one measured-tactic build with Forge Strike and 300 seeds. Its win rate describes that build and seed set; the proportion of new players who abandon the game after a defeat is unknown.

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
