# REPBOUND art bible

The rules every picture in the game follows. `ART_DIRECTION.md` records how the style was chosen;
`RENDERING.md` is the technical contract; `ARTIST_GUIDE.md` is how to add art without code. Where this
document states a number, it names the file it comes from.

## 1. The look in one paragraph

Warm, hand-made pixel fantasy seen at a slight three-quarter angle. A small, readable hero lives in a
lived-in sanctuary and fights in torchlit ruins. Every frame should feel like a lantern in the dark: warm
light pools, cool shadows, a clean ink outline around anything you can touch. Nothing is glossy, nothing is
neon, nothing is generic "fitness app" UI.

## 2. Pixel scale and resolution

- The world is painted at **internal resolution** = CSS size ÷ S, where S = 2 under 600 CSS px wide,
  3 under 1000, else 4 (`src/render/pixi/quality.ts`). One art pixel is therefore 2–4 screen pixels; DPR is
  ignored on purpose.
- **60 px is the source height of the hero, not its on-screen size.** Close-ups (character creation, the
  Forge) use an integer 2× zoom of the world; there is never fractional scaling at rest.
- Sprites, environment layers and effects are all drawn at internal resolution with nearest sampling.
  No anti-aliased system text in the canvas: words in the world use the built-in pixel font.

## 3. Palette

Anchors (`src/styles/tokens.css`, `src/render/env/props.ts`):

| Role | Colour | Use |
|---|---|---|
| Ink | `#16110e` | outlines, UI ground, night shadow core |
| Parchment | `#f1e6d2` | text, highlights, paper props |
| Ember | `#e2703a` | hearth fire, primary actions, Iron sparks |
| Gold | `#e8b75a` | rewards, level, trophies, lantern light |
| Crimson | `#c0392b` | the hero's scarf (identity), danger telegraphs |
| Iron | `#b8743a` bronze · `#4a5160` dark steel | Iron family |
| Gale | `#3fb8b0` teal · `#c9d3d8` silver | Gale family |
| Flow | `#efe6cf` ivory · `#d9a945` gold · `#8e6fc4` violet | Flow family |
| Wood | `#2f1e12` / `#5a3a22` / `#7d5532` | three-step wood ramp for every timber prop |

Rules:
- Every material has at most a **three or four step ramp** (shadow, base, light, optional highlight).
  Shading is cel-style with ordered (Bayer) dithering at the transitions, never smooth gradients on props.
- Warm light, cool shadow: lit faces shift toward gold/ember, shadows toward violet-blue ink, so night
  scenes stay readable without going grey.
- Family colour is an accent, never the only signal (see §5).

## 4. Light

Composition order (`src/render/env/light.ts`, `RENDERING.md`): paint the scene, multiply an ambient tint,
add light pools (hearth, lanterns, torches, rune glow) with additive blending, then a vignette.

- **Time of day** follows the device clock (`timeOfDayFor` in `src/render/pixi/scenes/common.ts`):
  dawn 05–08, day 08–17, dusk 17–20, night otherwise. The window view, ambient tint and sun or moon
  pool change; the hearth fire is always the brightest warm source indoors.
- **Readable nights**: the ambient tint is blue, never near-black; the fire and lanterns keep a warm pool
  around the hero's usual spots; fireflies and stars carry motion. A night screenshot must still show the
  hero's face, the fire and the floor line (`docs/qa/env-hearth-1-night.png`).
- **The arena** sets warm torchlight against cool rune glow. The floor band in front of the fighters stays
  bright and plain so telegraph lanes read on top of it.
- Light quantises to a few steps (`quantLevel`), so pools have visible bands that suit the pixel style.

## 5. The hero

- **The player designs the hero; the house markers stay.** Frame (male or female), face shape, eyes, brows,
  nose, mouth, facial hair (male frame), marks, hairstyle, hair colour, skin tone, eye colour, build,
  height and training wear are player choices (`HeroAppearance`, `src/core/character/appearance.ts`).
  Every hero keeps the house markers: the off-white headband, the red scarf and determined eyes with a
  white highlight; the cheek plaster is the default mark. Stage, family, equipment and physique never
  change the face, so the player always recognises their hero.
- **Two frames, built separately.** The male and female frames have their own torso, pelvis, limb and head
  construction and the same craftsmanship, animation set, equipment fit and progression. Neither is a
  recolour or a scaled copy of the other. Both are adult, athletic and stylised; the female frame has a
  defined waist, wider hips and a natural bust shape, drawn tastefully. Specification: `docs/RIG_SPEC.md`.
- **Construction**: clean 1 px ink outline, one cel-shadow tone, bright highlights; chibi proportions
  (head ≈ 1/3). Rotated limbs go through an alpha-threshold and outline pass so they stay crisp.
- **Training history shows in the physique.** Nine muscle groups (arms, forearms, shoulders, chest, back,
  core, glutes, thighs, calves) each carry a size and a definition value from the hero's exercise history
  (`src/core/character/physique.ts`). Size changes the silhouette (limb widths, shoulder breadth, V-taper,
  calf and thigh shape); definition adds crisp cel lines and highlights. Two heroes at the same level, class
  and equipment with different histories must read differently at phone scale with no armour, weapon or
  aura. The reference for judging this is the 'minimal' dress (`HeroLook.dress`).
