import { expect, test } from '@playwright/test';
import { SAVE_SCHEMA } from '../../src/core/types';
import { SAVE_PREFIX } from '../../src/core/save/store';

test('the newer-save notice stays with the save controls in Settings', async ({ page }) => {
  const save = { schema: SAVE_SCHEMA + 1, slot: 'player', onboarded: true, hero: { name: 'Ember' } };
  await page.addInitScript(({ key, json }) => localStorage.setItem(key, json), {
    key: SAVE_PREFIX + 'player', json: JSON.stringify(save),
  });
  await page.goto('/');
  const gameNotice = page.getByText('This save is from a newer version, so it is read-only.');
  await expect(gameNotice).toBeVisible();
  await page.getByTestId('btn-menu').click();
  const sheet = page.getByTestId('settings-sheet');
  await expect(sheet.getByRole('status').filter({ hasText: 'Read-only save' })).toBeVisible();
  await expect(gameNotice).toHaveCount(0);
  await page.getByTestId('btn-reset').click();
  await expect(page.getByTestId('btn-reset-confirm')).toBeDisabled();
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await page.getByTestId('settings-sheet-close').click();
  await expect(gameNotice).toBeVisible();
});
