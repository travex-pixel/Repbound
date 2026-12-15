import { test, expect, type Page } from '@playwright/test';
test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function openWall(page: Page, mode: string) {
  await page.emulateMedia({ reducedMotion: mode === 'device' ? 'reduce' : 'no-preference' });
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  for (const n of ['Build my athlete', 'Female']) await button(page, n).tap();
  await page.getByLabel('Athlete name').fill('Alex');
  await button(page, 'Create athlete').tap();
  if (mode === 'app') {
    await button(page, 'Settings').tap();
    await page.getByText('Appearance & accessibility', { exact: true }).tap();
    await page
      .getByRole('group', { name: 'Reduced motion' })
      .getByRole('button', { name: 'On', exact: true })
      .tap();
    await button(page, 'Home').tap();
  }
  await expect(page.locator('main.rb')).toHaveAttribute('data-motion', mode === 'normal' ? 'on' : 'off');
  await button(page, 'Play pickleball').tap();
}
for (const mode of ['device', 'normal', 'app'])
  test('visible five-second wait loses in default mode · ' + mode, async ({ page }) => {
    await openWall(page, mode);
    await button(page, 'Serve').tap();
    const panel = page.locator('.dink-panel');
    await expect(panel).toHaveAttribute('data-phase', 'bounce');
    await page.waitForTimeout(5000);
    expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
    expect(await panel.getAttribute('data-phase')).toBe('late');
    await expect(page.locator('.dink-board b').nth(1)).toHaveText('0');
    await expect(button(page, 'Play again')).toBeVisible();
  });
test('assistance is deliberate, keyboard and touch do not double count', async ({ page }) => {
  await openWall(page, 'device');
  await button(page, 'Practice · waits for you').press('Enter');
  await button(page, 'Serve').press('Space');
  await button(page, 'Dink now!').waitFor();
  await page.waitForTimeout(5000);
  await button(page, 'Tap court to play').tap();
  const score = page.locator('.dink-board b').nth(1);
  await expect(score).toHaveText('1');
  await expect(page.getByText('Perfect!')).toHaveCount(0);
  await button(page, 'Exit pickleball').tap();
  await button(page, 'Play pickleball').tap();
  await expect(page.locator('.dink-board b').last()).toHaveText('0');
  await button(page, 'Serve').press('Enter');
  await button(page, 'Dink now!').press('Space');
  await expect(score).toHaveText('1');
  await button(page, 'Play again').tap();
  await expect(score).toHaveText('0');
  await button(page, 'Exit pickleball').tap();
});
