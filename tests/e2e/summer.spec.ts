import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('summer fit comparison, separate pet pieces and furnished Hearth persist on short phones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 560 });
  const hit = async (...names: (string | RegExp)[]) => {
    for (const name of names)
      await page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  };
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await hit('Build my athlete', 'Female');
  await page.getByLabel('Athlete name').fill('Evie');
  await hit(
    'Create athlete',
    'Train',
    'Strength',
    'Chest & triceps',
    '45',
    'Save workout',
    'Done',
    'Me',
    'Shop'
  );
  const dialog = page.getByRole('dialog');
  const fits = async () =>
    expect(await dialog.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(1);
  for (const name of ['Lagoon', 'Solstice', 'Noël']) {
    await hit(name + ' Free', 'View start');
    await expect(dialog.getByText('Start · ' + name, { exact: true })).toBeVisible();
    await hit('View today', 'Claim free', 'Wear outfit');
    await fits();
  }
  await hit('Close', 'Home', /Free gift/, 'Invite Ember home', /Lake friends/, 'Dress Ember');
  await hit('Berry bow', 'Bow tie', 'Bow tie', 'Sun hat', 'Flower lei', 'Santa hat', 'Cosy scarf');
  await fits();
  await hit(
    'Save outfit',
    'Decorate',
    'Sun villa',
    'Lounge',
    'Ivory sofa',
    'Display',
    'Star fir',
    'Save Hearth',
    'Light the tree'
  );
  await page.reload();
  await hit('Play hoops', 'Untimed aim');
  await expect(page.getByLabel('Aim at 50')).toBeEnabled();
  await hit('Exit hoops', 'Rest', /Lake friends/, 'Dress Ember');
  for (const name of ['Cosy scarf', 'Santa hat'])
    await expect(dialog.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await hit('Close', 'Settings', 'Backup & restore');
  const download = page.waitForEvent('download');
  await hit('Download backup');
  const { save } = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(save.workouts).toHaveLength(1);
  expect(save.hero.locker.retreat).toMatchObject({ Stay: 'villa', Lounge: 'chaise', Display: 'fir' });
  expect(save.hero.appearance.wear.jersey).toBe('noel');
  expect(save.hero.lake.styles[0]).toEqual({ head: 'santa', neck: 'scarf' });
});
