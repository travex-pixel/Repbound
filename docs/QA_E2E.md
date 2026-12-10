# End-to-end suite (T14)

Playwright 1.63, `tests/e2e/`. Headless software rendering (SwiftShader, no GPU): frame times and heap
numbers are relative to this container, not device truth.

## Commands
- `npm run test:e2e` runs everything. `npm run test:e2e:critical` runs the `@critical` journey and offline-shell cases.
- The config builds once (`tsx scripts/asset-index.ts && NEXT_PUBLIC_TEST_HOOKS=1 next build --webpack`) and
  serves with `next start -p 3301` (`E2E_PORT` to change). An already-running server on that port is reused,
  so for fast iteration start it yourself and keep it. `E2E_DEV=1` uses `next dev --webpack` instead.
- Single spec: `npx playwright test visual --project=chromium`. Update baselines: add `--update-snapshots`.
- `E2E_STRICT=1` makes screenshot comparison pixel-exact (default tolerance: 0.2% of pixels).
- `workers: 1`, so timing and heap numbers are comparable between specs.
- Asset index: `public/assets/index.json` is generated (gitignored). A server started without it gives 404s
  in the console, which the specs treat as errors.

## Projects
- `chromium`: all specs, with `--js-flags=--expose-gc` (forced GC before heap readings).
- `webkit`: journey only. The spec skips with "blocked: the WebKit browser is not installed" when the
  browser is missing. WebKit has not been run here (NOT VERIFIED).

## Specs
| spec | covers |
|---|---|
| `journey.spec.ts` (@critical) | 390x844, taps only: title, name, look, premise, sample session, Forge it, forge gains, equip prompt, Arena, fight (speed 4, played to the end), results, Hearth; then flush and reload: workouts, hero name and equipped item identical; storage backend `indexeddb`; one canvas; page and console errors empty. Screenshots `docs/qa/e2e-journey-*.png`. |
| `pwa.spec.ts` (@critical) | Visit the running app online, wait for service-worker control, then reopen the shell offline. |
| `viewports.spec.ts` | 360x800, 390x844, 430x932, 768x1024, 1280x800 x Hearth/Train/Arena/Friends with a demo hero: no horizontal scroll, canvas host fills the app column (the column is capped at 520 CSS px), Pixi canvas fills the host, no errors. The spec checks the visible controls on the tab screens and reports undersized targets. It does not open the Settings sheet. Screenshots `docs/qa/e2e-viewport-<w>x<h>-<tab>.png`, canvas frozen. |
| `stress.spec.ts` | 30 Hearth/Arena round trips, 20 boss battles (17 skipped, 3 played at speed 4), canvas creations, textures, scene objects, JS heap, p50/p95; then `loseContext(200)`. |
| `visual.spec.ts` | `toHaveScreenshot` baselines in `tests/e2e/__screenshots__/visual.spec.ts/`: title, hearth, arena, battle mid-fight (150 steps of 1/60 s). |
| `reduced-motion.spec.ts` | `prefers-reduced-motion: reduce`: full onboarding forge, equip prompt and a battle; a later boss battle. |
| `studio.spec.ts` | pre-existing Artist Studio spec, unchanged. |

## Why the visual baselines are stable
The hook's `freeze` stops the ticker, `step(n, 1/60)` advances exactly n frames. Frames that run in real time
before the freeze made the first attempt flaky (2 of 4 specs differed by 700 to 2400 pixels between runs). The
spec now seeds `Math.random` and freezes the canvas as soon as the hook appears, so each scene is built frozen
and advances only by `step`. The clock is fixed with `clock.set`. Result: pixel-exact (`E2E_STRICT=1`) on two
consecutive runs, plus four runs at the default tolerance. Baselines are Chromium + SwiftShader only; another
GPU or Chromium version needs regenerated baselines.

## Notes for tests
- After a boss is defeated, the Arena shows Prepare, and Fight is inside the Prepare sheet. During onboarding Fight is direct.
- The test hook exists in dev builds or builds with `NEXT_PUBLIC_TEST_HOOKS=1`.

## Results
See the final report of T14 for durations, leak numbers and defects; numbers are not duplicated here so they cannot go stale.
