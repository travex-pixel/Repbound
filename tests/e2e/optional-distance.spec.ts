import { expect, test } from '@playwright/test';
import { bootDemo, flushStorage, gotoTab } from './helpers';

test('a time-only custom ride stays time-only in history', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-cycle').click();
  const sheet = page.getByTestId('custom-sheet');
  await expect(sheet).toBeVisible();
  await page.screenshot({ path: info.outputPath('ride-390.png'), animations: 'disabled' });
  await sheet.getByTestId('btn-forge-it-custom').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await gotoTab(page, 'train');
  const ride = page.getByTestId('history').getByRole('button', { name: /Cycling|Cycle/ }).first();
  await expect(ride).toContainText('45 min');
  await expect(ride).not.toContainText('km');

  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-cycle').click();
  await sheet.getByRole('button', { name: '20 km', exact: true }).click();
  await sheet.getByTestId('btn-forge-it-custom').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await gotoTab(page, 'train');
  await expect(page.getByTestId('history').getByRole('button', { name: /Cycle.*20 km/ })).toHaveCount(1);
});
