import { expect, test } from '@playwright/test';
import { openApp, enterDemo } from './helpers';

test('Path lists the active hero’s earned Hearth trophies with their boss tiers', async ({ page }) => {
  await openApp(page, { fixedClock: true });
  for (const [profile, count] of [['hybrid-advanced', 3], ['iron-week2', 1], ['day1', 0]] as const) {
    await enterDemo(page, profile);
    await page.getByTestId('btn-hero').click();
    await page.getByTestId('ctab-path').click();
    const trophies = page.getByRole('region', { name: 'Hearth trophies' });
    await expect(trophies).toHaveCount(count ? 1 : 0);
    for (const [index, [item, tier]] of [
      ['Anvilheart Core', 'Dormant'], ['Anvilbreaker', 'Awakened'], ['Keepbanner', 'Unbound'],
    ].entries()) {
      const row = trophies.getByText(item, { exact: true }).locator('..');
      if (index < count) await expect(row).toContainText(`${tier} Anvilheart`);
      else await expect(row).toHaveCount(0);
    }
    await page.getByTestId('character-sheet-close').click();
  }
});
