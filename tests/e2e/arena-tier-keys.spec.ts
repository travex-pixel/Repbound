import { expect, test } from '@playwright/test';
import { SAVE_SCHEMA } from '../../src/core/types';
import { bootDemo, gotoTab } from './helpers';

test('Arena tier keys expose level requirements without enabling a locked fight', async ({ page }) => {
  await bootDemo(page);
  await gotoTab(page, 'arena');
  await page.getByTestId('tier-1').focus();
  for (const [key, tier] of [['ArrowRight', 2], ['End', 3], ['ArrowRight', 1], ['ArrowLeft', 3], ['Home', 1]] as const) {
    await page.keyboard.press(key);
    const selected = page.getByTestId(`tier-${tier}`);
    await expect(selected).toBeFocused();
    await expect(selected).toHaveAttribute('aria-selected', 'true');
    if (tier > 1) {
      await expect(page.getByTestId('tier-locked')).toBeVisible();
      await expect(page.getByTestId('btn-prepare')).toBeDisabled();
    }
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel', { name: /Dormant/ })).toBeFocused();
  await expect(page.getByTestId('btn-prepare')).toBeEnabled();
});

test('onboarding tier keys keep the first fight on Dormant', async ({ page }) => {
  await page.addInitScript(schema => {
    const at = '2026-12-09T09:00:00Z';
    localStorage.setItem('repbound:save:player', JSON.stringify({
      schema, slot: 'player', onboarded: false, hero: { name: 'Ember' },
      workouts: [{ id: 'first', category: 'run', performedAt: at, loggedAt: at, durationMin: 30, source: { kind: 'manual' } }],
    }));
  }, SAVE_SCHEMA);
  await page.goto('/');
  await page.getByTestId('btn-enter-arena').click();
  const dormant = page.getByTestId('tier-1');
  await dormant.focus();
  await page.keyboard.press('End');
  await expect(dormant).toBeFocused();
  await expect(dormant).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('tier-2')).toBeDisabled();
  await expect(page.getByTestId('tier-3')).toBeDisabled();
  await expect(page.getByTestId('btn-fight')).toBeEnabled();
});
