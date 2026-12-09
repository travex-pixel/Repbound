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

## Pixi composition (src/render/pixi, D13, D18)

- **One persistent Pixi Application** (`GameCanvas`) for the whole game: a single WebGL context created
  once per page (`acquireGameCanvas` with a deferred release, so React Strict Mode's remount reuses it).
  The canvas moves between hosts; it is never recreated on Hearth ↔ Arena.
- Internal resolution as above (CSS ÷ S, DPR-independent); `antialias: false`, nearest sampling.
- Scenes implement `PixiScene` (`mount · update(dt, t) · resize · setQuality · tap · contextRestored ·
  destroy`). Each scene gets its own root container and `TextureOwner`; both are destroyed with it.
  Scene swaps cross-fade (0.22 s; a cut under reduced motion). Requests the current scene can show are
  applied in place: Hearth ↔ Forge ↔ look preview, Arena ↔ battle ↔ rivals.
- Environments are Canvas2D painters (`src/render/env`) described as depth layers. `EnvView` merges
  adjacent layers of the same kind into one texture: static runs are baked once, dynamic runs are
  repainted per frame (once only on the Saver preset). Multiply light layers stay multiply sprites.
- Characters: `HeroRig.draw` (shadow, aura, post pass) into a per-actor canvas, uploaded each frame as a
  texture. The boss likewise. Particles and pixel-font words share one FX canvas. A Pixi Graphics layer draws the boss wind-up lane between the floor and the fighters.
- Close-ups use an **integer 2× zoom** of the world (character creation, the Forge), never fractional
  scale at rest; the hero's feet are framed above the UI sheet. Tabs with a dock (Train, Arena, Friends)
  raise the floor line to ~47% of the height.
- Pause when hidden (ticker stops on `visibilitychange`), `webglcontextlost` → pause, `restored` →
  resume (Pixi re-uploads canvas sources). Quality presets: High / Balanced / Saver (30 fps cap, fewer
  particles, static environment) and Auto, which drops a level only after two consecutive 90-frame
  windows with p95 frame time over budget × 1.25 and climbs back after eight fast windows.
- Test hooks (development, or builds with `NEXT_PUBLIC_TEST_HOOKS=1`): `window.__REPBOUND_TEST__.canvas`
  `freeze · step(frames, dt) · stats() · loseContext(ms) · creations() · textures()`.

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
  (leanness), stance width and spine straightness (posture). Range 0.82×–1.6× of the base frame
  (morphology 0 is slimmer than the base; max +60% width).
- Pose has a 16th channel `toe` (appended; clips that do not set it are unchanged); grounding uses the toe
  tip and heel. `renderToCanvas({ detail: 1 | 2 })` and `renderPortrait()` paint the same parts at 2×
  source density (more face pixels) for close inspection; the post pass still applies.
- Family movement (`style.ts`): Iron low, wide, sinking, two-handed carry; Gale on the toes, forward lean,
  bounce, long stride; Flow tall, centred, calm sway, fluid guard. Guarded by silhouette tests in
  Chromium (`tests/unit/render.rig.test.ts`): same outfit, no aura, XOR of alpha silhouettes over the
  larger one — idle pairs ≥ 0.40, run pairs ≥ 0.15, each stage step ≥ 4% (Flow ≥ 6.5%), morphology
  extremes ≥ 30%.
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
public/assets/                  (served as /assets/…; indexed by scripts/asset-index.ts at build, D15)
  characters/hero/parts.json    optional PNG overrides of body parts (sprite id body:<part>)
  equipment/<item-id>/item.json an ItemDef (+ sprite metadata) — dropping a folder adds an item
  equipment/<item-id>/*.png     the item's layer sprites
  environments/  ui/  vfx/  audio/   (reserved; same conventions)
  templates/                    PNG templates with pivot marks, exported from the Studio
```

Sprite id `png:equipment/<item-id>/<file>.png`; sprite metadata `{ "pivot": [x, y], "size": [w, h] }`
in internal pixels (1 sprite px = 1 internal px). PNGs are RGBA with transparent backgrounds.
`npm run validate:assets` checks JSON shape, unique ids, files exist, PNG dimensions match `size`, pivots
inside the image, bones valid, slots valid, stats in range, layers present for the slot.
