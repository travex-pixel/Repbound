import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { flushStorage, openApp } from './helpers';

test('a direct Studio visit can open the game without browser history', async ({ page }, info) => {
  await page.goto('/artist-preview');
  await expect(page.getByTestId('studio')).toHaveAttribute('data-ready', 'true');
  await page.screenshot({ path: info.outputPath('studio-390.png'), animations: 'disabled' });
  await page.getByRole('link', { name: 'Return to game' }).click();
  await expect(page.getByTestId('btn-begin')).toBeVisible();
});

test('Settings opens Studio and the player returns with the same saved hero', async ({ page }) => {
  await openApp(page);
  const before = await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
    return store.exportSave();
  }, defaultAppearance());
  await flushStorage(page);
  await page.getByTestId('btn-menu').click();
  await page.getByRole('link', { name: 'Artist Studio' }).click();
  await expect(page.getByTestId('studio')).toHaveAttribute('data-ready', 'true');
  await page.getByTestId('equip-back').selectOption('dusk-mantle');
  await page.getByRole('link', { name: 'Return to game' }).click();
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  const after = await page.evaluate(() =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.exportSave());
  expect(after).toBe(before);
});
