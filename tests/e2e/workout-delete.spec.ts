import { expect, test } from '@playwright/test';

test.use({ hasTouch: true });

test('a repeated tap on the trash button keeps the workout and its pending edit', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  // The Next.js dev toolbar covers the trash button at phone widths.
  await page.addStyleTag({ content: 'nextjs-portal { display: none }' });
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-train').click();
  const entries = page.getByTestId('history').locator('button');
  await expect(entries.first()).toBeVisible();
  const initialCount = await entries.count();
  await entries.first().click();
  const sheet = page.getByTestId('edit-sheet');
  await sheet.getByTestId('duration-plus').click();
  const duration = await sheet.getByTestId('duration-value').innerText();
  const trash = sheet.getByRole('button', { name: 'Delete session' });
  await trash.scrollIntoViewIfNeeded();
  const box = await trash.boundingBox();
  if (!box) throw new Error('Delete session button is missing');
  const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await tap();
  await expect(sheet.getByTestId('btn-delete-confirm')).toBeVisible();
  await page.screenshot({ path: info.outputPath('confirm-delete.png'), animations: 'disabled' });
  await tap();
  await expect(entries).toHaveCount(initialCount);
  await expect(sheet.getByTestId('btn-save-edit')).toBeVisible();
  await expect(sheet.getByTestId('duration-value')).toHaveText(duration);
  await tap();
  await tap();
  await expect(sheet.getByTestId('btn-save-edit')).toBeVisible();
  await trash.click();
  await sheet.getByRole('button', { name: 'Keep editing' }).click();
  await expect(sheet.getByTestId('duration-value')).toHaveText(duration);
  await trash.click();
  await sheet.getByTestId('btn-delete-confirm').click();
  await expect(entries).toHaveCount(initialCount - 1);
});
