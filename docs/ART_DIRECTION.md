# Art direction — exploration and selection

Three Sonnet agents built one prototype each, independently, against the same rig and render contract
(`prototypes/a|b|c/index.html`, screenshots beside them, all 390×844, no page errors). Each scored its own
work honestly; the orchestrator scored from the screenshots and the code.

| Criterion | A — Miniature hero (warm sanctuary) | B — Dark pixel fantasy (arena) | C — Anime adventure (shrine) |
|---|---|---|---|
| Emotional attachment | Environment 7 · hero 4 (stubby torso, tiny face) | 5 | 6 (clean, charming face) |
| Animation | 5 | 6 (hitstop, kick, sparks) | 6 (afterimages, flutter) |
| Mobile readability | 6 | 6 | 7 |
| Distinctiveness | 6 | 7 (strong boss silhouette) | 5 (generic anime) |
| Artist workload | 7 (fairly easy to swap parts) | 4 (baked lighting/shading) | 6 |
| Modularity | 7 | 6 | 7 |
| Fit with ASCEND feel code | — | best (hit-stop/kick/flash) | — |
| Render cost | all three trivially cheap at 195×422 |||

**Selected: A's world + B's combat atmosphere + C's character clarity** (the brief's starting
hypothesis A+B, corrected by what the prototypes showed):

- **Hero.** C's construction: clean 1 px ink outline, one cel-shadow tone, bright highlights, readable
  eyes with a white highlight. Scaled up to **~60 internal px tall** (face ~22 px wide) because every
  prototype found the 50 px face too small at phone size. Rendered through A/B's **offscreen alpha-threshold
  + ink-outline pass** so rotated limbs stay crisp pixel art.
- **Evolution must read from silhouette, not colour** (all three prototypes found Novice→Trained too subtle):
  each stage changes shoulder line, outfit coverage and a signature silhouette piece (pauldron, coat tails,
  sash), and adds a family aura (Iron embers, Gale wind ribbons, Flow lotus motes).
- **The Hearth.** A's warm interior (dusk window, stone hearth, weapon rack, dummy, rug, lantern), with
  hand-varied stone and plank textures instead of repeated fills, and B's quantised, dithered light model.
- **The Proving Ring and Anvilheart.** B's torchlit ruin and lighting, with warm torch vs cool rune contrast
  (less uniform purple). Anvilheart keeps B's anvil-block mass and caged rune core but gets legs, a head
  and readable fists so it is a creature, not a box.
- **Combat feel.** B's wind-up, arc smear, three-frame hit-stop, spark and chip bursts, flash and camera kick,
  tuned with ASCEND's numbers (docs/ASCEND_REUSE_AUDIT.md).

Palette anchors: ink `#16110e`, parchment `#f1e6d2`, hearth ember `#e2703a`, gold `#e8b75a`;
Iron bronze `#b8743a` / dark steel `#4a5160`; Gale teal `#3fb8b0` / silver `#c9d3d8`;
Flow ivory `#efe6cf` / gold `#d9a945` / violet `#8e6fc4`. Hero identity colours: hair dark brown,
headband off-white, scarf red `#c0392b`.

The prototypes stay in `prototypes/` as a record; no game code imports them.
