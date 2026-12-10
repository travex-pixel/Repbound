import { expect, test } from '@playwright/test';

test('closing a changed workout lets the player keep or discard the draft', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-train').click();
  const template = page.getByTestId('tpl-full-body');
  await template.click();
  const duration = page.getByTestId('duration-value');
  const initial = await duration.innerText();
  await page.getByTestId('duration-plus').click();
  const changed = await duration.innerText();
  expect(changed).not.toBe(initial);
  await page.getByTestId('confirm-sheet-close').click();
  await page.screenshot({ path: info.outputPath('dismiss-390.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(duration).toHaveText(changed);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await template.click();
  await expect(duration).toHaveText(initial);
  await page.getByTestId('duration-plus').click();
  await page.getByTestId('duration-minus').click();
  await page.getByTestId('confirm-sheet-close').click();
  await expect(page.getByTestId('confirm-sheet')).toHaveCount(0);
  await expect(page.getByTestId('discard-sheet')).toHaveCount(0);
});

test('custom and history drafts survive cancelling a dismissal', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-train').click();
  const history = page.getByTestId('history');
  const originalHistory = await history.innerText();
  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-run').click();
  await page.getByTestId('distance-plus').click();
  const changedDistance = await page.getByTestId('distance-value').innerText();
  await page.getByTestId('custom-sheet-backdrop').click({ position: { x: 6, y: 6 } });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('distance-value')).toHaveText(changedDistance);
  await page.getByTestId('custom-sheet-close').click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(history).toHaveText(originalHistory, { useInnerText: true });

  await history.getByRole('button').first().click();
  await page.getByTestId('duration-plus').click();
  const changedDuration = await page.getByTestId('duration-value').innerText();
  await page.keyboard.press('Escape');
  await page.getByTestId('discard-sheet-close').click();
  await expect(page.getByTestId('duration-value')).toHaveText(changedDuration);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(history).toHaveText(originalHistory, { useInnerText: true });
});