- **Evolution also shows in movement** (`src/render/rig/style.ts`): stage changes shoulder line, posture
  and bearing; endurance training lightens the footwork.
- **Families are distinguishable without effects or armour colour**:
  - Iron: low, wide, sinking stance, two-handed carry, heavy step.
  - Gale: on the toes, forward lean, bounce, long stride.
  - Flow: tall, centred, calm sway, fluid guard.
  The silhouette tests (`tests/unit/render.rig.test.ts`, in Chromium) hold this: same outfit and no aura,
  idle pairs differ by ≥ 40% of the silhouette and run pairs by ≥ 15%.
- **Dress by place**: the sanctuary and inspection show training wear (singlet, tee, sports top, shorts,
  leggings, training trousers) unless the player picks gear in Settings; combat always shows armour and
  weapon. The physique stays readable in every outfit.
- **No body type is presented as better.** Bigger is not the reward: a lean Gale and a broad Iron at the
  same stage carry the same craftsmanship, aura strength and bearing. Copy never says "fat", "skinny"
  or "weak".
- **Expressions** (`Expression` in `src/render/rig/painters/env.ts`): neutral, determined, happy, strain,
  hurt and sleep, chosen from the current clip unless a scene overrides it. Faces must read at 1× on a
  360 px phone.
- **Secondary motion**: hair, scarf and cape are second-order springs driven by the body's velocity, so
  they trail behind a lunge or a run and then settle (`HeroRig.ts`). Idle breathes and shifts weight.
  Every strike has a wind-up clip before it and a recover clip after it.
- **Separation from the boss**: in combat the hero is drawn in front of the boss with a 1 px warm halo
  (`rgba(255,236,200,0.55)`) and a body standoff, so it is never lost against a large dark shape
  (`docs/qa/battle-hero-separation.png`).

## 6. Equipment

- Equipment layers sit on bones and follow the rig (`ARTIST_GUIDE.md`). A piece must read at 1× as a
  shape (a pauldron, a hood, a mantle edge), not as a texture.
- Artists show rarity with trim and a small glint, not by saturating the whole piece (a guideline for new
  art; the renderer does not add rarity effects itself).
- Equipment never hides the house markers in §5 (the face, headband and scarf stay visible) and fits both
  frames at every physique.

## 7. Environments

- **Layered for parallax**: far, mid, near and front static layers plus dynamic layers (window, fire,
  particles, sway), merged into as few textures as possible (`EnvView`). In the arena the layers shift
  with the camera's kick and shake by a few px; reduced motion removes shake and camera punch, so the
  scene holds still.
- **Contact shadows** under every grounded thing (`contact()` in `src/render/env/story.ts`): a dark core
  with a dithered rim. Characters get their own shadow from the rig.
- **Storytelling over decoration**: tally marks on the wall, worn patches on the rug where the hero trains,
  boots by the bed, letters and maps on the desk, soot above the hearth. Props show that someone lives and
  trains here.
- **Visible upgrades**: the sanctuary has four tiers, Camp → Hut → Training Hall → Champion's Keep,
  unlocked by level (`RULES.sanctuaryLevels` in `src/core/progression/rules.ts`). Each tier adds rooms,
  props and light sources; trophies won in battle appear on the shelf (`docs/qa/env-hearth-0..3.png`).
- **The Proving Ring** (ring) is a torchlit ruin; **the Emberwilds lair** (wilds) is cracked forge stone with
  lava seams for the hardest boss tier. Neither has a crowd: the fight is personal.

## 8. Combat effects

- Telegraphs are floor lanes in the danger colour, drawn under the fighters and shown for the whole
  wind-up the sim specifies (the boss clip speed matches the sim's wind-up).
- Hits: hit-stop, camera kick and trauma shake with the numbers in `RENDERING.md`; white-gold sparks
  (more and hotter on a critical); signature abilities burst in the hero's family colour (`FAMILY_FX`);
  damage words in the pixel font with a dark outline.
- Reduced motion: no shake, no camera punch, shorter hit-stop, fewer particles, no screen flashes.

## 9. UI

- DOM over the canvas: Cinzel for titles and for numbers (lining, tabular figures), Alegreya Sans for
  body text (`--font-title`, `--font-body`, `--font-num`). Pixelify Sans is used only in the Artist
  Studio; in the game it made a 2 read as an S. Numbers inside the canvas use the built-in bitmap font.
- Dark panels (`--panel`) with a 1 px warm border; ember for the primary action, gold for rewards.
- Touch targets ≥ 44 px; stat bars always carry a text label; layouts use `dvh`/`svh` and safe-area
  insets. The HUD is compact so the hero stays the centre of the screen.

## 10. What we never do

- Flattened concept art used as a game asset (the boards in `docs/concept/` are reference only).
- Art copied or traced from another game; every sprite and painter here is original.
- Effects that hide the hero's face during a reward moment.
- Colour as the only difference between families, rarities or states.
