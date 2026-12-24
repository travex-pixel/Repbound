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
  await tap('Start a gym workout', 'Pin City Arms', 'Start City Arms','All sets');
  await expect(page.getByRole('button', { name: 'Complete Bench curl set 1' })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});

test('a replay carries the look and timing across contexts without adding workouts', async ({
  page,
  browser,
}) => {
  const create = async (p: typeof page, url: string) => {
    await p.goto(url);
    await p.getByRole('checkbox').check();
    const tap = async (name: string) => p.getByRole('button', { name, exact: true }).click();
    await tap('Build my athlete');
    await p.getByLabel('Athlete name').fill('PrivateName');
    await tap('Create athlete');
    await p.getByRole('button', { name: 'Log workout', exact: true }).waitFor();
    return tap;
  };
  const tap = await create(page, '/athlete');
  const stats = await page.locator('.rb-scoreline').textContent();
  await tap('Play');
  await page.locator('.ar-launch').click();
  await page.getByLabel('Race alias').fill('Wind');
  await tap('Run & challenge');
  await expect(page.locator('.ar-jump')).toHaveAttribute('data-cue', 'Jump now', { timeout: 8000 });
  await tap('Jump');
  await page.getByRole('button', { name: 'Challenge a mate' }).waitFor({ timeout: 33000 });
  await tap('Challenge a mate');
  const url = await page.getByLabel('Race link').inputValue();
  const shared = JSON.parse(Buffer.from(url.split('#heat=')[1], 'base64url').toString());
  expect(shared.jumps).toHaveLength(1);
  expect(JSON.stringify(shared)).not.toContain('PrivateName');
  await tap('Leave');
  await page.reload();
  await expect(page.locator('.rb-scoreline')).toHaveText(stats!);
  const guest = await browser.newPage();
  try {
    const race = await create(guest, url);
    await race('Race invite');
    await expect(guest.getByText('Wind · +0%')).toBeVisible();
    await race('Race replay');
    await expect(guest.locator('.ar-track')).toBeVisible();
  } finally {
    await guest.close();
  }
});
