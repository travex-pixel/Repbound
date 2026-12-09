import { expect, test } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { bootDemo, gotoTab } from './helpers';

test('typing a fractional load keeps the amount that reaches the workout ledger', async ({ page }, info) => {
  await bootDemo(page);
  await gotoTab(page, 'train');
  await page.getByTestId('tpl-push-day').click();
  const load = page.getByRole('textbox', { name: 'Load in kilograms' }).first();
  await load.fill('');
  await load.pressSequentially('12.5');
  await load.blur();
  await page.screenshot({ path: info.outputPath('load-entry-390.png'), style: 'nextjs-portal { display:none }' });
  await expect(load).toHaveValue('12.5');
  await load.fill('');
  await load.pressSequentially('12,5');
  await page.getByTestId('btn-forge-it').click();
  await expect.poll(() => page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.getState().save?.workouts.at(-1)?.exercises?.[0]?.loadKg;
  })).toBe(12.5);
});
