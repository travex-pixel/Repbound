import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test('Hevy sets, notes and new items survive a backup without repeat credit', async ({
  page,
  browser,
  baseURL,
}) => {
  const buttons =
    (p: typeof page) =>
    async (...names: string[]) => {
      for (const name of names) await p.getByRole('button', { name, exact: true }).click();
    };
  const tap = buttons(page);
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await tap('Build my athlete', 'Female');
  await page.getByLabel('Athlete name').fill('Jo');
  await tap('Create athlete', 'Train', 'Import Hevy');
  const upload = async (p: typeof page) =>
    p.locator('.hv input[type=file]').setInputFiles({
      name: 'workouts.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'title,start_time,end_time,description,exercise_title,exercise_notes,weight_kg,reps\nClub,"1 Jan 2026, 07:00","1 Jan 2026, 07:45",Private,Bench Press (Barbell),Slow,55,8\nWeekend,"1 Jan 2025, 07:00","1 Jan 2025, 07:45",,Squat,,20,10'
      ),
    });
  await upload(page);
  await page.getByLabel('Find a session').fill('bench');
  await page.getByRole('button', { name: /Club 2026/ }).click();
  await page.getByLabel('Include private notes').check();
  await tap(
    'Save my completed workout',
    'Save routine',
    'Done',
    'Me',
    'Shop',
    'Sakura Free',
    'Claim free',
    'Wear outfit',
    'Close',
    'Home',
    'Decorate',
    'Lounge',
    'Paw café',
    'Display',
    'Koi garden',
    'Save Hearth',
    'Wave to the koi'
  );
  await page.reload();
  await tap('Settings', 'Backup & restore');
  const file = page.waitForEvent('download');
  await tap('Download backup');
  const path = await (await file).path();
  const { save } = JSON.parse(await readFile(path, 'utf8'));
  expect(save.workouts).toHaveLength(1);
  expect(save.workouts[0]).toMatchObject({
    notes: 'Private',
    durationMin: 45,
    exercises: [{ exerciseId: 'bench-press', note: 'Slow', loadKg: 55, reps: 8 }],
    source: { provider: 'hevy', verified: false },
  });
  expect(save.templates.some((t: { name: string }) => t.name === 'Club')).toBe(true);
  expect(save.hero.appearance.wear.jersey).toBe('sakura');
  expect(save.hero.locker.retreat).toMatchObject({ Lounge: 'berry', Display: 'reef' });
  const other = await browser.newPage({ baseURL, viewport: { width: 360, height: 560 } });
  try {
    await other.goto('/athlete');
    await other.getByRole('checkbox').check();
    const hit = buttons(other);
    await hit('Restore a backup');
    await other.getByLabel('Backup file').setInputFiles(path);
    await hit('Restore athlete', 'Wave to the koi', 'Train', 'Import Hevy');
    await upload(other);
    await other.getByRole('button', { name: /Club · In history/ }).click();
    await expect(other.getByRole('button', { name: 'Save my completed workout' })).toBeDisabled();
    await hit('Start as new gym workout');
    await expect(other.getByRole('button', { name: 'Complete Bench press set 1' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await other.reload();
    await hit('Resume workout');
    await expect(other.getByRole('button', { name: 'Complete Bench press set 1' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  } finally {
    await other.close();
  }
});
test('public link failure is recoverable, sets can be pasted offline with a manual match', async ({
  page,
}) => {
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  const tap = async (...names: string[]) => {
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
  };
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Lee');
  await tap('Create athlete', 'Train', 'Import Hevy');
  await page.context().setOffline(true);
  const box = page.locator('.hv textarea');
  await box.fill('https://hevy.com/workout/Example123');
  await tap('Check public link');
  await expect(page.getByText(/Couldn’t read that public workout/)).toBeVisible();
  await box.fill('5 Jan 2026, 07:00\n30 min\nRope curl (Cable)\nSet 1: 10 kg x 12');
  await tap('Review workout');
  await page.getByLabel('Match Rope curl (Cable)').selectOption({ label: 'Custom · biceps' });
  await tap('Save my completed workout', 'Done');
  await page.context().setOffline(false);
  await page.reload();
  await tap('Me', 'History', 'Full history');
  await expect(page.getByText(/HEVY · SELF-REPORTED/)).toBeVisible();
});

test('paste Workout Text, pick missing duration, explicitly save and reject another paste', async ({
  page,
  context,
}) => {
  const text = [
    'Lunch session ☀️',
    'Friday, Feb 6, 2026 at 12:25',
    '',
    'Shoulder Press (Dumbbell)',
    'Set 1: 12 kg x 10',
    'Set 2: 10 kg x 11',
    '',
    'Goblet Squat',
    'Set 1: 20 kg x 5',
    '',
    'Incline Bench Press (Dumbbell)',
    'Set 1: 17.5 kg x 6',
    '',
    'Leg Extension (Machine)',
    'Set 1: 30 kg x 5',
    '',
    '@hevyapp',
    'https://hevy.com/workout/Example123',
  ].join('\n');
  await page.setViewportSize({ width: 360, height: 560 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const tap = async (...names: string[]) => {
    for (const name of names) await button(name).click();
  };
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Rae');
  await tap('Create athlete', 'Train', 'Import Hevy');
  let requests = 0;
  page.on('request', (r) => {
    if (r.url().includes('hevy')) requests++;
  });
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await tap('Paste workout');
  await expect(page.getByText('4 exercises · 5 sets · 37 reps')).toBeVisible();
  const save = 'Save my completed workout';
  await expect(button(save)).toBeDisabled();
  expect(await page.getByRole('dialog').evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(
    1
  );
  await expect(
    page.locator('.hv-lift summary b').filter({ hasText: 'Dumbbell shoulder press' })
  ).toBeVisible();
  await expect(page.getByRole('dialog').locator('.hv-lift[open]')).toHaveCount(0);
  await tap('60', save, 'Done');
  await page.reload();
  await tap('Train', 'Import Hevy');
  await page.locator('.hv textarea').focus();
  await page.keyboard.press('Control+v');
  await expect(page.getByText(/Already recorded/)).toBeVisible();
  await expect(button(save)).toBeDisabled();
  expect(requests).toBe(0);
});
