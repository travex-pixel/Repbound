import { test, expect } from '@playwright/test';
import { bootDemo, expectClean, gotoTab, openApp, stats, watch } from './helpers';

test.use({ reducedMotion: 'reduce' });

test('reduced motion: forge and a battle still complete without errors', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await openApp(page);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await page.getByTestId('btn-begin').click();
  await page.getByTestId('input-name').fill('Calder');
  await page.getByTestId('btn-look-next').click();
  await page.getByTestId('btn-premise-next').click();
  await page.getByTestId('btn-sample-session').click();
  await page.getByTestId('btn-forge-it').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await expect(page.getByTestId('gain-xp')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('btn-forge-continue').click();
  const equip = page.getByTestId('equip-prompt');
  await expect(equip).toBeVisible();
  await page.getByTestId('btn-equip-done').click();
  await expect(page.getByTestId('forge-overlay')).toHaveCount(0);
  await page.getByTestId('btn-enter-arena').click();
  await page.getByTestId('btn-fight').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  await page.getByTestId('speed-4').click();
  await expect(page.getByTestId('battle-results')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('btn-results-done').click();
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  expect((await stats(page)).contextLost).toBe(false);
  expectClean(errors);
});

test('reduced motion: a second boss battle from the Arena tab completes', async ({ page }) => {
  const errors = watch(page);
  await bootDemo(page);
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('speed-4').click();
  await expect(page.getByTestId('battle-results')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('btn-results-done').click();
  expectClean(errors);
});

test('Settings can stop and restore the first-session highlight independently of the phone preference', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openApp(page);
  await page.getByTestId('btn-begin').click();
  await page.getByTestId('input-name').fill('Ash');
  await page.getByTestId('btn-look-next').click();
  await page.getByTestId('btn-premise-next').click();

  const dock = page.getByTestId('train-dock');
  await expect(dock).toBeVisible();
  const loops = () => dock.evaluate(el => el.getAnimations({ subtree: true })
    .filter(animation => animation.effect?.getTiming().iterations === Infinity).length);
  const originalLoops = await loops();

  await page.getByTestId('btn-menu').click();
  await page.getByTestId('set-rm-on').click();
  await page.getByTestId('settings-sheet-close').click();
  await expect(page.getByTestId('app')).toHaveClass(/\brm\b/);
  await page.screenshot({ path: info.outputPath('first-session.png'), style: 'nextjs-portal {display:none}' });
  await expect.poll(loops).toBe(0);

  await page.getByTestId('btn-menu').click();
  await page.getByTestId('set-rm-system').click();
  await page.getByTestId('settings-sheet-close').click();
  await expect(page.getByTestId('app')).not.toHaveClass(/\brm\b/);
  await expect.poll(loops).toBe(originalLoops);
});
