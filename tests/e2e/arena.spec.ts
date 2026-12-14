import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test('notes survive reload and the Home routine never pre-completes a set', async ({ page }) => {
  const tap = async (...names: string[]) => {
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
  };
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Ari');
  await tap('Create athlete', 'Start a gym workout', '＋ Start empty workout');
  await page.getByLabel('Workout name').fill('City Arms');
  await tap('＋ Exercise');
  await page.getByLabel('Search exercises').fill('Bench curl');
  await tap('＋ Create', 'Cable', 'Create & add');
  await page.getByText('＋ Exercise note').click();
  await page.getByLabel('Bench curl note').fill('One notch lower');
  await page.getByLabel('Bench curl reps 1').fill('12');
  await tap('Complete Bench curl set 1');
  await page.reload();
  await tap('Resume workout', 'Finish workout');
  await page.getByLabel('Session notes').fill('x'.repeat(999) + '!');
  await tap('Save workout', 'Save routine');
  await page.reload();
  await tap('Settings', 'Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const save = JSON.parse(await readFile(await (await dl).path(), 'utf8')).save;
  expect(save.workouts).toHaveLength(1);
  expect(save.workouts[0].notes).toBe('x'.repeat(999) + '!');
  expect(save.workouts[0].exercises[0].note).toBe('One notch lower');
  await page.reload();
  await tap('Start a gym workout', 'Pin City Arms', 'Start City Arms');
  await expect(page.getByRole('button', { name: 'Complete Bench curl set 1' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});
