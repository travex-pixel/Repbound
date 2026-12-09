# Rig specification: body frames, physique and dress

Technical reference for the hero body rig (`src/render/rig/`). Sizes are source pixels at density 1
(detail 2 paints the same shapes at twice the density). Facing is right: local +x is the front, +y runs
down the bone.

## Inputs

| Input | Source | Effect |
|---|---|---|
| frame | `appearance.frame` (`male` default, `female`) | Selects the construction table, outlines and parts |
| height | `appearance.height` 0..1 (0.5 neutral) | Scales the torso, thigh, shin, upper-arm and forearm lengths by `1 + (h - 0.5) * 0.06` (+-3%); the head never scales |
| physique | `muscleMorphOf(morphology)` | `size` and `definition` per muscle group, 0..1 |
| stage | `look.stage` 0..3 | Lengths (`STAGE_LENGTH`), slouch, stance; never widths |
| dress | `look.dress` (`gear` default) | Which base outfit is painted |
| `appearance.build` | cosmetic | Not read by the rig |

`dimsFor(morphology, stage, frame, height)` in `skeleton.ts` is the single source of body numbers; painters read
`env.dims` (shape) and `env.phys.definition` (lines). `Dims.s` echoes the clamped sizes. An aggregate `Morphology`
without `muscles` still works: `muscleMorphOf` derives the physique.

## Bones

`root, pelvis, chest, neck, head, upperArmF/B, forearmF/B, handF/B, thighF/B, shinF/B, footF/B, weapon, cape`.
Chest origin is the neck base; pelvis origin is the waist; limb bones hang from their joint. Overrides and
layers use these ids (`BODY_PART_IDS` for overrides).

## Dimension formulas

`rng([lo, hi], s) = lo + (hi - lo) * s`. Each frame has its own table (`FRAME_SPECS`); widths are the frame's base
width times a multiple.

| Group (size) | Dimension | Male | Female |
|---|---|---|---|
| arms | `aw` upper-arm full width (biceps and triceps included) | 3.6 x [0.82, 2] | 3.0 x [0.84, 1.98] |
| forearms | `fw` forearm full width | 3.2 x [0.84, 1.85] | 2.7 x [0.86, 1.76] |
| shoulders | `delt` deltoid cap radius | [2.1, 5.2] | [1.9, 4.3] |
| shoulders, back, chest | `sw` torso half width at the shoulders | 5.4 x rng([0.82, 1.9], 0.55 sh + 0.2 back + 0.25 chest) | 4.6 x rng([0.84, 1.65], same) |
| chest | `pec` front projection of the chest (px; squared chest size) | [0, 7] | [0, 6.2] |
| chest | `bust` extra front curve (px) | 0 | [1.5, 2.1] |
| back | `lat` flare past the shoulder line at the armpit (px) | [0, 3.2] | [0, 2.6] |
| core | `waist` torso half width at the waist | 4.4 x [0.86, 1.2] | 3.5 x [0.9, 1.14] |
| glutes (0.6) + thighs (0.4) | `hip` pelvis half width | 4.7 x [0.92, 1.12] | 5.5 x [0.95, 1.2] |
| glutes | `glute` projection behind the hip (px) | [0.3, 2.2] | [0.9, 3.2] |
| thighs | `tw` thigh full width at the top (quad sweep and hamstring included) | 3.9 x [0.84, 1.85] | 4.1 x [0.86, 1.8] |
| calves | `cw` calf full width at the peak | 3.1 x [0.88, 1.62] | 2.8 x [0.9, 1.56] |

Other values: `stance = (1.8 + 1.4 posture + 0.9 thighs size + frame add) * stageStance` (female add 0.5);
`slouch = (1 - posture) * 0.13 + stage slouch`; `handR = frame base + 0.5 arms`.
Lengths: `torso = (T + 0.6 core + 0.2 chest) * g`, `thighL = (L + 0.4 thighs) * g`, `shinL = (L + 0.3 calves) * g`
with `g = STAGE_LENGTH[stage] * stature`. Frame lengths (torso, thigh, shin, upper arm, forearm): male
12, 7.8, 7.8, 6.6, 6.2; female 11.4, 8.1, 8.1, 6.4, 6.0 (the same standing height).
`fArm, fFore, fChest, fLeg, fCalf` are width multiples of the frame's own base (1 at the base); they scale PNG
layers with `morph` and `body:<bone>` overrides.

## Limits

- Physique adds at most `MAX_PHYSIQUE_HEIGHT = 2` px to torso + thigh + shin (the formulas above give at most 1.5);
  head radius is fixed at `R = 11`.
