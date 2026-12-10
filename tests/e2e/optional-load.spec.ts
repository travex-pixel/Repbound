import { expect, test } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { defaultAppearance } from '../../src/core/save/schema';
import { flushStorage, gotoTab, openApp } from './helpers';

test('new strength exercises only record an external load when entered', async ({ page }, info) => {
  await openApp(page);
  await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
  }, defaultAppearance());
  await gotoTab(page, 'train');
  await page.getByTestId('btn-custom').click();
  await page.getByTestId('cat-strength').click();
  const sheet = page.getByTestId('custom-sheet');
  for (const id of ['bench-press', 'squat', 'row', 'bicep-curl']) {
    await sheet.getByTestId('btn-add-exercise').click();
    await sheet.getByTestId('exercise-search').fill(id.replace('-', ' '));
    await sheet.getByTestId('pick-' + id).click();
  }
  const loads = sheet.getByRole('textbox', { name: 'Load in kilograms' });
  await expect(loads.last()).toHaveValue('');
  await loads.nth(1).fill('35');
  await loads.nth(2).fill('0');
  await loads.first().fill('20');
  await loads.first().clear();
  await loads.first().blur();
  await page.screenshot({ path: info.outputPath('strength-loads-390.png'), animations: 'disabled' });
  await expect(loads.first()).toHaveValue('');
  await expect(loads.nth(2)).toHaveValue('0');
  await sheet.getByTestId('btn-forge-it-custom').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  const recorded = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    const { save, derived } = store.getState();
    return { exercises: save?.workouts.at(-1)?.exercises, bests: derived?.progress.personalBests };
  });
  expect(recorded.exercises).toEqual([
    { exerciseId: 'bench-press', sets: 3, reps: 10 },
    { exerciseId: 'squat', sets: 3, reps: 10, loadKg: 35 },
    { exerciseId: 'row', sets: 3, reps: 10, loadKg: 0 },
    { exerciseId: 'bicep-curl', sets: 3, reps: 10 },
  ]);
  expect(recorded.bests).toEqual({ squat: 35 });
});
