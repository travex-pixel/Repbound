import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test('exercise groups and removal buttons identify the movement in a workout draft', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  await page.getByTestId('history').getByRole('button').first().click();
  const editor = page.getByTestId('edit-sheet');
  await editor.getByTestId('exercise-1').getByRole('button').focus();
  await page.screenshot({ path: info.outputPath('editor.png'), animations: 'disabled' });
  const deadlift = editor.getByRole('group', { name: 'Romanian deadlift', exact: true });
  await expect(deadlift.getByRole('textbox', { name: 'Sets' })).toHaveValue('3');
  await editor.getByRole('button', { name: 'Remove Romanian deadlift', exact: true }).press('Enter');
  await expect(deadlift).toHaveCount(0);
  await expect(editor.getByRole('group', { name: 'Back squat', exact: true })).toBeVisible();
  await editor.getByTestId('edit-sheet-close').click();
  await page.getByTestId('history').getByRole('button').first().click();
  await expect(deadlift).toBeVisible();
});
