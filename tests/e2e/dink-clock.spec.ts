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

test('a held, cancelled or secondary pointer cannot fire on release or steal the next return', async ({
  page,
}) => {
  await openWall(page, 'normal');
  const court = button(page, 'Tap court to play'),
    panel = page.locator('.dink-panel');
  await court.dispatchEvent('pointerdown', { isPrimary: true, button: 0, pointerId: 3 });
  await court.dispatchEvent('pointercancel', { isPrimary: true, pointerId: 3 });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(1900);
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(panel).toHaveAttribute('data-phase', 'out');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(panel).toHaveAttribute('data-phase', 'bounce');
  await court.evaluate((el) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: false, pointerId: 4 }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }));
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, isPrimary: true, pointerId: 3 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  });
  await expect(panel).toHaveAttribute('data-phase', 'late');
  await expect(page.locator('.dink-board b').nth(1)).toHaveText('0');
  await button(page, 'Play again').evaluate((el) => (el as HTMLButtonElement).click());
  await expect(panel).toHaveAttribute('data-phase', 'out');
  await button(page, 'Exit pickleball').tap();
  await expect(page.locator('.dink-panel')).toHaveCount(0);
});
