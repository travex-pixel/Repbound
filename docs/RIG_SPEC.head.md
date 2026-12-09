# Rig specification: head (frames, face features, hair, palettes)

Source: `src/render/rig/painters/head.ts`, `src/render/rig/palettes.ts`, `APPEARANCE_COUNTS` in
`src/core/character/appearance.ts`. Tests: `tests/unit/render.head.test.ts`.

## Space and order

- Head bone origin is the neck base. The skull centre is `R - 1 + 2` px above it (R = 11, a 22 px head at source density).
  `paintHead` translates to the skull centre; all coordinates below are skull space, +x toward the face (three-quarter view).
- Outline and hair shapes are in units of R. Face features are whole pixels (half pixels at `detail` 2).
- Paint order: hair back layer, headband tails, face (outline, cel shading, jaw shade, ear), blush, mark, eyes, brows,
  nose detail, facial hair, mouth, hair crown, headband, hair fringe, hair `front` layer.
- Identity markers on every frame and hairstyle: the off-white headband (BAND) and the red scarf (painted by the body
  and cape bones). Mark index 0 is the cheek plaster.
- Nothing in the head reads morphology, stage or physique.
- `PaintEnv.app` is read, not `appearance`. `PaintEnv.headGear` (`'helm' | 'hood' | 'circlet' | null`) is set by
  `HeroRig.makeEnv` from `headGearOf(look.layers, pal)`.

## Frame constructions (`app.frame`)

| | Male | Female |
|---|---|---|
| Brow ridge / forehead | brow bump at (1.06, -0.36) R, flatter forehead | rounder forehead, smooth brow (1.0, -0.38) |
| Nose | longer, blunter profiles; under-nose shade 3 px | finer, shorter; shade 2 px |
| Lips in profile | thin (0.97, 0.52) | fuller (1.0, 0.52 to 0.67) |
| Jaw | square or heavy, chin to 1.10 to 1.18 R, firm jaw-underside band | tapered chin 1.00 to 1.07 R, soft or detail-2-only jaw shade |
| Upper lid | two-row ink lid, 9 px wide | one-row lash line with a flick at the outer corner and extra lash pixels at detail 2 |
| Brows | 2 rows thick, at the expression's base line | 1 row thick, lifted one row at rest |
| Mouth | ink or dark line, shade under the lip | lip tone on the upper and lower lip (rose, `lipTone`), cupid's-bow gap |
| Ear | width 0.24 R | width 0.20 R |
| Blush | 3 x 2 px | 4 x 2 px |
| Facial hair | drawn | never drawn (`appearanceOf` also zeroes it) |

Neck width belongs to the body painter; the head only supplies the jaw join (the jaw-underside shade).

## Feature indices

Every index is taken modulo its count (`mod(i, n)`), negative values included. Counts live in `APPEARANCE_COUNTS`.

| Field | Count | Options |
|---|---|---|
| `faceShape` | 4 per frame | Male: 0 square, 1 broad and heavy, 2 long and narrow, 3 rounded. Female: 0 heart (tapered chin), 1 oval, 2 round with soft cheeks, 3 slender with pointed chin |
| `eyeShape` | 3 | 0 round, 1 almond (raised outer corner), 2 hooded (skin fold over the lid, narrow slit) |
| `browStyle` | 3 | Male: 0 flat heavy, 1 stern (inner end drops), 2 rugged (one row of arch). Female: 0 soft arch, 1 high arch, 2 straight fine with lifted outer end |
| `noseStyle` | 3 | Male: 0 straight, 1 broad blunt, 2 aquiline bridge. Female: 0 button, 1 fine straight, 2 upturned |
| `mouthStyle` | 3 | Male: 0 thin line (determined: faint smirk), 1 wide firm with a down corner, 2 half smile. Female: 0 full lips, 1 small pout, 2 wide with lifted corners. Open-mouth expressions (happy) widen or narrow by style |
| `facialHair` | 4, male only | 0 none, 1 stubble (dither over the jaw band and upper lip), 2 short beard (jaw band, sideburn and moustache), 3 moustache and goatee. Coloured from the hair colour; clipped to the face outline |
| `mark` | 5 | 0 cheek plaster (default), 1 none, 2 freckles, 3 small scar across the near cheek, 4 beauty mark |
| `hairStyle` | 6 per frame | see below |
| `skinTone` | 8 | palette below |
| `hairColor` | 8 | palette below |
| `eyeColor` | 6 | palette below |

All features are expression-aware: the eye silhouette is used by open eyes and decides the fold on closed ones; the
brow table has a row per expression; mouths have explicit happy, strain, hurt and sleep forms. Blink uses the closed
eye (lashes on the female frame). The far-side flip is the whole-sprite mirror, so features mirror with it. At
`detail` 2 each feature adds half-pixel work (lid shade, lashes, catch-lights, nose and cheek highlights, lip gloss).

