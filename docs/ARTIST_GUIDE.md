# Artist guide

For pixel artists. You do not need to write code. You add a folder of PNGs and one small text file, press a
button, and your item appears on the animated hero.

## The five-minute path

1. Make a starter folder: `npm run new:item -- ember-hood head` (an id, then a slot). It writes the folder,
   a template `item.json` and blank PNGs of the right size. (Or copy an existing folder by hand.)
2. Paint into the PNGs. Keep the sizes the same, or change the sizes in `item.json` to match.
3. Start the game's dev server (`npm run dev`) and open `http://localhost:3000/artist-preview`.
4. Choose your item in **Equipment**, or open `/artist-preview?equip=ember-hood` to have it equipped already.
5. Edited a PNG or `item.json`? Press **Rescan**. No page refresh and no build.
6. Run `npm run validate:assets`. It must say `PASS`.

## Folder layout and naming

```
public/assets/
  equipment/
    dusk-mantle/            <- folder name = item id
      item.json             <- required
      mantle.png            <- every PNG named in item.json
      mantle.pxl            <- optional text source (ignored by the game)
  characters/hero/parts.json   <- optional body-part overrides (see below)
  templates/ environments/ ui/ vfx/ audio/   <- reserved for later
```

- Folder names: lowercase letters, digits and single hyphens (`ember-hood`, not `Ember_Hood`).
- The `id` inside `item.json` must equal the folder name. Two items cannot share an id, and an id may not
  match a built-in item.
- PNG file names are plain (no folders), end in `.png`, and are case-sensitive: `Cape.png` is not `cape.png`.

## item.json

```json
{
  "id": "dusk-mantle",
  "name": "Dusk Mantle",
  "slot": "back",
  "rarity": "uncommon",
  "family": "flow",
  "stats": { "hp": 6, "stamina": 3 },
  "description": "Dyed the colour of the hour after the forge goes quiet.",
  "unlock": { "kind": "level", "level": 5 },
  "sprites": { "mantle.png": { "pivot": [17, 1], "size": [18, 24] } },
  "layers": [
    { "bone": "cape", "sprite": "png:equipment/dusk-mantle/mantle.png", "z": -1, "morph": false }
  ]
}
```

| Field | Meaning |
|---|---|
| `id`, `name`, `description` | Required. Description is one or two lines of flavour. |
| `slot` | `weapon`, `head`, `body`, `arms`, `legs`, `feet` or `back`. |
| `rarity` | `common`, `uncommon`, `rare`, `epic`, `legendary`. |
| `family` | Optional: `iron`, `gale` or `flow`. |
| `weaponKind` | Weapons only: `sword`, `hammer`, `axe`, `twinblades`, `staff`, `fists`. It changes how attacks look. |
| `stats` | Small bonuses only. Maximums: hp 60, atk 15, def 12, stamina 30, crit/dodge/spd 0.08. Use `{}` for none. |
| `unlock` | `{ "kind": "starter" }`, `{ "kind": "level", "level": 5 }`, `{ "kind": "familyTier", "family": "iron", "tier": 2 }` (tier 1 to 3), `{ "kind": "boss", "bossId": "..." }` or `{ "kind": "milestone", "id": "..." }`. |
| `sprites` | One entry per PNG: `pivot` `[x, y]` and `size` `[width, height]`, in pixels. `size` must equal the real PNG size. |
| `layers` | Which bone each sprite is stuck to (below). `sprite` is `png:equipment/<id>/<file>.png`, or `proc:<name>` to reuse a built-in procedural painter. `z` runs from -3 (behind the body part) to 3 (in front). `morph: true` stretches armour with the hero's body shape; leave it off for rigid things like weapons and capes. `tint` (optional, `#rrggbb`) recolours a `proc:` sprite. |

Each slot may use only some bones, and needs at least one layer on its main bone:

| Slot | Allowed bones | Main bone |
|---|---|---|
| weapon | weapon, handF, handB | weapon |
| head | head, neck | head |
| body | chest, pelvis, neck, upperArmF, upperArmB | chest |
| arms | upperArm, forearm, hand (F and B) | upperArmF, forearmF or handF |
| legs | pelvis, thighF/B, shinF/B | thighF, thighB or pelvis |
| feet | footF/B, shinF/B | footF or footB |
| back | cape, chest | cape |

## Bones and pivots

The hero faces right. Each bone has an origin at its joint; the bone's +y runs down the limb (for the
weapon, toward the tip) and +x points to the front. The game draws your PNG so that the pixel at `pivot`
lands exactly on that origin.

