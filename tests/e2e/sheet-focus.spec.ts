import { test, expect } from '@playwright/test';
import { bootDemo } from './helpers';

test('Settings contains keyboard focus and returns it to Menu', async ({ page }) => {
  await bootDemo(page);
  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.focus();
  await menu.press('Enter');
  const sheet = page.getByRole('dialog');
  const close = sheet.getByRole('button', { name: 'Close', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const lastAction = sheet.getByRole('button').or(sheet.getByRole('link')).last();
  await expect(lastAction).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sheet.getByRole('switch').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(menu).toBeFocused();
});
