# Rendering and asset contract

## Stage (src/render/engine/Stage.ts)

- One `<canvas>` per page (the game shares one across every tab; the Studio has its own). CSS size fills
  its host; **internal size = floor(cssW / S) × floor(cssH / S)** with pixel scale `S = 2` for hosts under
  600 CSS px wide, 3 under 1000, else 4. `image-rendering: pixelated`; `imageSmoothingEnabled = false`.
  DPR is ignored on purpose: the low-res canvas is the art style and the performance budget.
- The app column is at most 520 CSS px wide on desktop and centred (mobile-first, D2).
- Loop: `requestAnimationFrame`, `dt` clamped to 0.1 s, paused when `document.hidden`, resumed without a
  catch-up burst. Scenes: `enter(stage) · update(dt) · draw(ctx) · exit() · onTap?(x, y)` in internal px.
  `Stage.destroy()` cancels the frame, removes listeners and drops references (stress-tested).
- Frame stats (`stage.perf`: last 120 frame times, p50/p95) are exposed on `window.__REPBOUND__` in dev/test.
- Feel layer (from ASCEND, docs/ASCEND_REUSE_AUDIT.md): camera kick spring k 240 / damping 22, trauma
  shake `trauma²·5px·noise(t·28)` decaying 1.6/s, hit-stop table (normal .033 s, crit .035, heavy .06,
  kill .05, phase .1 global; global freeze ≤ 12% of any second), flash 40 ms (crit 60 ms).
  Reduced motion: no shake, hit-stop ≤ .033 s, particles × 0.4, no camera punch.
- Particles: one typed-array pool (cap 600), emit specs `{count, x, y, speed[], angle[], life[], size[],
  gravity, drag, colors[], additive}`; 1–2 px rects; `lighter` composite for embers.
- Lighting: draw the scene, then an ambient tint (`multiply`), then additive light pools (`lighter`
  radial gradients: hearth, torches, rune glow), then a vignette. Everything at internal resolution.
- Text inside the canvas is rare (damage numbers, callouts) and uses a small built-in pixel font
  (3×5 / 5×7 glyph bitmaps), never anti-aliased system text. All UI text is DOM.

## Hero rig (src/render/rig)

- Faces right; `facing = -1` mirrors. ~50 internal px tall at morphology 0 (chibi: head ≈ 1/3).
- Bones (`BoneId`): root → pelvis → chest → neck → head; chest → upperArmF/B → forearmF/B → handF/B
  → weapon (in handF); pelvis → thighF/B → shinF/B → footF/B; chest → cape. Local space: origin at the
  joint, +y down the bone, +x to the hero's front.
- Pose channels (Float32Array, adapted from ASCEND's 15-channel pose): rootX, rootY, lean, chest, head,
  armF0, armF1, armB0, armB1, legF0, legF1, legB0, legB1, weapon, squash. Clips are keyframes
  `{t, pose, ease}` with optional events (`contact`). Channels blend toward targets with
  `cur = tgt + (cur − tgt)·e^(−λ·dt)` (λ per clip; snaps on attack/hit/dodge entry).
- Clips (minimum): idle (breathe, weight shift), blink (face layer), walk, run, windupLight, strikeLight,
  windupHeavy, strikeHeavy, recover, dodge, block, hit, stagger, victory, defeat, cast (signature
  charge), sit, sleep, stretch, sharpen, practise, inspect, cheer, transform.
- Morphology changes part **widths and offsets**, never the face: arm/forearm thickness (armMass),
  torso width and chest depth (chestMass, shoulderWidth), thigh/calf thickness (legMass), waist
  (leanness), stance width and spine straightness (posture). Bounded: max +60% width.
- Draw order back → front: cape, back arm (upper, fore, hand), back leg, pelvis, torso, front leg, neck,
  head (hair back, face, eyes, hair front, headband), front arm, weapon, front hand.
- Every part is drawn by a **part source**: `proc:<painterId>` (a function drawing in bone space with
  `{morph, palette, stage, appearance, t}`) or `png:<asset path>` (an image with a pivot, optionally
  scaled on the thickness axis by morphology). Item layers are drawn at their bone with their `z`
  relative to the body part. The stage base outfit is chosen by the renderer from `stage` + `palette`.
- Identity (never changes with stage): messy spiky hair (palette by appearance), headband, red scarf,
  determined eyes with a highlight, cheek plaster. Stage changes: outfit craftsmanship, physique, posture,
  aura (embers / wind ribbons / lotus motes by family), and idle bearing.

## Assets (data-driven; no gameplay code names a path)

```
assets/                         (repository root; bundled by Vite with import.meta.glob)
  characters/hero/parts.json    optional PNG overrides of body painters
  equipment/<item-id>/item.json an ItemDef (+ sprite metadata) — dropping a folder adds an item
  equipment/<item-id>/*.png     the item's layer sprites
  environments/  ui/  vfx/  audio/   (reserved; same conventions)
  templates/                    PNG templates with pivot marks, exported from the Studio
```

Sprite id `png:equipment/<item-id>/<file>.png`; sprite metadata `{ "pivot": [x, y], "size": [w, h] }`
in internal pixels (1 sprite px = 1 internal px). PNGs are RGBA with transparent backgrounds.
`npm run validate:assets` checks JSON shape, unique ids, files exist, PNG dimensions match `size`, pivots
inside the image, bones valid, slots valid, stats in range, layers present for the slot.
