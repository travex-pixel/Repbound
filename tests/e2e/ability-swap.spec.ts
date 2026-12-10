import { expect, test } from '@playwright/test';
import { openApp, enterDemo, gotoTab } from './helpers';

test('a full loadout names the outgoing ability before each swap', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await enterDemo(page, 'hybrid-advanced');
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  const cleave = page.getByTestId('ability-ember-cleave');
  const bulwark = page.getByTestId('ability-bulwark');
  const gale = page.getByTestId('ability-gale-step');
  await cleave.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('ability.png'), animations: 'disabled' });
  await expect(cleave).toHaveAccessibleName(/Replaces Bulwark/);
  await cleave.click();
  await expect(cleave).toHaveAttribute('aria-pressed', 'true');
  await expect(gale).toHaveAttribute('aria-pressed', 'true');
  await expect(bulwark).toHaveAttribute('aria-pressed', 'false');
  await expect(bulwark).toHaveAccessibleName(/Replaces Gale Step/);
  await gale.click();
  await expect(bulwark).toHaveAccessibleName(/Equip$/);
  await expect(bulwark).not.toHaveAccessibleName(/Replaces/);
  await bulwark.click();
  await page.getByTestId('loadout-sheet-close').click();
  await page.getByTestId('hud-hero').click();
  await page.getByTestId('ctab-abilities').click();
  await expect(gale).toHaveAccessibleName(/Replaces Ember Cleave/);
});
