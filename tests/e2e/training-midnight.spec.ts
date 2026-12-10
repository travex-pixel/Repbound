import { expect, test } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { gotoTab, openApp } from './helpers';

test.use({ timezoneId: 'America/Los_Angeles' });

test('an open Train tab rolls daily credit, weekly progress and history over at local midnight', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-13T23:58:00-08:00') });
  await openApp(page);
  await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
    store.logWorkout({ category: 'walk', durationMin: 30, performedAt: store.clock() });
    for (const reward of store.getState().rewards) store.consumeReward(reward.id);
  }, defaultAppearance());
  await gotoTab(page, 'train');
  const week = page.getByRole('region', { name: 'Training consistency' });
  const history = page.getByTestId('history');
  await expect(week).toContainText('Today’s training counted.');
  await expect(week).toContainText('1 of 3 days');
  await expect(history).toContainText('Today');
  await page.clock.fastForward('03:00');
  await page.screenshot({ path: info.outputPath('monday-390.png'), animations: 'disabled', style: 'nextjs-portal {display:none}' });
  await expect(week).toContainText('0 of 3 days');
  await expect(week).toContainText('First credited session today');
  await expect(history).toContainText('Yesterday');
  await expect(history.getByRole('button')).toHaveCount(1);

  // Model a page restored after its midnight timer was suspended.
  await page.clock.setSystemTime(new Date('2026-12-15T08:00:00-08:00'));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(history).toContainText('Sun 13 Dec');
});
