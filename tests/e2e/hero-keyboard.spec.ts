import { test, expect } from '@playwright/test';
import { bootDemo } from './helpers';

test('Hero keyboard navigation wraps, names the active panel and leaves the tab row in one step', async ({ page }) => {
  await bootDemo(page);
  await page.getByTestId('btn-hero').click();
  const sheet = page.getByTestId('character-sheet');
  await sheet.getByRole('tab', { name: 'Gear' }).focus();
  for (const [key, name] of [['ArrowRight', 'Attributes'], ['End', 'Abilities'], ['ArrowRight', 'Gear'],
    ['ArrowLeft', 'Abilities'], ['Home', 'Gear']]) {
    await page.keyboard.press(key);
    await expect(sheet.getByRole('tab', { name, selected: true })).toBeFocused();
    await expect(sheet.getByRole('tabpanel', { name, exact: true })).toBeVisible();
  }
  await page.keyboard.press('Tab');
  await expect(sheet.getByRole('tabpanel', { name: 'Gear' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(sheet.getByRole('tab', { name: 'Gear' })).toBeFocused();
});
