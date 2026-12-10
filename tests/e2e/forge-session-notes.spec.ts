import { expect, test } from '@playwright/test';

test('removing an older workout keeps later session bonuses out of its Forge receipt', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-10T06:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-train').click();
  await page.getByTestId('history').getByRole('button').last().click();
  await page.getByTestId('btn-delete').click();
  await page.getByTestId('btn-delete-confirm').click();
  const receipt = page.getByTestId('forge-gains');
  await expect(receipt).toContainText('Rewards recalculated');
  await page.screenshot({ path: info.outputPath('receipt.png'), animations: 'disabled' });
  await expect(receipt.getByTestId('gain-xp')).toContainText('−');
  await expect(receipt).not.toContainText('Personal best bonus.');
  await expect(receipt).not.toContainText('Rest bonus');
});
