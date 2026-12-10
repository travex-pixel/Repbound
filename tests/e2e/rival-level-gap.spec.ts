import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { freezeAndStep, gotoTab, openApp, stats } from './helpers';

test('a new hero sees the nearest rival’s actual level gap before opening the comparison', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
  }, defaultAppearance());
  await gotoTab(page, 'friends');
  const nearest = page.getByTestId('rival-list').getByRole('button').first();
  await expect(nearest).toContainText('Pip Ashdown');
  await expect.poll(async () => (await stats(page)).scene).toBe('arena');
  await freezeAndStep(page, 60);
  await page.screenshot({ path: info.outputPath('rivals.png'), animations: 'disabled' });
  await expect(nearest).toContainText('2 levels ahead');
  await nearest.click();
  const comparison = page.getByTestId('compare-sheet');
  await expect(comparison).toContainText('You · Lv 1');
  await expect(comparison).toContainText('Pip Ashdown · Lv 3');
});