## Hairstyles

Each style has `back` (behind the face), `crown` (shell over the skull, before the headband), `fringe` (locks over the
headband and face, after it) and an optional `front` (hair that hangs clear of any head item). Tips move with `wob`
(a sine per wobble index), `gust` and the follow-through spring `fy`.

| Index | Male | Female |
|---|---|---|
| 0 | short messy crop (the original crown) | high ponytail, tail arcs back and lifts in wind |
| 1 | swept back, short nape tail | side braid over the shoulder (`front`) |
| 2 | undercut: tall textured top, stubble-toned sides | bob with face-framing curtain |
| 3 | top knot with tie | long loose hair, hem waves in wind |
| 4 | shoulder-length, tied, side-parted fringe | bun with tie |
| 5 | shaved sides, central ridge, braid | pixie: feathered crop, tapered sideburns |

### Under head-slot items (`env.headGear`)

- `helm` and `hood`: no crown, no fringe (the item covers the skull). Back hair that hangs below the rim still draws
  for `helm` (ponytail root drops to 0.5 R lower, long hair, braid, tail); knots and buns are hidden. `hood` hides all hair.
  The `front` layer (side braid) draws under a helm and is hidden by a hood.
- `circlet`: hair draws in full; the circlet sits on top.
- The headband draws in every case (a helm or hood covers it by being painted after the head).
- Gear is found from `look.layers`: a `proc:head.<id>` layer on the `head` bone, shape from `resolveStyle`.

## Palettes (`palettes.ts`)

Skin (`SKIN_TONES`, base): 0 `#f3cfb0`, 1 `#e6b68a`, 2 `#d39a63`, 3 `#b07444`, 4 `#8a5530`, 5 `#5e3a22`,
6 `#fae2d2` (very fair), 7 `#3c2418` (deepest). Indices 0-5 are the original six.

Derived per tone (`skinFor`): `lum` (0..1), `shade` (base mixed 30% to `#2a1030`; tones with lum below 0.3 mix to the warm
`#1c0c10` instead), `blush` (`#ff5a5a` 38%, or `#c4503c` 30% when lum < 0.3), `light` rim (base mixed to `#fff0d8`,
20% plus 25% of the tone's darkness).

Hair (`HAIR_COLORS`, base; shade = 45% to `#0c0604`, light = 28% to `#c8905a`): 0 `#4b2a18`, 1 `#2a1a14`, 2 `#6b3a1e`,
3 `#7a2f1c`, 4 `#5a524a`, 5 `#1d2236`, 6 `#d1a74c` (blond), 7 `#d6dbe8` (fantasy silver-white).

Eyes (`EYE_COLORS`): 0 `#c26a22`, 1 `#6b3f22`, 2 `#3c8a5a`, 3 `#3f6fc0`, 4 `#7a8590`, 5 `#7a4fb0`.

## Artist checklist

Adding a hairstyle:
1. Add an entry to `MALE` or `FEMALE` in `head.ts` and raise `APPEARANCE_COUNTS.hairStyle[frame]`.
2. Keep the crown's lower edge on the headband line (about -0.7 to -0.86 R) so the band covers the join.
3. Keep fringe locks above the brows (y above -0.5 R) and clear of the eye window.
4. Use wobble indices on tips only; anchor points use 0.
5. Anything rising above 1.3 R or hanging behind the head must check `bandOff(h)` (helm, hood) and be skipped or lowered.
6. Check: both frames if shared, a dark and a light hair colour, helm and hood, gust, detail 1 and 2.
7. The tests in `render.head.test.ts` iterate every index; add a case under the helm test for tall or hanging styles.

Adding a face option:
1. Add the outline data (`JAW`, `NOSE`, `LIPS`) or table row (`EYES`, `BROWS`) per frame; raise the count in `APPEARANCE_COUNTS`.
2. Provide every expression: eyes (open, happy, strain, closed), brow row, mouth form. Check neutral, determined, happy, strain, hurt, sleep and blink.
3. Add a detail 2 refinement where a half pixel helps; no new colours outside `palettes.ts` derivations.
4. Check that the option changes pixels against index 0 on both frames (the test does this) and wraps modulo.
5. Facial hair stays male-only and must be clipped to `facePath`.
6. Do not change the 22 px head, the face window position or any dimension the rig tests fix.

## Status

Everything above is implemented and covered by `tests/unit/render.head.test.ts`. Planned (not built): a head grid view in
`src/render/dev/riglab.ts`; a visual check of hair under real helm and hood art; a check of deep skin tones under the
Hearth and night lighting; inspection of hair motion under gust in motion.
