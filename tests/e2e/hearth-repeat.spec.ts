import { expect, test } from '@playwright/test';
import { bootDemo } from './helpers';

test('Hearth repeats a workout only after confirmation', async ({ page }) => {
  await bootDemo(page, { fixedClock: true });
  const count = () => page.evaluate(() => (window as unknown as {
    __REPBOUND_TEST__: { store: { getState(): { save: { workouts: unknown[] } } } };
  }).__REPBOUND_TEST__.store.getState().save.workouts.length);
  const before = await count();
  await page.getByTestId('hearth-log').click();
  await expect(page.getByTestId('confirm-sheet')).toBeVisible();
  expect(await count()).toBe(before);
  await page.getByTestId('confirm-sheet-close').click();
  expect(await count()).toBe(before);
  await page.getByTestId('tab-hearth').click();
  await page.getByTestId('hearth-log').click();
  await page.getByTestId('btn-forge-it').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  expect(await count()).toBe(before + 1);
});