- A region's width is at most `1 + MAX_WIDTH_GROWTH` = 2x the base width and at least `MIN_WIDTH` = 0.82x.
- Stage never changes a width; physique never changes a length beyond the 2 px.

## Outlines

Limbs are profile tables (`painters/shape.ts`): stations along the bone with back (-x) and front (+x) half
widths as fractions of the full width, at size 0 and size 1, interpolated by the group's size. Tables:
`UPPER_ARM_M/F`, `FOREARM_M/F`, `THIGH_M/F`, `SHIN_M/F`. Male: biceps peak on the front, triceps behind, forearm
flare, front quad sweep, calf peak behind. Female: rounder arms with a softer peak, longer taper, fuller
inner and back thigh, a higher calf. The torso is built from edge stations (`torsoEdges` in `painters/body.ts`) with
separate male and female formulas (male: shoulder shelf, pec shelf, lat flare, straight waist; female: narrow
shoulders, bust, waist drawn in, lighter lat flare). The pelvis block (`pelvisPoly`) is likewise separate per frame.

## Size and definition

Size changes the form (every width and projection above). Definition never changes a silhouette; it draws lines
and highlights on the form with `defAlpha(d)`: nothing below 0.12, full from 0.62.

| Group definition | Elements at detail 1 | Added at detail 2 |
|---|---|---|
| chest | lower pec edges, sternum (male), pec highlight | |
| core | abdominal centre line and three rows | oblique lines, row highlights |
| back | lat edge | lat highlight |
| shoulders | deltoid cap outline (alpha 0.3 + 0.7 d) | |
| arms | biceps highlight and crease, triceps edge | extra highlights |
| forearms | flexor/extensor line, highlight | back line |
| thighs | quad sweep line, highlight | hamstring and teardrop |
| calves | calf diamond split, peak highlight, shin line | shin highlight |

Fitted cloth (tunic, vest, jacket, pants that are not wide) shows the same lines at 0.4 strength.

## Dress modes

| Mode | Painted |
|---|---|
| `gear` | Stage outfit (`garbFor`) plus item layers, scarf and cape. Garments follow the frame's torso, pelvis, arm and leg outlines, so physique reads through the silhouette |
| `training` | The wear kit; today equal to `minimal` |
| `minimal` | Reference outfit: male fitted shorts, bare torso; female sports top and fitted shorts; the same simple training shoes. No stage garb, scarf, item layers, weapon or aura. Colours are fixed, so the outfit is identical on every build |

`wearKit(env)` in `painters/outfit.ts` returns `{ top, bottom, foot }` from the tables `TOPS` and `BOTTOMS` keyed
by `TrainingTop` and `TrainingBottom`; a missing entry falls back to the reference piece. To add a garment:
add one entry (`paint` in the chest bone for a top; `pelvis`, `thigh`, `shin` and `hem` for a bottom) and change
`wearKit` to read `env.app.wear` for `training`.

## Parts and overrides

Sprite id: `body:<bone>` (both frames) or `body:<bone>@<frame>` (`male`, `female`). `HeroRig.part` tries the
frame's id first, then the generic one, then paints the part. `parts.json` keys follow the same spelling
(`chest@female`); `validatePartsManifest` rejects an unknown frame or bone. An override replaces the whole painted
part including its clothing, is scaled across the bone by the bone's width multiple above, and item layers still
draw over it. Layers with `morph` are scaled the same way.

Artist checklist for a frame-specific part:
1. Draw at the frame's base width (table above, size multiple 1) and length.
2. Pivot at the same joint as the generic part.
3. Add `<bone>@<frame>` to `parts.json`, press Rescan, and read the Checks panel.
4. View in the Studio on that frame at Novice and at the matching specialist preset, in `minimal` and `gear`.
5. Confirm the other frame is unchanged (or falls back to the generic part).

## Footwork

`moveStyleFor`: `lite = clamp(0.5 * calves definition + 0.5 * leanness - 0.5, -0.5, 0.5)`; `spring += 0.3 lite`,
`stomp *= 1 - 0.3 lite` (both floored at 0). `gait`, `tempo` and the family cadence are not touched.

## Performance

Painters build outlines in a shared scratch polygon (`Poly`) and read colours from a per-skin memo
(`bodyCols`); the stage outfit is built once per look. No painter allocates per frame beyond canvas calls.

In minimal dress and training wear, idle inspection spreads the hips by up to 0.27 radians per leg as thigh size increases. This makes the leg silhouette visible between the two feet. Chest and balanced fixture outlines are compared in both outfits using differently occupied pixels divided by the larger silhouette area.
