import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test('the dock toggles once for assistive clicks, keyboard activation and pointer gestures', async ({ page }) => {
  await bootDemo(page);
  await gotoTab(page, 'friends');
  const handle = page.getByTestId('friends-dock').getByRole('button', { name: /^(Expand|Shrink) panel$/ });
  await handle.evaluate((button: HTMLButtonElement) => button.click());
  await expect(handle).toHaveAttribute('aria-expanded', 'true');
  await handle.press('Enter');
  await expect(handle).toHaveAttribute('aria-expanded', 'false');
  await handle.press('Space');
  await expect(handle).toHaveAttribute('aria-expanded', 'true');
  await handle.click();
  await expect(handle).toHaveAttribute('aria-expanded', 'false');

  await handle.hover();
  await page.mouse.down();
  const box = await handle.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y - 70, { steps: 6 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute('aria-expanded', 'true');
});

test.describe('touch activation', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('tapping the Friends handle never activates a rival underneath', async ({ page }) => {
    await bootDemo(page);
    await gotoTab(page, 'friends');
    const dock = page.getByTestId('friends-dock');
    await dock.getByRole('button', { name: 'Expand panel' }).tap();
    await dock.getByRole('button', { name: 'Shrink panel' }).tap();
    await expect(dock.getByRole('button', { name: 'Expand panel' })).toBeVisible();
    await expect(page.getByTestId('compare-sheet')).toHaveCount(0);
  });
});
