import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test.use({ hasTouch: true, reducedMotion: 'reduce' });
test('a set becomes a memory only after durable save, with one draft across views', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const tap = async (...names: string[]) => {
    for (const n of names) await button(n).tap();
  };
  const log = 'Log 70 kg × 8';
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Alex');
  await tap('Create athlete', 'Start a gym workout', '＋ Start empty workout');
  await page.getByLabel('Workout name').fill('Push Day');
  await tap('＋ Exercise');
  await page.getByLabel('Search exercises').fill('Bench press');
  await tap('Bench press');
  await page.getByLabel('Bench press kg 1').fill('70');
  await page.getByLabel('Bench press reps 1').fill('8');
  await tap('Complete Bench press set 1', '＋ Add set', 'Complete Bench press set 2', '＋ Add set');
  await page.getByLabel('Bench press reps 3').fill('7');
  await tap('Complete Bench press set 3', 'Finish workout');
  await page.getByLabel('Minutes').fill('30');
  await page.getByLabel('Training date').fill(new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10));
  await tap(
    'Save workout',
    'Save routine',
    'Done',
    'Start a gym workout',
    'Pin Push Day',
    'Start Push Day',
    'Rest · Off',
    log,
    '+15 s'
  );
  await page.reload();
  await tap('Resume workout');
  await expect(page.getByText(/Rest 1:/)).toBeVisible();
  await tap('Skip', 'All sets');
  await expect(button('Complete Bench press set 1')).toHaveAttribute('aria-pressed', 'true');
  await tap('Train with me', log, 'Skip', 'Increase reps', log, 'Undo', log, 'Finish workout');
  await page.getByLabel('Minutes').fill('30');
  await page.evaluate(() => {
    const fn = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (args[1] === 'readwrite' && this.name === 'repbound') {
        IDBDatabase.prototype.transaction = fn;
        throw new DOMException('Storage full', 'QuotaExceededError');
      }
      return fn.call(this, typeof args[0] === 'string' ? args[0] : Array.from(args[0]), args[1], args[2]);
    };
  });
  await tap('Save workout');
  await expect(page.getByText('Save unconfirmed')).toBeVisible();
  await expect(page.locator('.more-rep')).toHaveCount(0);
  await tap('Retry saving');
  await expect(page.locator('.more-rep')).toHaveText('70 kg · 7 → 8 reps');
  await tap('See session contribution', 'Close', 'Done');
  await page.reload();
  await tap('Greet your athlete');
  await expect(page.locator('.more-rep')).toBeVisible();
  await tap('Done', 'Me', 'Records', 'Reps at 70 kg');
  const chart = page.getByRole('slider', { name: 'Explore sessions' });
  await expect(chart).toHaveAttribute('aria-valuetext', /24 reps.*8 \+ 8 \+ 8/);
  await chart.press('ArrowLeft');
  await expect(chart).toHaveAttribute('aria-valuetext', /23 reps.*8 \+ 8 \+ 7/);
  const card = page.waitForEvent('download');
  await tap('↓ Save progress card');
  const png = await readFile(await (await card).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  await tap('Home', 'Start Push Day', 'Last time · 70 kg × 8 ›');
  await expect(chart).toHaveAttribute('aria-valuetext', /24 reps/);
  await tap('Back to set', 'All sets');
  await expect(page.getByLabel('Bench press reps 3')).toHaveValue('8');
  await tap('Train with me', 'Options', 'Confirm sets 1, 2, 3 · 70 kg × 8 each', 'Undo');
  await expect(button(log)).toBeVisible();
  await tap('Home', 'Settings', 'Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const save = JSON.parse(await readFile(await (await dl).path(), 'utf8')).save;
  expect(save.workouts).toHaveLength(2);
});
test('logged sport can be remembered with dialogue off without another save', async ({ page }) => {
  const tap = async (...names: string[]) => {
    for (const name of names) await page.getByRole('button', { name, exact: true }).tap();
  };
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Noah');
  await tap('Create athlete', 'Settings');
  await page.getByText('Appearance & accessibility', { exact: true }).click();
  await tap('Dialogue · On', 'Home', 'Log workout', 'Pickleball', '45', 'Save workout', 'Done');
  await page.reload();
  await expect(page.getByText(/Our first pickleball/)).toHaveCount(0);
  await tap('Greet your athlete');
  await expect(page.locator('.rb-reward .rb-name h2')).toContainText('Pickleball');
  await tap('Done', 'Me', 'History', 'Full history');
  await expect(page.getByRole('button', { name: 'Correct' })).toHaveCount(1);
});
