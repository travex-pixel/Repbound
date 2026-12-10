import { expect, test } from '@playwright/test';
import { gotoTab, openApp } from './helpers';

test('returning to a practice hero restores its completed battle', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.getByTestId('btn-demo').click();
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('btn-skip').click();
  await page.getByTestId('btn-results-done').click();
  const history = page.getByTestId('battle-history');
  await expect(history.getByText('Anvilheart (Dormant)')).toBeVisible();

  await page.getByTestId('btn-exit-demo').click();
  await page.getByTestId('btn-demo').click();
  await gotoTab(page, 'arena');
  await page.getByRole('button', { name: 'Expand panel' }).press('Enter');
  await history.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('return-to-arena.png'), animations: 'disabled' });
  await expect(history.getByText('Anvilheart (Dormant)')).toBeVisible();
  await expect(history.getByRole('button', { name: 'Replay' })).toBeVisible();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
});
