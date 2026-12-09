import { test, expect, type Page } from '@playwright/test';
import { bootDemo, creations, expectClean, gotoTab, stats, watch, type CanvasStats } from './helpers';

// Headless software rendering (SwiftShader): frame times here are relative, not device truth.

const heap = (page: Page) => page.evaluate(async () => {
  const w = window as unknown as { gc?: () => void };
  const used = () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? -1;
  const hadGc = typeof w.gc === 'function';
  if (hadGc) { w.gc!(); await new Promise((r) => setTimeout(r, 50)); w.gc!(); }
  return { usedMB: +(used() / 1048576).toFixed(2), forcedGc: hadGc };
});

const snapshot = async (page: Page) => {
  const s: CanvasStats = await stats(page);
  return { creations: await creations(page), textures: s.textures, sceneObjects: s.sceneObjects, scene: s.scene, p50: s.p50, p95: s.p95, frames: s.frames, heap: await heap(page) };
};

async function battle(page: Page, mode: 'skip' | 'play') {
  // After the first victory the Arena shows Prepare, and Fight lives in the Prepare sheet.
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  if (mode === 'skip') await page.getByTestId('btn-skip').click();
  else { await page.getByTestId('speed-4').click(); }
  await expect(page.getByTestId('battle-results')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('btn-results-done').click();
  await expect(page.getByTestId('btn-prepare')).toBeVisible();
}

test('30 Hearth/Arena round trips, then 20 boss battles: no canvas churn, textures return to baseline', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors = watch(page);
  await bootDemo(page, { fixedClock: true });

  // Warm-up: one round trip and one battle, so lazy caches are populated before the baseline.
  await gotoTab(page, 'arena'); await battle(page, 'skip'); await gotoTab(page, 'hearth');
  await page.waitForTimeout(600);
  const base = await snapshot(page);
  expect(base.creations).toBe(1);

  const t0 = Date.now();
  for (let i = 0; i < 30; i++) {
    await gotoTab(page, 'arena');
    await page.waitForTimeout(80);
    await gotoTab(page, 'hearth');
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(600);
  const afterTabs = await snapshot(page);
  const tabsMs = Date.now() - t0;

  await gotoTab(page, 'arena');
  const t1 = Date.now();
  const played: number[] = [];
  for (let i = 0; i < 20; i++) {
    const mode = i % 7 === 3 ? 'play' : 'skip'; // battles 4, 11, 18 play to the end at speed 4
    if (mode === 'play') played.push(i + 1);
    await battle(page, mode);
  }
  const battlesMs = Date.now() - t1;
  expect(played.length).toBeGreaterThanOrEqual(3);
  await gotoTab(page, 'hearth');
  await page.waitForTimeout(600);
  const afterBattles = await snapshot(page);

  const report = { base, afterTabs, afterBattles, tabsMs, battlesMs, playedBattles: played };
  console.log('STRESS ' + JSON.stringify(report));
  await info.attach('stress.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });

  for (const s of [afterTabs, afterBattles]) {
    expect(s.creations, 'canvas created exactly once').toBe(1);
    expect(s.textures, 'live textures within +2 of baseline').toBeLessThanOrEqual(base.textures + 2);
  }
  expect(afterBattles.sceneObjects).toBeLessThanOrEqual(base.sceneObjects + 50);
  expectClean(errors);
});

test('WebGL context loss: counted, canvas recovers, frames advance, no errors', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await bootDemo(page, { fixedClock: true });
  const before = await stats(page);
  const ok = await page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { canvas: { loseContext(ms: number): boolean } } }).__REPBOUND_TEST__.canvas.loseContext(200));
  expect(ok, 'WEBGL_lose_context extension available').toBe(true);
  await expect.poll(async () => (await stats(page)).contextLosses, { timeout: 10_000 }).toBe(before.contextLosses + 1);
  await expect.poll(async () => (await stats(page)).contextLost, { timeout: 10_000 }).toBe(false);
  const restored = await stats(page);
  await expect.poll(async () => (await stats(page)).frames, { timeout: 10_000 }).toBeGreaterThan(restored.frames + 10);
  expect(await creations(page)).toBe(1);
  // The UI still works after recovery.
  await gotoTab(page, 'arena');
  await expect(page.getByTestId('btn-prepare')).toBeVisible();
  console.log('CONTEXT ' + JSON.stringify({ before: before.contextLosses, after: (await stats(page)).contextLosses }));
  expectClean(errors);
});
