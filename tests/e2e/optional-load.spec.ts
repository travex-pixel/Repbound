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
  for (const id of ['bench-press', 'squat']) {
    await sheet.getByTestId('btn-add-exercise').click();
    await sheet.getByTestId('exercise-search').fill(id.replace('-', ' '));
    await sheet.getByTestId('pick-' + id).click();
  }
  const load = sheet.getByRole('textbox', { name: 'Load in kilograms' }).last();
  await load.fill('35');
  await load.blur();
  await page.screenshot({ path: info.outputPath('strength-loads-390.png'), animations: 'disabled' });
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
  ]);
  expect(recorded.bests).toEqual({ squat: 35 });
});
