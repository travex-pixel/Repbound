import { expect, test } from '@playwright/test';

test('locked abilities explain the training and points left in the hero and Arena loadouts', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-10T06:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('hud-hero').click();
  await page.getByTestId('ctab-abilities').click();
  await page.getByTestId('btn-locked-abilities').click();
  const bulwark = page.getByTestId('ability-bulwark');
  await bulwark.evaluate((row) => row.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: info.outputPath('locked.png'), animations: 'disabled' });
  await expect(bulwark).toContainText('410 more Iron points');
  await expect(bulwark).toContainText('Lifting and load');
  await expect(page.getByTestId('ability-gale-step')).toContainText('150 more Gale points');
  await expect(page.getByTestId('signature-forgefall')).toContainText('2510 more Iron points');
  await expect(page.getByTestId('ability-ember-cleave')).not.toContainText('more Iron points');
  await page.getByTestId('character-sheet-close').click();
  await page.getByTestId('tab-arena').click();
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-locked-abilities').click();
  await expect(bulwark).toContainText('410 more Iron points');
});
