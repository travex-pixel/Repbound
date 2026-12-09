import { expect, test } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { bootDemo, gotoTab } from './helpers';

test('editing distance retains the recorded effort and clears the distance from history', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    const result = store.logWorkout({ id: 'distance-fixture', category: 'run', title: 'Morning run',
      durationMin: 30, performedAt: store.clock(), distanceKm: 0.5, rpe: 7 });
    if (!result.ok) throw new Error(result.errors.join(', '));
    store.consumeReward(result.reward.id);
  });
  await gotoTab(page, 'train');
  await page.getByTestId('hist-distance-fixture').click();
  await page.getByTestId('distance-minus').click();
  await page.getByTestId('btn-save-edit').click();
  const result = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    const workout = store.getState().save!.workouts.find(w => w.id === 'distance-fixture')!;
    return { rpe: workout.rpe, distance: workout.distanceKm ?? null };
  });
  await page.getByTestId('forge-gains').waitFor();
  await page.screenshot({ path: info.outputPath('workout-edit-390.png'), style: 'nextjs-portal {display:none}' });
  expect(result).toEqual({ rpe: 7, distance: null });
});
