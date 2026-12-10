import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { freezeAndStep, gotoTab, openApp, stats, unfreeze } from './helpers';

test('Prepare shows the selected loadout’s trial record before the fight', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Rowan', appearance });
    store.completeOnboarding();
  }, defaultAppearance());
  await gotoTab(page, 'arena');
  await expect.poll(async () => (await stats(page)).scene).toBe('arena');
  await freezeAndStep(page, 45);
  const bossForecast = page.getByTestId('forecast').locator('b');
  const original = await bossForecast.innerText();
  await page.getByTestId('btn-prepare').click();
  const sheet = page.getByTestId('loadout-sheet');
  await expect(sheet.getByTestId('btn-fight')).toBeInViewport();
  await page.screenshot({ path: info.outputPath('prepare.png'), animations: 'disabled' });
  await unfreeze(page);
  const preview = sheet.getByRole('status');
  await expect(preview).toHaveText(original);
  await sheet.getByTestId('tactic-aggressive').click();
  await expect(sheet.getByTestId('tactic-aggressive')).toHaveAttribute('aria-pressed', 'true');
  await expect(bossForecast).not.toHaveText(original);
  await expect(preview).toHaveText(await bossForecast.innerText());
  for (const viewport of [{ width: 360, height: 800 }, { width: 430, height: 932 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    await expect(preview).toBeInViewport({ ratio: 1 });
    await expect(sheet.getByTestId('btn-fight')).toBeInViewport({ ratio: 1 });
  }
  await sheet.getByTestId('btn-fight').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
});
