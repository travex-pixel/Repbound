import { expect, test } from '@playwright/test';

test('Path separates the next level from the next stage', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-10T06:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  const showPath = async () => {
    await page.getByTestId('hud-hero').click();
    await page.getByTestId('ctab-path').click();
  };
  await showPath();
  const path = page.getByTestId('path');
  await expect(path).toContainText('4,904 XP forged');
  await page.screenshot({ path: info.outputPath('path.png'), animations: 'disabled' });
  await expect(path.getByRole('progressbar', { name: 'Progress to level 6' })).toBeVisible();
  await expect(path).toContainText('1,400 XP to level 6');
  await expect(path).toContainText('Next stage at level 12');
  await page.getByTestId('character-sheet-close').click();
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('demo-hybrid-advanced').click();
  await showPath();
  await expect(path).toContainText('2,239 XP to level 35');
  await expect(path).toContainText('Final stage reached');
  await expect(path).not.toContainText('Next stage');
});
