import { expect, test } from '@playwright/test';
import { SAVE_PREFIX } from '../../src/core/save/store';
import { SAVE_SCHEMA } from '../../src/core/types';

test('each Settings visit requires a fresh hero-reset confirmation', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTestId('btn-begin').click();
  await page.getByTestId('input-name').fill('Rowan');
  await page.getByTestId('btn-look-next').click();
  await page.getByTestId('btn-premise-next').click();

  const menu = page.getByTestId('btn-menu');
  const reset = page.getByTestId('btn-reset');
  const input = page.getByTestId('input-reset');
  const erase = page.getByTestId('btn-reset-confirm');
  await menu.click();
  const sound = page.getByTestId('set-sound');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-checked', 'false');
  await reset.click();
  await input.fill('RESET');
  await expect(erase).toBeEnabled();
  await page.keyboard.press('Escape');
  await menu.click();

  await expect(sound).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('credits').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('reopened-390.png'), animations: 'disabled' });
  await expect(erase).toHaveCount(0);
  await reset.click();
  await expect(input).toHaveValue('');
  await expect(erase).toBeDisabled();
  await input.fill('RESET');
  await page.getByTestId('settings-sheet-close').click();
  await menu.click();
  await reset.click();
  await expect(erase).toBeDisabled();
  await input.fill('RESET');
  await erase.click();
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await page.screenshot({ path: info.outputPath('erased-390.png'), animations: 'disabled' });
  await page.getByTestId('btn-begin').click();
  await expect(page.getByTestId('input-name')).toHaveValue('');
});

test('only a confirmed reset clears the newer-save notice', async ({ page }, info) => {
  const key = SAVE_PREFIX + 'player';
  const save = { schema: SAVE_SCHEMA + 1, slot: 'player', hero: { name: 'Rowan' }, onboarded: true };
  await page.addInitScript(({ key, save }) => {
    if (sessionStorage.getItem('fixture-loaded')) return;
    localStorage.setItem(key, JSON.stringify(save));
    sessionStorage.setItem('fixture-loaded', 'yes');
  }, { key, save });
  await page.goto('/');
  const notice = page.getByText('This save is from a newer version, so it is read-only.');
  await expect(notice).toBeVisible();
  const menu = page.getByTestId('btn-menu');
  const reset = page.getByTestId('btn-reset');
  await menu.click();
  await reset.press('Enter');
  await page.getByTestId('input-reset').fill('RESET');
  await page.keyboard.press('Escape');
  await expect(notice).toBeVisible();

  await menu.click();
  await reset.press('Enter');
  await page.getByTestId('input-reset').fill('RESET');
  await page.getByTestId('btn-reset-confirm').press('Enter');
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await page.screenshot({ path: info.outputPath('future-erased-390.png'), animations: 'disabled' });
  await expect(notice).toHaveCount(0);
  await page.getByTestId('btn-demo').click();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
});
