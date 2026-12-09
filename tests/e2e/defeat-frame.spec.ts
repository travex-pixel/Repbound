import { expect, test } from '@playwright/test';
import { runBattle } from '../../src/core/combat/sim';
import { hashSeed } from '../../src/core/rng';
import type { BattleSetup } from '../../src/core/types';
import { enterDemo, gotoTab, openApp, setClock } from './helpers';

test('a defeated hero fits inside the phone results frame', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await openApp(page, { fixedClock: true });
  await enterDemo(page, 'day1');
  await gotoTab(page, 'arena');
  const { setup, slot, count } = await page.evaluate(() => {
    const store = (window as unknown as { __REPBOUND_TEST__: { store: {
      bossSetup(tier: number, seed: number): BattleSetup;
      getState(): { save: { slot: string; battles: unknown[] } };
    } } }).__REPBOUND_TEST__.store;
    const { slot, battles } = store.getState().save;
    return { setup: store.bossSetup(1, 0), slot, count: battles.length };
  });
  // Select a reproducible clock for a normal losing result, then use the actual buttons.
  const seconds = Array.from({ length: 60 }, (_, i) => `2026-12-09T09:00:${String(i).padStart(2, '0')}+10:00`);
  const losingTime = seconds.find(time =>
    runBattle({ ...setup, seed: hashSeed(slot, 'boss1', count, time) }).winner === 'b');
  expect(losingTime).toBeDefined();
  await setClock(page, losingTime!);
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('speed-4').click();
  await expect(page.getByTestId('result-title')).toHaveText('Defeat', { timeout: 60_000 });
  await page.screenshot({ path: testInfo.outputPath('defeat-frame.png') });
  await expect.poll(() => page.evaluate(() => {
    const probe = (window as unknown as { __REPBOUND_RENDER__: {
      arena(): { done: boolean; hero: { x0: number; x1: number } | null; viewport: { w: number } };
    } }).__REPBOUND_RENDER__.arena();
    return probe.done && !!probe.hero && probe.hero.x0 >= 0 && probe.hero.x1 <= probe.viewport.w;
  })).toBe(true);
});