```
 PNG (18 x 24), pivot [17, 1]          on the hero (faces right ->)

  0         17                                  head
  +---------*--  <- y = 1                      ( o )
  |         .|                              nape *====  <- cape bone origin
  |  cloak  .|    the * pixel sits on         /  |
  |  hangs  .|    the nape; the cloak    cloak  chest
  |  here   .|    trails behind (-x)      hangs    |
  +----------+    and down (+y)          behind   pelvis
```

Rules of thumb:

- Pivot at the joint, not the middle of the picture. A helm pivots at the neck, a sword at the grip, a
  boot at the ankle.
- `[0, 0]` is the top-left pixel. The pivot may sit on the edge but not outside the image.
- Draw the item as it looks with the hero in the idle pose; the rig rotates your sprite with the bone.
- Bone origins by name: `chest` at the shoulders, `neck`/`head` at the neck, `upperArm` at the shoulder,
  `forearm` at the elbow, `hand` at the wrist, `thigh` at the hip, `shin` at the knee, `foot` at the ankle,
  `weapon` at the gripping hand, `cape` at the nape.

For scale: the hero is about 60 px tall, the torso 12 px, the head about 22 px wide.

## Size limits and palette

- PNG must be RGBA with a transparent background. One sprite pixel is one game pixel; never export
  upscaled.
- Keep each sprite small, ideally under 32 x 32 (the Dusk Mantle is 18 x 24). Weapons may be up to about 28
  px long. The validator checks that the PNG size matches the manifest; it does not set a maximum, but the
  hero's drawing area is 128 x 112 px, so anything larger is clipped.
- Style: a clean 1 px ink outline (`#16110e`), one cel-shadow tone and one highlight per colour. No
  anti-aliasing, no gradients, no semi-transparent edge pixels.
- "Ink & Ember" palette anchors (docs/ART_DIRECTION.md): ink `#16110e`, parchment `#f1e6d2`, hearth ember
  `#e2703a`, gold `#e8b75a`. Iron: bronze `#b8743a`, dark steel `#4a5160`. Gale: teal `#3fb8b0`, silver
  `#c9d3d8`. Flow: ivory `#efe6cf`, gold `#d9a945`, violet `#8e6fc4`. The hero's own scarf is red `#c0392b`;
  avoid it so your item does not blend in.

### Drawing from text

If you like typing pixels, write a `.pxl` file and convert it:

```
npx tsx scripts/pixels-to-png.ts mantle.pxl mantle.png
```

A `.pxl` starts with palette lines (`a = #3b2a1e`, `. = transparent`), then rows of characters, all the same
length. Keeping the `.pxl` next to the PNG is fine: the validator and the game ignore it.

## Running the Studio

`npm run dev`, then `/artist-preview`. You get:

- the hero animating at true pixel scale (1x, 2x, 4x), with plain, checker, hearth and arena backgrounds;
- every clip, family palette, stage 0 to 3, body shape, skin tone, facing and expression;
- Equipment pickers for every slot, built-in and artist items together;
- **Side by side**: your item beside a built-in item for the same slot;
- **Checks**: problems in plain words, with what to fix;
- **Rescan**: reads the folders again without refreshing the page.

URL shortcuts: `?equip=id1,id2`, `?clip=walk`, `?zoom=2`.

## The validator

`npm run validate:assets` prints `PASS` or `FAIL` and one line per problem. Every message starts with the
file it is about.

| Message says | It means | Fix |
|---|---|---|
| `not valid JSON` | A missing comma, quote or bracket in `item.json`. | Fix the typing slip; a JSON checker helps. |
| `id "x" must match the folder name "y"` | Folder and `id` differ. | Make them the same. |
| `must be kebab-case` | Capitals, spaces or underscores in the id. | Lowercase letters, digits, single hyphens. |
| `duplicate item id` / `already a built-in item` | Another item already uses it. | Choose a new id. |
| `slot "x" is not valid - did you mean ...` | Misspelt slot. | Use the suggestion. |
| `layer N uses bone "nek" - did you mean "neck"?` | Misspelt bone. | Use the suggestion. |
| `... which a head item cannot use` | The bone does not belong to that slot. | See the slot table above. |
| `a body item needs at least one layer on "chest"` | No layer on the slot's main bone. | Add one. |
| `references "x.png" but it is not listed in "sprites"` | A layer names a PNG you did not describe. | Add it to `sprites`. |
| `sprite file "x.png" was not found` / `file is missing` | The PNG is not in the folder, or the name differs (capitals count). | Fix the name or add the file. |
| `image is 16x18 but the manifest says size [14, 22]` | PNG and manifest disagree. | Change `size` or re-export. |
| `PNG has no transparency` | Exported without an alpha channel. | Export RGBA with a transparent background. |
| `pivot [x,y] is outside the WxH image` | Pivot off the picture. | Move it inside. |
| `stat "hp" is 99, above the allowed maximum` | Bonus too large. | Lower it. |
| `unlock ...` | The unlock is missing or wrong. | Copy one of the forms above. |

