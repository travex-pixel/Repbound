import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { openApp } from './helpers';

test.use({ timezoneId: 'America/Los_Angeles' });

test('Hearth vitality follows local midnight and a restored page without editing the save', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-03-08T00:02:00-08:00') });
  await openApp(page);
  const save = await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
    store.logWorkout({ category: 'walk', durationMin: 30, performedAt: '2026-03-07T09:00:00-08:00' });
    for (const reward of store.getState().rewards) store.consumeReward(reward.id);
    return store.getState().save;
  }, defaultAppearance());
  const vitality = page.getByTestId('hud-vitality');
  await expect(vitality).toContainText('Energised');
  // The spring clock change makes this local calendar day 23 hours long.
  await page.clock.fastForward('23:00:00');
  await page.screenshot({ path: info.outputPath('hearth.png'), animations: 'disabled' });
  await expect(vitality).toContainText('Rested');
  await page.clock.setSystemTime(new Date('2026-03-15T08:00:00-07:00'));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(vitality).toContainText('Restless');
  await page.clock.setSystemTime(new Date('2026-04-02T08:00:00-07:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(vitality).toContainText('Dormant');
  expect(await page.evaluate(() =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.getState().save
  )).toEqual(save);
});
