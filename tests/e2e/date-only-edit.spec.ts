import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import type { Workout } from '../../src/core/types';
import type { GameStore } from '../../src/state/store';
import { gotoTab, openApp } from './helpers';

test.use({ timezoneId: 'America/New_York' });

const workouts = (page: Page) => page.evaluate(() =>
  (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.getState().save!.workouts);

async function openImportedWorkout(page: Page, workout: Pick<Workout, 'id' | 'performedAt'>) {
  await openApp(page, { fixedClock: true });
  const createdAt = '2026-12-09T07:00:00-05:00';
  const save = newSave('player', { name: 'Rowan', appearance: defaultAppearance(), createdAt }, createdAt);
  save.onboarded = true;
  save.workouts.push({
    ...workout, title: 'Morning walk', category: 'walk', durationMin: 20, notes: 'River path', rpe: 4,
    loggedAt: createdAt, source: { kind: 'manual' },
  });
  const ok = await page.evaluate(text =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.importSave(text).ok,
  JSON.stringify(save));
  expect(ok).toBe(true);
  await gotoTab(page, 'train');
  await page.getByTestId(`hist-${workout.id}`).click();
  return page.getByTestId('edit-sheet');
}

test('a player supplies the missing time before editing a date-only workout', async ({ page }, info) => {
  const edit = await openImportedWorkout(page, { id: 'spring-walk', performedAt: '2026-03-08' });
  const original = await workouts(page);
  const time = edit.getByLabel('Workout time');
  await page.screenshot({ path: info.outputPath('edit.png'), animations: 'disabled' });
  await expect(time).toHaveValue('');
  await expect(edit.getByTestId('btn-save-edit')).toBeDisabled();
  await time.fill('07:30');
  await page.getByTestId('edit-sheet-close').click();
  expect(await workouts(page)).toEqual(original);
  await page.getByTestId('hist-spring-walk').click();
  await expect(time).toHaveValue('');
  await time.fill('02:30');
  await edit.getByTestId('btn-save-edit').click();
  await expect(edit.getByRole('alert')).toContainText('clock change');
  expect(await workouts(page)).toEqual(original);
  await time.fill('07:30');
  await edit.getByTestId('btn-save-edit').click();
  await expect(edit).toHaveCount(0);
  const saved = await workouts(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toEqual({ ...original[0], performedAt: '2026-03-08T07:30:00-04:00', loggedAt: saved[0].loggedAt });
});

test('a player chooses which occurrence of a repeated hour to record', async ({ page }, info) => {
  const edit = await openImportedWorkout(page, { id: 'fall-walk', performedAt: '2026-11-01' });
  await edit.getByLabel('Workout time').fill('01:30');
  const submit = edit.getByRole('button', { name: 'Save workout time' });
  await expect(submit).toBeDisabled();
  await expect(edit.getByRole('radio', { name: 'First occurrence (UTC-04:00)' })).toBeVisible();
  await edit.getByRole('radio', { name: 'Second occurrence (UTC-05:00)' }).check();
  await page.screenshot({ path: info.outputPath('repeated-hour.png'), animations: 'disabled' });
  await submit.click();
  await expect(edit).toHaveCount(0);
  expect((await workouts(page))[0].performedAt).toBe('2026-11-01T01:30:00-05:00');
});
