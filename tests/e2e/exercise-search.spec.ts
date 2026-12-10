import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test('exercise search accepts common punctuation and keeps the draft when closed', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-bodyweight').click();
  const add = page.getByTestId('btn-add-exercise');
  await add.click();
  const search = page.getByTestId('exercise-search');
  await search.fill('push up');
  await page.screenshot({ path: info.outputPath('search-390.png'), animations: 'disabled', style: 'nextjs-portal {display:none}' });
  await expect(page.getByTestId('pick-push-up')).toBeVisible();
  await search.fill('pushup');
  await page.getByTestId('pick-push-up').click();
  await expect(page.getByTestId('exercise-0')).toContainText('Push-up');
  await add.click();
  await search.fill('no matching exercise');
  await expect(page.getByText('No match. Try another word.')).toBeVisible();
  await page.getByRole('button', { name: 'Close exercise search' }).click();
  await expect(add).toBeFocused();
  await expect(page.getByTestId('exercise-0')).toContainText('Push-up');
  await add.click();
  await expect(search).toHaveValue('');
  await page.getByTestId('pick-mountain-climber').click();
  await expect(page.getByTestId('exercise-1')).toContainText('Mountain climber');
});
