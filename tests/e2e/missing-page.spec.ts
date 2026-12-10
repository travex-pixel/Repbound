import { expect, test } from '@playwright/test';

test('a fresh visitor can enter the game from a missing shared link', async ({ page }) => {
  const response = await page.goto('/missing-training-link');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  const link = page.getByRole('link', { name: 'Return to the game' });
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page.getByTestId('btn-begin')).toBeVisible();
});
