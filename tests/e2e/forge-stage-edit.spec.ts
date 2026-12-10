import { expect, test, type Page } from '@playwright/test';
import { createMemoryStorage, SAVE_PREFIX } from '../../src/core/save/store';
import { GameStore } from '../../src/state/store';
import { gotoTab, openApp } from './helpers';

async function openStageThresholdWorkout(page: Page) {
  const store = new GameStore(createMemoryStorage(), () => '2026-12-09T09:00:00+10:00');
  store.enterDemo('day1');
  for (let day = 1; day <= 4; day++) {
    store.logWorkout({ id: 'run' + day, title: 'Morning run', category: 'run', durationMin: 45, rpe: 8,
      performedAt: `2026-11-0${day}T07:00:00Z` });
  }
  const save = store.getState().save!;
  const upper = store.getState().derived!.progress.archetype.stageTitle;
  const edit = store.editWorkout('run4', { durationMin: 20 });
  if (!edit.ok) throw new Error(edit.errors.join(', '));
  expect(edit.reward.after.stage).toBeLessThan(edit.reward.before.stage);
  const lower = edit.reward.after.archetype.stageTitle;

  await page.addInitScript(({ key, slot, data }) => {
    localStorage.setItem(key, data);
    localStorage.setItem('repbound:last-slot', slot);
  }, { key: SAVE_PREFIX + save.slot, slot: save.slot, data: JSON.stringify(save) });
  await openApp(page, { fixedClock: true });
  await gotoTab(page, 'train');
  const row = page.getByTestId('hist-run4');
  await row.click();
  return { row, upper, lower };
}

test('shortening a workout reports the lower stage and restoring it earns the stage reveal', async ({ page }, info) => {
  const { row, upper, lower } = await openStageThresholdWorkout(page);
  for (let step = 0; step < 5; step++) await page.getByTestId('duration-minus').click();
  await page.getByTestId('btn-save-edit').click();
  await page.getByTestId('btn-forge-skip').click();
  const moment = page.getByTestId('stage-moment');
  const gains = page.getByTestId('forge-gains');
  await expect(moment.or(gains)).toBeVisible();
  const announcedStage = await moment.isVisible();
  await page.screenshot({ path: info.outputPath('stage-correction.png'), animations: 'disabled' });
  expect(announcedStage).toBe(false);
  await expect(gains.getByText('Current stage', { exact: true })).toBeVisible();
  await expect(gains.getByText(lower, { exact: true })).toBeVisible();
  await page.getByTestId('btn-forge-continue').click();

  await row.click();
  for (let step = 0; step < 5; step++) await page.getByTestId('duration-plus').click();
  await page.getByTestId('btn-save-edit').click();
  await page.getByTestId('btn-forge-skip').click();
  await expect(moment.getByTestId('stage-title')).toHaveText(upper);
});

test('deleting the workout that earned a stage shows the recalculated stage', async ({ page }) => {
  const { lower } = await openStageThresholdWorkout(page);
  await page.getByTestId('btn-delete').click();
  await page.getByTestId('btn-delete-confirm').click();
  await page.getByTestId('btn-forge-skip').click();
  const gains = page.getByTestId('forge-gains');
  await expect(gains.getByText('Rewards recalculated', { exact: true })).toBeVisible();
  await expect(gains.getByText('Current stage', { exact: true })).toBeVisible();
  await expect(gains.getByText(lower, { exact: true })).toBeVisible();
});
