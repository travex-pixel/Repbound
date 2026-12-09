# REPBOUND assets (for the artist)

Drop files here; the game picks them up with no code change. Everything is bundled when the game is built.

## Folders
- `equipment/<item-id>/item.json` + the item's `.png` files. One folder per item. The folder name is the item id: lowercase, digits and hyphens only (`ember-scarf`).
- `characters/hero/parts.json` optional PNG replacements for body parts. Starts empty: `{ "parts": {} }`.
- `environments/`, `ui/`, `vfx/`, `audio/` reserved for later; same rules.
- `templates/` PNG templates with pivot marks.

## PNG rules
RGBA with a transparent background. One sprite pixel is one game pixel. Each file's size and pivot (the point that sits on the bone, in pixels from the top-left) are written in `item.json`.

## Adding an item
1. Make a folder `equipment/<item-id>/` and put your PNGs in it.
2. Copy `item.json` from another item (or `tests/fixtures/assets/valid/equipment/ember-scarf/item.json`) and edit it:
   - `slot`: weapon, head, body, arms, legs, feet or back. `rarity`: common, uncommon, rare, epic, legendary.
   - `stats`: small bonuses only (hp up to 60, atk 15, def 12, stamina 30, crit/dodge/spd 0.08).
   - `sprites`: each PNG file with its `pivot` [x, y] and `size` [w, h].
   - `layers`: which bone each sprite attaches to (`"sprite": "png:equipment/<item-id>/<file>.png"`), and `z` from -3 (behind) to 3 (in front). A head item needs a `head` layer, a weapon a `weapon` layer, and so on.
3. Run the checker.

## Check your work
```
npm run validate:assets
```
It prints PASS or FAIL and lists every problem with the file name and a suggestion (for example `bone "nek" - did you mean "neck"?`).

## Pixel-grid helper
Small sprites can be written as text (`.pxl`: palette lines like `a = #3b2a1e`, `. = transparent`, then rows of characters) and converted:
```
npx vite-node scripts/pixels-to-png.ts in.pxl out.png
```
