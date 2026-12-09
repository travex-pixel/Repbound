import { expect, test } from '@playwright/test';
import { bootDemo } from './helpers';

test('settings names its dialog and switches after their visible labels', async ({ page }) => {
  await bootDemo(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  for (const name of ['Sound', 'Skip long rewards']) {
    const toggle = settings.getByRole('switch', { name, exact: true });
    const before = await toggle.getAttribute('aria-checked');
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
  }
});
