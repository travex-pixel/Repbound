import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test.use({ hasTouch: true });

test('a repeated tap on Delete keeps the workout and its unsaved edits', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  const row = page.getByTestId('history').getByRole('button').first();
  const id = (await row.getAttribute('data-testid'))!;
  await row.click();
  await page.getByTestId('duration-plus').click();
  const effort = page.getByTestId('effort-easy');
  await effort.click();
  const trash = page.getByTestId('btn-delete');
  await trash.scrollIntoViewIfNeeded();
  const box = (await trash.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await expect(page.getByTestId('btn-delete-confirm')).toBeVisible();
  await page.screenshot({ path: info.outputPath('confirmation.png'), animations: 'disabled' });
  await page.touchscreen.tap(x, y);
  await expect(page.getByTestId('btn-save-edit')).toBeVisible();
  await expect(effort).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId(id)).toHaveCount(1);
  await trash.press('Enter');
  const keepEditing = page.getByRole('button', { name: 'Keep editing' });
  await expect(keepEditing).toBeFocused();
  await keepEditing.press('Enter');
  await expect(trash).toBeFocused();
  await trash.click();
  await page.getByTestId('btn-delete-confirm').click();
  await expect(page.getByTestId(id)).toHaveCount(0);
});
