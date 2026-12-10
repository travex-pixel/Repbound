import { expect, test } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

test('a replay identifies the recorded fight through its result', async ({ page }) => {
  await bootDemo(page);
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  const title = page.getByTestId('result-title');
  await expect(title).toBeVisible();
  const outcome = await title.innerText();
  await page.getByTestId('btn-results-done').click();

  const replays = page.getByTestId('battle-history').getByRole('button', { name: 'Replay' });
  const count = await replays.count();
  await replays.first().click();
  await page.getByRole('button', { name: 'Skip replay', exact: true }).click();
  await expect(page.getByTestId('battle-results').getByText('Replay', { exact: true })).toBeVisible();
  await expect(title).toContainText(new RegExp(outcome, 'i'));
  await page.getByTestId('btn-results-done').click();
  await expect(replays).toHaveCount(count);
});
