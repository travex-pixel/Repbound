import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test('results explain the outcome and keep battle stats available', async ({ page }) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('btn-skip').click();
  const card = page.getByTestId('battle-results');
  await expect(card.getByTestId('battle-recap')).toBeVisible();
  await expect(card.getByTestId('training-tip')).toBeVisible();
  await expect(card.locator('.btn.primary:enabled')).toHaveCount(1);
  const stats = card.locator('details');
  await expect(stats.getByText('Counters')).toBeHidden();
  await stats.locator('summary').click();
  await expect(stats.getByText('Counters')).toBeVisible();
  await card.getByTestId('btn-results-done').click();
  await expect(card).toHaveCount(0);
});
