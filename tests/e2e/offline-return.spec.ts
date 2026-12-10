import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { flushStorage, openApp } from './helpers';

test('the offline fallback has a touch-sized return link to the saved hero', async ({ page, context }, info) => {
  test.skip(process.env.E2E_DEV === '1', 'Offline navigation requires a production build');
  await openApp(page);
  const before = await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
    return store.exportSave();
  }, defaultAppearance());
  await flushStorage(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto('/unavailable-offline');
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('offline-return-390.png') });
  const link = page.getByRole('link', { name: 'Return to the game' });
  const bounds = await link.boundingBox();
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  const after = await page.evaluate(() =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.exportSave());
  expect(after).toBe(before);
});
