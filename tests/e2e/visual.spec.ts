import { test, expect, type Page } from '@playwright/test';
import { bootDemo, expectClean, freezeAndStep, gotoTab, openApp, watch } from './helpers';

// Visual regression on a frozen canvas: the clock is fixed through the hook, the ticker is stopped and
// a fixed number of frames is stepped, so two runs render identical pixels. Baselines are for software
// rendering (SwiftShader) in Chromium; regenerate with `npx playwright test visual --update-snapshots`.
// DOM animations are disabled by toHaveScreenshot; text caret is hidden.

const opts = { animations: 'disabled' as const, caret: 'hide' as const };

/** Deterministic page: seeded Math.random, and the canvas frozen the moment the hook appears. */
async function deterministic(page: Page) {
  await page.addInitScript(() => {
    let a = 0x9e3779b9;
    Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const poll = () => {
      const c = (window as unknown as { __REPBOUND_TEST__?: { canvas?: { freeze(o: boolean): void } } }).__REPBOUND_TEST__?.canvas;
      if (c) c.freeze(true); else requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
}

async function settle(page: Page, frames = 40) {
  await page.waitForTimeout(700); // scene swap + dock settle
  await freezeAndStep(page, frames);
  await page.waitForTimeout(100);
}

test('title', async ({ page }) => {
  const errors = watch(page);
  await deterministic(page);
  await openApp(page, { fixedClock: true });
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await settle(page);
  await expect(page).toHaveScreenshot('title.png', opts);
  expectClean(errors);
});

test('hearth with a demo hero', async ({ page }) => {
  const errors = watch(page);
  await deterministic(page);
  await bootDemo(page, { fixedClock: true });
  await settle(page);
  await expect(page).toHaveScreenshot('hearth.png', opts);
  expectClean(errors);
});

test('arena', async ({ page }) => {
  const errors = watch(page);
  await deterministic(page);
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'arena');
  await settle(page);
  await expect(page).toHaveScreenshot('arena.png', opts);
  expectClean(errors);
});

test('battle frozen mid-fight at a fixed step count', async ({ page }) => {
  const errors = watch(page);
  await deterministic(page);
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'arena');
  await page.waitForTimeout(500);
  // Freeze before the fight starts so the battle scene is built paused and advances only by step().
  await page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { canvas: { freeze(o: boolean): void } } }).__REPBOUND_TEST__.canvas.freeze(true));
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  await page.waitForTimeout(300);
  await freezeAndStep(page, 150); // 2.5 s of battle at 60 fps
  await page.waitForTimeout(150);
  await expect(page).toHaveScreenshot('battle-mid.png', {
    ...opts,
    // The HUD mirrors the canvas through React state; both advance only on step().
  });
  expectClean(errors);
});