The Studio runs the same checks when it loads (its **Checks** panel). An item with a problem is skipped
rather than crashing the game.

## Replacing body parts: parts.json

`public/assets/characters/hero/parts.json` starts as `{ "parts": {} }`. To replace one of the hero's painted
body parts with your own PNG, add an entry keyed by the part:

```json
{
  "parts": {
    "chest": { "file": "chest.png", "pivot": [8, 2], "size": [16, 18] },
    "chest@female": { "file": "chest-f.png", "pivot": [7, 2], "size": [15, 18] }
  }
}
```

- **Parts**: `head`, `chest`, `pelvis`, `cape`, `upperArmF`, `forearmF`, `handF`, `upperArmB`, `forearmB`,
  `handB`, `thighF`, `shinF`, `footF`, `thighB`, `shinB`, `footB` (F = front, B = back). Any other key is
  rejected with the list of valid ones.
- **Space**: the pivot is the joint the part hangs from (the shoulder for `upperArmF`, the neck base for
  `head`). +y runs down the bone, +x towards the hero's front (the hero faces right). 1 PNG pixel = 1 internal
  pixel; the hero is roughly 50–60 px tall depending on build.
- **Frames**: the hero has a male and a female body, each painted separately. A plain key (`chest`) replaces
  the part on both frames. `chest@female` or `chest@male` replaces it on that frame only and is tried first,
  so you can supply one frame, or a generic part plus one exception. Any part id takes the suffix. The
  Checks panel names a wrong frame (`chest@other`) and lists the valid spellings.
- **Morphology**: arm, forearm, chest, thigh and calf parts are stretched across the bone by that muscle
  group's width (about 0.82× at size 0 up to about 2× at size 1; see `docs/RIG_SPEC.md`), so paint them at the
  frame's base width and keep detail that survives a horizontal stretch. Female-frame parts are scaled against
  the female base, not the male one.
- **Checklist for a frame-specific part**: draw it at the frame's base dimensions (RIG_SPEC table), set the
  pivot at the same joint as the generic part, keep the body-part height within the bone length, check it in
  the Studio on both frames at physique presets Novice and Arm (or Leg), and in the `minimal` dress, which
  shows the part with no clothing on it.
- **What it replaces**: the whole painted part, including the base outfit on it. Equipment layers still
  draw on top. A `head` override replaces the face, hair, headband and expressions, which are the hero's
  identity: only do that with a full set of faces in mind.
- The file lives in `public/assets/characters/hero/`. Validation checks the key, the shape, the PNG size and
  that the file exists. The game and the Studio both preload overrides and pass them to the rig
  (`tests/unit/render.rig.test.ts` checks a `chest` PNG replaces the painted chest in Chromium).

## In production

Nothing is read from disk at run time. `npm run build` first runs `scripts/asset-index.ts`, which writes
`public/assets/index.json` (every manifest plus the list of PNGs). The game and the Studio load that file.
In development a route (`/api/dev/assets-index`) rebuilds the same index on every request, which is why
Rescan works. So: add or change files, run `npm run validate:assets`, commit, and the next build ships
them. A bad item is skipped and reported, never fatal.

## Equipping your item in the real game

The Studio puts artist items into the item catalogue while it is open. Whether the game registers them at
start-up (so players can unlock and equip them) is wired by the developers, not by you. Not verified in
this guide: unlock and equip of an artist item inside the main game.

## What was and was not verified

Verified (run in this repository): the Dusk Mantle validates, loads, equips and animates in the Studio at
390 x 844 and 1280 x 800 (screenshots in `docs/qa/`), `npm run new:item` produces folders that pass
validation for every slot, and Rescan picks up changes without a page reload.

Not verified: editing a PNG and seeing the new pixels after Rescan on a real browser cache (the Studio asks
for a fresh copy, but only the first load was tested); production builds serving items to the live game;
how the ink outline treats item sprites at the very edge of the 128 x 112 drawing area; Windows and Safari.
