import { expect, test } from '@playwright/test';

test('the Arena distinguishes rematch rewards from first victories by tier', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-arena').click();

  const boss = page.getByTestId('boss-card');
  await expect(boss.getByText('Defeated', { exact: true })).toBeVisible();
  await boss.getByRole('button', { name: 'Prepare' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('rematch.png'), animations: 'disabled' });
  await expect(boss).toContainText('Rematches give no additional gear.');
  await page.getByTestId('tier-2').click();
  await expect(boss).toContainText('First victory: Anvilbreaker');
  await expect(boss).not.toContainText('Rematches');
  await page.getByTestId('tier-1').click();
  await expect(boss).toContainText('Emberheart Gauntlets');
  await expect(boss).toContainText('Rematches give no additional gear.');
});
