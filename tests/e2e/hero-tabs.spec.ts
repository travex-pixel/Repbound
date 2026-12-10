import { expect, test } from '@playwright/test';
import { bootDemo } from './helpers';

test('Hero tabs keep their full touch height above the scrolling sheet body', async ({ page }) => {
  await bootDemo(page);
  await page.getByTestId('btn-hero').click();
  const sheet = page.getByTestId('character-sheet');
  const tablist = sheet.getByRole('tablist');

  for (const name of ['Path', 'Attributes', 'Abilities', 'Gear']) {
    const tab = tablist.getByRole('tab', { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await sheet.locator('.sheet-body').evaluate(body => { body.scrollTop = body.scrollHeight; });
    const bounds = await tab.evaluate(el => {
      const row = el.parentElement!.getBoundingClientRect();
      const button = el.getBoundingClientRect();
      return Math.min(row.bottom, button.bottom) - Math.max(row.top, button.top);
    });
    expect(bounds, name).toBeGreaterThanOrEqual(44);
  }
});
