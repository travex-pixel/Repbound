# Physique QA at phone scale

At 390×844, the six minimal-dress presets have different outlines on both frames. The arm and leg specialists are the easiest pair to distinguish. In T37 the endurance figure has staggered feet, a forward lean and a bent elbow. The female chest and balanced presets still require close comparison. A7 remains partially verified. See [twelve native-scale Studio crops](https://github.com/travex-pixel/Repbound/blob/94eee52/docs/qa/physique-atlas-after.png) and [the same twelve crops before T37](https://github.com/travex-pixel/Repbound/blob/94eee52/docs/qa/physique-atlas-before.png).

## Controlling for stage and gear

On default commit `336edb6`, we compared 26 weeks of three strength sessions per week. Both histories have the same timestamps, RPE, category, duration, load, repetitions and sets. One records bicep curls and the other squats. Both reach level 17 with the same class, stage and starter equipment. The rig rendered each look in idle for 60 frames. The two binary silhouettes differ over 9.4% of their union on the male frame and 9.7% on the female frame. The unit test also checks that arms grow more on the curl history and thighs grow more on the squat history.

## Logging through the game

The Chromium e2e uses a fresh local player. It logs 77 dated curl fixtures through the running game's validated workout store, reloads, repeats the last session through Train and confirms **Forge it**. A second reload retained all 78 sessions. The starting and final screenshots show the same hero and equipped items at 390×844. The stage, environment and stage outfit change with level, so this screenshot pair includes several kinds of progression. The equal-level test above isolates the effect of training history on the outline.

| Before logging | After 78 logged sessions |
| --- | --- |
| ![Level 1 character sheet](qa/t35-history-before-390.png) | ![Level 17 character sheet](qa/t35-history-after-390.png) |

Physical phone recognition, sunlight and preview-host rendering are NOT VERIFIED.
