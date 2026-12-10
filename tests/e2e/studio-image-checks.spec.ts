import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('Studio waits for preview images, explains a failed PNG and recovers on Rescan', async ({ page }, info) => {
  const pattern = '**/dusk-mantle/mantle.png*';
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const request = page.waitForRequest(pattern);
  await page.route(pattern, async route => {
    await pending;
    await route.fulfill({ status: 404, body: '' });
  });
  await page.goto('/artist-preview?equip=dusk-mantle', { waitUntil: 'domcontentloaded' });
  await request;
  const checks = page.getByTestId('validation');
  const summary = page.getByTestId('validation-summary');
  try {
    await expect.soft(summary).toHaveText('Checking preview images…');
    await expect.soft(checks.getByText('All good. Nothing to fix.')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(checks.getByTestId('problem')).toContainText('mantle.png');
  await page.screenshot({ path: info.outputPath('missing-png-390.png'), animations: 'disabled' });
  await page.getByRole('link', { name: 'View 1 problem' }).click();
  await expect(checks.getByTestId('problem')).toBeInViewport();
  await expect(checks.getByTestId('problem')).toContainText('Rescan');
  await page.unroute(pattern);
  await page.getByTestId('rescan').click();
  await expect(summary).toContainText('0 problems');
  await expect(checks.getByText('All good. Nothing to fix.')).toBeVisible();
  await expect(page.getByTestId('studio')).toHaveAttribute('data-sprites-loaded', '1');
  await expect(page.getByRole('link', { name: 'View 1 problem' })).toHaveCount(0);
});
