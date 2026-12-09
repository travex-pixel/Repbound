import { expect, test } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { bootDemo, gotoTab } from './helpers';

test('type exact minutes, adjust with a button and forge the recorded duration', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-run').click();
  await page.getByTestId('custom-sheet').waitFor();
  await page.screenshot({ path: info.outputPath('form-390.png'), style: 'nextjs-portal { display:none }' });
  const minutes = page.getByRole('textbox', { name: 'Duration in minutes' });
  await minutes.fill('');
  await page.getByTestId('btn-forge-it-custom').click();
  await expect(page.getByTestId('custom-sheet').getByText(/Duration must/)).toBeVisible();
  await minutes.fill('32');
  await expect(page.getByText(/Duration must/)).toHaveCount(0);
  await page.getByTestId('duration-plus').click();
  await expect(minutes).toHaveValue('37');
  await minutes.press('Enter');
  await page.screenshot({ path: info.outputPath('recorded-390.png'), style: 'nextjs-portal { display:none }' });
  await page.getByTestId('btn-forge-it-custom').click();
  const entries = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.getState().save?.workouts;
  });
  expect(entries).toContainEqual(expect.objectContaining({ category: 'run', durationMin: 37 }));
});
