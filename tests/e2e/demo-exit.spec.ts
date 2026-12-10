import { expect, test } from '@playwright/test';
import { flushStorage, openApp } from './helpers';

test('a first-time player who exits the demo returns to the title after reload', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('btn-exit-demo').click();
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', /^(new|ready)$/);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('after-reload.png'), animations: 'disabled' });
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await expect(page.getByTestId('demo-banner')).toHaveCount(0);
});
