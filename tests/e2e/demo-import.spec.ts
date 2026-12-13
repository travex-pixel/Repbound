import { test, expect } from '@playwright/test';

test('a downloaded demo file cannot replace the player hero', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('demo-banner').waitFor();
  await page.getByTestId('btn-menu').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('btn-export').click();
  const file = testInfo.outputPath('demo.json');
  await (await download).saveAs(file);
  await page.getByTestId('input-import').setInputFiles(file);
  await page.getByRole("button", { name: "Import hero", exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Import failed:' })).toContainText('demo hero');
  await page.getByTestId('settings-sheet-close').click();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await page.getByTestId('btn-exit-demo').click();
  await expect(page.getByTestId('btn-begin')).toBeVisible();
});
