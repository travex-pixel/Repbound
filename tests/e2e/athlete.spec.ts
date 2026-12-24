import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function join(page: Page) {
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
}
async function create(page: Page) {
  await join(page);
  await button(page, 'Build my athlete').click();
  await button(page, 'Female').click();
  await page.getByLabel('Athlete name').fill('River');
  await button(page, 'Create athlete').click();
  await expect(page.getByRole('heading', { name: 'River' })).toBeVisible();
}
async function save(page: Page) {
  await page.getByRole('button', { name: 'Log workout' }).click();
  await button(page, 'Sports').click();
  await button(page, 'Badminton').click();
  await button(page, '45').click();
  await button(page, 'Save workout').click();
  await expect(page.getByRole('heading', { name: 'Nice work, River!' })).toBeVisible();
}
test('@critical an athlete logs, recovers across reload and exports a private portrait', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  await save(page);
  await page.reload();
  await expect(button(page, 'Repeat Badminton · 45 min')).toBeVisible();
  await button(page, 'Repeat Badminton · 45 min').click();
  await button(page, 'Save workout').click();
  await expect(page.locator('main').getByRole('alert')).toContainText('similar');
  await button(page, 'Me').click();
  await button(page, 'Progress').click();
  await button(page, 'Timeline').click();
  const pixels = () =>
    page
      .locator('[data-art=portrait]')
      .first()
      .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const before = await pixels();
  await page.waitForTimeout(420);
  expect(await pixels()).toEqual(before);
  await button(page, 'Make journey card').click();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  const download = page.waitForEvent('download');
  await button(page, 'Download PNG').click();
  const png = await readFile(await (await download).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([960, 1080]);
  await expect(page.locator('main')).not.toContainText('River');
  await button(page, 'Me').click();
  await button(page, 'History').click();
  await button(page, 'Full history').click();
  await button(page, 'Correct').click();
  await button(page, '60').click();
  await button(page, 'Save correction').click();
  await expect(page.getByText('Badminton · 60 min')).toBeVisible();
});

test('@critical a fresh browser restores history, rejects junk and can undo a replacement', async ({
  browser,
  page,
  baseURL,
}) => {
  await create(page);
  await save(page);
  await button(page, 'Done').click();
  await button(page, 'Settings').click();
  await button(page, 'Backup & restore').click();
  const download = page.waitForEvent('download');
  await button(page, 'Download backup').click();
  const file = await (await download).path();
  const other = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  try {
    await join(other);
    await button(other, 'Restore a backup').click();
    const upload = other.getByLabel('Backup file');
    await upload.setInputFiles(file);
    await button(other, 'Restore athlete').click();
    await expect(button(other, 'Repeat Badminton · 45 min')).toBeVisible();
    await button(other, 'Settings').click();
    await button(other, 'Backup & restore').click();
    await upload.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await expect(other.getByRole('status')).toBeVisible();
    const data = JSON.parse(await readFile(file, 'utf8'));
    data.save.hero.name = 'Lake';
    await upload.setInputFiles({
      name: 'other.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
    await button(other, 'Replace my history').click();
    await expect(other.getByRole('heading', { name: 'Lake' })).toBeVisible();
    await other.reload();
    await button(other, 'Settings').click();
    await button(other, 'Backup & restore').click();
    await button(other, 'Review pre-restore copy').click();
    await button(other, 'Replace my history').click();
    await expect(other.getByRole('heading', { name: 'River' })).toBeVisible();
  } finally {
    await other.close();
  }
});

test('the installed athlete shell logs offline and reopens a confirmed workout', async ({
  page,
  context,
}) => {
  test.skip(!!process.env.E2E_DEV, 'Service worker needs the production build.');
  await create(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  try {
    await page.reload();
    await save(page);
    await page.reload();
    await expect(button(page, 'Repeat Badminton · 45 min')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test('creator, Home and Me fit phone, tablet and desktop widths', async ({ page }) => {
  await create(page);
  for (const width of [360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const view of ['Train', 'Me', 'Home']) {
      await button(page, view).click();
      await expect(button(page, view)).toHaveAttribute('aria-current', 'page');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(
        await page.locator('main button:visible').evaluateAll((nodes) =>
          nodes
            .filter((b) => {
              const { width, height } = b.getBoundingClientRect();
              return width < 44 || height < 44;
            })
            .map((b) => b.textContent)
        )
      ).toEqual([]);
    }
  }
});

test('@critical a rejected IndexedDB write offers recovery and retries without duplicating the workout', async ({
  page,
}) => {
  await create(page);
  await page.getByRole('button', { name: 'Log workout' }).click();
  await button(page, 'Strength').click();
  await button(page, '45').click();
  await page.evaluate(() => {
    // Reject the next transaction before any request reaches IndexedDB.
    const original = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (args[1] === 'readwrite' && this.name === 'repbound') {
        IDBDatabase.prototype.transaction = original;
        throw new DOMException('Simulated full disk', 'QuotaExceededError');
      }
      const stores = typeof args[0] === 'string' ? args[0] : Array.from(args[0]);
      return original.call(this, stores, args[1], args[2]);
    };
  });
  await button(page, 'Save workout').click();
  await expect(page.getByRole('heading', { name: 'Save unconfirmed' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nice work, River!' })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await button(page, 'Download recovery file').click();
  const recovery = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(recovery.save.workouts).toHaveLength(1);
  await button(page, 'Retry saving').click();
  await expect(button(page, 'Done')).toBeVisible();
  await page.reload();
  await button(page, 'Me').click();
  await button(page, 'History').click();
  await button(page, 'Full history').click();
  await expect(button(page, 'Correct')).toHaveCount(1);
});

test('the opt-in diary exports events without the athlete name and can be erased', async ({ page }) => {
  await join(page);
  await button(page, 'Build my athlete').click();
  await page.getByLabel('Athlete name').fill('River');
  const consent = page.getByLabel(/Keep a private diary/);
  await expect(consent).not.toBeChecked();
  await consent.check();
  await button(page, 'Create athlete').click();
  await button(page, 'Rest').click();
  await button(page, 'Settings').click();
  const download = page.waitForEvent('download');
  await button(page, 'Download diary').click();
  const raw = await readFile(await (await download).path(), 'utf8');
  expect(raw).not.toContain('River');
  expect(JSON.parse(raw)).toContainEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), 'created']);
  expect(raw).toContain('rest_interaction');
  // The controlled checkbox only changes after IndexedDB confirms deletion.
  await page.getByLabel('Keep a local diary').click();
  await expect(page.getByLabel('Keep a local diary')).not.toBeChecked();
  await expect(button(page, 'Download diary')).toHaveCount(0);
  await page.reload();
  await button(page, 'Settings').click();
  await expect(page.getByLabel('Keep a local diary')).not.toBeChecked();
});

test('camp actions cannot stack, long runs need confirmation and replay never logs twice', async ({
  page,
}) => {
  await create(page);
  await button(page, 'Dumbbell').click();
  await button(page, 'Rest').click();
  await expect(page.locator('[data-move=curl]')).toHaveCount(0);
  await expect(page.locator('[data-move=sit]')).toHaveCount(1);
  await button(page, 'Train').click();
  await button(page, 'Run').click();
  await expect(page.locator('[data-move=run]')).toHaveCount(1);
  await page.getByLabel('Minutes', { exact: true }).fill('600');
  page.once('dialog', (d) => d.dismiss());
  await button(page, 'Save workout').click();
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('600');
  page.once('dialog', (d) => d.accept());
  await button(page, 'Save workout').click();
  await button(page, 'Skip').click();
  await button(page, 'Replay').click();
  await expect(page.locator('[data-move=run]')).toHaveAttribute('data-phase', 'act');
  await button(page, 'Done').click();
  await page.reload();
  await expect(button(page, 'Repeat Run · 600 min')).toBeVisible();
  await button(page, 'Me').click();
  await button(page, 'History').click();
  await button(page, 'Full history').click();
  await expect(button(page, 'Correct')).toHaveCount(1);
});

test('the core game fits short and tall viewports, with creation and navigation intact', async ({ page }) => {
  test.setTimeout(100000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const check = async (name: string) => {
    for (const [width, height] of [
      [360, 560],
      [360, 640],
      [390, 844],
      [430, 932],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      );
      const result = await page.locator('.rb-page').evaluate((el) => {
        const root = document.documentElement;
        return [
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight,
          root.scrollWidth - innerWidth,
          root.scrollHeight - innerHeight,
        ];
      });
      if (name === 'landing') {
        const clearance = await page
          .locator('.rb-example')
          .evaluate(
            (el) =>
              el.querySelector('[data-art=portrait]')!.getBoundingClientRect().top -
              el.querySelector('button')!.getBoundingClientRect().bottom
          );
        expect(clearance).toBeGreaterThanOrEqual(0);
      }
      expect.soft(result, name + ' ' + width + 'x' + height).toEqual([0, 0, 0, 0]);
    }
  };
  await join(page);
  await check('landing');
  await button(page, 'Preview 10 workouts').click();
  await button(page, 'Preview 100 workouts').click();
  await button(page, 'Build my athlete').click();
  await page.getByLabel('Athlete name').fill('Rowan');
  for (const name of ['Body', 'Hair', 'Face', 'Accessories', 'Shoes', 'Bottoms', 'Tops']) {
    await button(page, name).click();
    await check(name);
  }
  await button(page, 'Create athlete').click();
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible();
  await check('camp');
  for (const name of [
    'Train',
    'Basketball',
    '30',
    'Save workout',
    'Progress',
    'Progress',
    'Stats',
    'Timeline',
    'History',
    'Home',
    'Train',
  ]) {
    await button(page, name).click();
    if (name === 'Save workout') await button(page, 'Done').waitFor();
    await check(name);
  }
  await button(page, 'Sprints').click();
  await button(page, 'Distance, details & date').click();
  await check('sprint details');
  await button(page, 'Train').click();
  await button(page, 'Strength').click();
  await button(page, 'Focus & date').click();
  await check('strength details');
  await button(page, 'Home').click();
  await button(page, 'Settings').click();
  await check('settings');
  await button(page, 'Me').click();
  await button(page, 'Change look').click();
  await button(page, 'Female').click();
  await button(page, 'Accessories').click();
  await button(page, 'More ›').click();
  await button(page, 'Stud').click();
  await button(page, 'Save changes').click();
  await button(page, 'Home').click();
  await button(page, 'Repeat Basketball · 30 min').waitFor();
  await page.reload();
  await expect(button(page, 'Repeat Basketball · 30 min')).toBeVisible();
  await button(page, 'Settings').click();
  await button(page, 'Me').click();
  await button(page, 'Change look').click();
  await expect(button(page, 'Female')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Accessories').click();
  await button(page, 'More ›').click();
  await expect(button(page, 'Stud')).toHaveAttribute('aria-pressed', 'true');
});

test('two athlete tabs cannot overwrite one another', async ({ page, context }) => {
  await create(page);
  const second = await context.newPage();
  await second.goto('/athlete');
  await expect(second.getByText('Your athlete is open in another tab.', { exact: false })).toBeVisible({
    timeout: 15000,
  });
  await save(page);
  await page.close();
  await expect(button(second, 'Repeat Badminton · 45 min')).toBeVisible({ timeout: 15000 });
  await second.close();
});

test('Gym keeps interrupted sets, corrections and routines separate from actual training', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = (name: string) => button(page, name).click();
  await tap('Train');
  await tap('Start a gym workout');
  await tap('＋ Start empty workout');
  await page.getByLabel('Workout name').fill('Push Day');
  for (const [name, weight, reps] of [
    ['Bench press', '100', '8'],
    ['Overhead press', '50', '10'],
    ['Tricep extension', '25', '12'],
  ]) {
    await tap('＋ Exercise');
    await page.getByLabel('Search exercises').fill(name);
    await tap(name);
    await page.getByLabel(name + ' kg 1').fill(weight);
    await page.getByLabel(name + ' reps 1').fill(reps);
    await tap('Complete ' + name + ' set 1');
    await button(page, '＋ Add set').last().click();
    await tap('Complete ' + name + ' set 2');
  }
  await page.getByLabel('Bench press kg 2').fill('95');
  await page.getByLabel('Bench press reps 2').fill('7');
  await expect(button(page, 'Complete Bench press set 2')).toHaveAttribute('aria-pressed', 'false');
  await tap('Complete Bench press set 2');
  await page.reload();
  await tap('Train');
  await tap('Resume workout');
  await expect(page.getByLabel('Bench press kg 2')).toHaveValue('95');
  await tap('Finish workout');
  await page.getByLabel('Minutes').fill('50');
  await tap('Save workout');
  await expect(page.getByText('6 sets · 3,065 kg lifted')).toBeVisible();
  await tap('Save routine');
  await tap('Me');
  await tap('Progress');
  await tap('Records');
  await expect(page.getByText('100 kg', { exact: true })).toBeVisible();
  await tap('Next best');
  await expect(page.getByText('50 kg', { exact: true })).toBeVisible();
  await tap('Me');
  await tap('History');
  await tap('Full history');
  await tap('Correct');
  await page.getByLabel('Bench press kg 2').fill('90');
  await tap('Complete Bench press set 2');
  await tap('Finish workout');
  await tap('Save correction');
  await expect(button(page, 'Correct')).toHaveCount(1);
  await expect(page.getByText(/bench press .*7 .*90 kg/i)).toBeVisible();
  await page.reload();
  await tap('Train');
  await tap('Start a gym workout');
  await tap('Push Day ›');
  await tap('All sets');
  await expect(page.getByLabel('Bench press kg 2')).toHaveValue('95');
  await expect(button(page, 'Complete Bench press set 2')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('0 sets')).toBeVisible();
});
test('tap to move and three shots retain a personal score without a workout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  await page.locator('.rb-ground').click({ position: { x: 56, y: 50 } });
  await expect(page.locator('.rb-camp canvas')).toHaveAttribute('data-x', /^-\d+/);
  await button(page, 'Play hoops').click();
  for (const step of [5, 6, 0]) {
    const aim = page.getByLabel('Aim at 50');
    await expect(aim).toBeEnabled();
    await aim.press('Home');
    for (let i = 0; i < step; i++) await aim.press('PageUp');
    await button(page, 'Shoot').click();
  }
  await expect(page.getByText('Final 5/9 · Best 5')).toBeVisible();
  await button(page, 'Exit hoops').click();
  await page.reload();
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible();
  await button(page, 'Me').click();
  await button(page, 'History').click();
  await button(page, 'Full history').click();
  await expect(page.getByText('Your training journal is empty.')).toBeVisible();
});
test('a favourite remembers duration, repeat is editable and deletion recalculates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = (name: string) => button(page, name).click();
  for (const name of [
    'Train',
    'Basketball',
    'Favourite',
    '60',
    'Save workout',
    'Done',
    'Repeat Basketball · 60 min',
    '45',
    'Save workout',
    'Done',
    'Train',
    'Favourites',
    'Basketball',
  ])
    await tap(name);
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('45');
  await tap('Me');
  await tap('History');
  await tap('Full history');
  await expect(button(page, 'Remove')).toHaveCount(2);
  page.once('dialog', (d) => d.accept());
  await button(page, 'Remove').first().click();
  await expect(button(page, 'Remove')).toHaveCount(1);
  await tap('Home');
  await expect(button(page, 'Repeat Basketball · 60 min')).toBeVisible();
});

test('split, contrasting session and Me survive a real reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = (name: string) => button(page, name).click();
  for (const [split, duration] of [
    ['Chest & triceps', '45'],
    ['Legs', '60'],
  ]) {
    await tap('Train');
    await tap('Strength');
    await tap(split);
    await tap(duration);
    await tap('Save workout');
    await expect(button(page, 'Done')).toBeVisible();
    await page.reload();
    await tap('Repeat Strength · ' + duration + ' min');
    await expect(button(page, split)).toHaveAttribute('aria-pressed', 'true');
  }
  await tap('Me');
  await tap('Rear');
  await tap('Flex');
  await expect(page.getByRole('img', { name: 'Rear view' })).toBeVisible();
  await tap('Progress');
  await tap('Timeline');
  await expect(page.getByLabel('Earlier session')).toHaveAttribute('max', '1');
  await tap('Me');
  await tap('History');
  await tap('Weekly recap');
  await expect(page.getByText('Strength ×2')).toBeVisible();
  await tap('Set weekly goal');
  await tap('1');
  await tap('Save goal');
  await tap('Done');
  await expect(button(page, '1 / 1 day · Change')).toBeVisible();
});

test('two named splits, independent music mute and a three-tap repeat survive reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = (name: string) => button(page, name).click();
  await tap('Settings');
  await tap('Music');
  await tap('Train');
  await tap('Strength');
  for (const [split, minutes, name] of [
    ['Chest & triceps', '45', 'Push A'],
    ['Legs', '60', 'Lower B'],
  ]) {
    await tap(split);
    await tap(minutes);
    await tap('My splits');
    await page.getByLabel('Split name').fill(name);
    await tap('Save split');
    await expect(button(page, name + ' · ' + minutes + ' min')).toBeVisible();
    await tap('Done');
  }
  await page.reload();
  await tap('Settings');
  await expect(button(page, 'Music')).toHaveAttribute('aria-pressed', 'false');
  await tap('Train');
  await tap('Push A · 45 min');
  await expect(button(page, 'Chest & triceps')).toHaveAttribute('aria-pressed', 'true');
  await tap('Save workout');
  await expect(page.getByText('Chest & triceps · 45 min', { exact: true })).toBeVisible();
  await tap('Train');
  await tap('Strength');
  await tap('My splits');
  await tap('Lower B · 60 min');
  await expect(button(page, 'Legs')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('60');
});

test('sample training is separate and rewatching first sessions never rewrites the ledger', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tap = (name: string) => button(page, name).click();
  await join(page);
  await tap('Upper');
  await expect(page.getByRole('status')).toContainText('Demo');
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Ash');
  await tap('Create athlete');
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible();
  await expect(button(page, 'Open memories')).toHaveCount(0);
  for (const [split, minutes] of [
    ['Chest & triceps', '45'],
    ['Legs', '60'],
  ]) {
    await tap('Train');
    await tap('Strength');
    await tap(split);
    await tap(minutes);
    await tap('Save workout');
    await tap('Done');
  }
  await tap('Train');
  await tap('Strength');
  await tap('Chest & triceps');
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('45');
  await tap('Home');
  await tap('Open memories');
  await expect(page.getByText('First strength session')).toBeVisible();
  await expect(button(page, 'Older memory')).toHaveCount(0);
  await tap('View my athlete');
  await tap('Progress');
  await tap('Timeline');
  await tap('Slide to reveal');
  await page.getByLabel('Reveal starting appearance').fill('85');
  await page.reload();
  await tap('Me');
  await tap('History');
  await expect(button(page, 'Full history')).toBeVisible();
  await tap('Full history');
  await expect(button(page, 'Remove')).toHaveCount(2);
});

test('accessories preview, undo, persist and restore without rewriting training', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  await save(page);
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  async function backup() {
    await tap('Settings', 'Backup & restore');
    const dl = page.waitForEvent('download');
    await tap('Download backup');
    const file = await (await dl).path();
    return { file, data: JSON.parse(await readFile(file, 'utf8')).save };
  }
  await tap('Done');
  const original = await backup();
  await page.reload();
  await tap('Me', 'Change look', 'Accessories', 'Headphones', 'Cap', 'Watch', 'Headphones');
  await expect(button(page, 'Headphones')).toHaveAttribute('aria-pressed', 'false');
  await tap('↶ Undo', 'Save changes');
  await expect(button(page, 'Change look')).toBeVisible();
  await page.reload();
  const equipped = await backup();
  expect(equipped.data.hero.appearance.wear).toMatchObject({ headwear: 'cap', headset: true, watch: true });
  expect(equipped.data.workouts).toEqual(original.data.workouts);
  for (const snap of [original, equipped]) {
    await page.getByLabel('Backup file').setInputFiles(snap.file);
    await tap('Replace my history');
    await expect(button(page, 'Repeat Badminton · 45 min')).toBeVisible();
    const restored = await backup();
    expect(restored.data.hero.appearance).toEqual(snap.data.hero.appearance);
    expect(restored.data.workouts).toEqual(original.data.workouts);
  }
});

test('returning athletes keep their controls in place across Train filters and pages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  await save(page);
  const tap = (name: string) => button(page, name).click();
  await tap('Done');
  const fit = async () => {
    const result = await page
      .locator('.rb-page')
      .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth, el.scrollTop]);
    expect(result).toEqual([0, 0, 0]);
  };
  for (const [width, height] of [
    [393, 724],
    [412, 750],
    [360, 601],
    [360, 560],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await fit();
    await tap('Train');
    // Measure the row, independent of a button's press transform and fractional container sizing.
    const anchor = () => page.locator('.rb-picker .rb-tabs').evaluate((el) => el.getBoundingClientRect().top);
    const y = await anchor();
    for (const name of ['More ›', 'Recent', 'Favourites', 'Sports', 'All']) {
      await tap(name);
      expect(Math.abs((await anchor()) - y)).toBeLessThan(0.5);
      await fit();
    }
    await tap('Home');
  }
  await tap('Train');
  await tap('Favourites');
  await tap('Pin Basketball');
  await tap('Pin Strength');
  await tap('Done');
  await tap('Basketball');
  await expect(button(page, 'Favourite')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await tap('Train');
  await tap('Favourites');
  await expect(button(page, 'Strength')).toBeVisible();
});

test('a rest day can unlock a lake friend without a workout, and backups preserve it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = (name: string) => button(page, name).click();
  const gift = page.getByRole('button', { name: /Free gift/ });
  const lake = page.locator('.lake-link');
  await gift.click();
  await tap('Invite Ember home');
  await expect(lake).toContainText('1/7');
  await page.reload();
  await expect(gift).toHaveCount(0);
  await expect(page.locator('.rb-hit .lake-art')).toBeVisible();
  await tap('Settings');
  await tap('Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const file = await (await dl).path();
  const { save: snap } = JSON.parse(await readFile(file, 'utf8'));
  expect(snap.workouts).toEqual([]);
  expect(snap.hero.lake).toMatchObject({ count: 1, active: 0 });
  await page.clock.setFixedTime(Date.now() + 10 * 86400000);
  await page.reload();
  await gift.click();
  await tap('Invite Pip home');
  await expect(lake).toContainText('2/7');
  await lake.click();
  await tap('Go solo');
  await expect(page.locator('.rb-hit .lake-art')).toHaveCount(0);
  await tap('Settings');
  await tap('Backup & restore');
  await page.getByLabel('Backup file').setInputFiles(file);
  await tap('Replace my history');
  await expect(page.locator('.rb-hit .lake-art')).toBeVisible();
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible();
  await gift.click();
  await expect(button(page, 'Invite Pip home')).toBeVisible();
});

test('the book, wearable rewards and companion survive a backup without training credit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tap = (name: string) => button(page, name).click();
  const lake = page.locator('.lake-link');
  const dialog = page.getByRole('dialog', { name: 'Lakeside collection' });
  const day = async (n: number) => page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 12 + n, 12)));
  await day(0);
  await create(page);
  for (const [index, action] of [
    'Collect & hang lights',
    'Collect & wear headband',
    'Collect & wear race kit',
    'Collect & use rare coat',
  ].entries()) {
    if (index) {
      await day(index);
      await page.reload();
    }
    await lake.click();
    const top = await button(page, 'Monthly book').evaluate((el) => el.getBoundingClientRect().top);
    await tap('Monthly book');
    await expect(dialog).toContainText('Starfall');
    expect(await button(page, 'Monthly book').evaluate((el) => el.getBoundingClientRect().top)).toBe(top);
    expect(
      await dialog.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
    ).toEqual([0, 0]);
    await tap(action);
    await expect(lake).toContainText(index + 1 + '/7');
    await expect(page.locator('.rb-camp .lake-garland')).toBeVisible();
  }
  await tap('Play with Skye');
  await expect(page.locator('.buddy')).toHaveAttribute('data-trick', 'soar');
  await tap('Rest');
  await expect(page.locator('.buddy')).toHaveAttribute('data-trick', 'nap');
  await tap('Settings');
  await tap('Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const path = await (await dl).path();
  const { save: snap } = JSON.parse(await readFile(path, 'utf8'));
  expect(snap.workouts).toEqual([]);
  expect(snap.hero.lake).toMatchObject({ coat: 12, lights: 12, book: [{ month: 12, stamps: 4 }] });
  expect(snap.hero.appearance.wear).toMatchObject({ lakeKit: 12, lakeBand: 12 });
  await page.reload();
  await tap('Me');
  await tap('Change look');
  await tap('Tops');
  await expect(button(page, 'Starfall')).toHaveAttribute('aria-pressed', 'true');
  await tap('Starfall');
  await tap('Save changes');
  await tap('Home');
  await tap('Settings');
  await tap('Backup & restore');
  await page.getByLabel('Backup file').setInputFiles(path);
  await tap('Replace my history');
  await lake.click();
  await tap('Monthly book');
  await tap('Race kit');
  await expect(button(page, 'Remove race kit')).toBeVisible();
  await tap('Close');
  await save(page);
  await expect(page.locator('.friend-cheer')).toBeVisible();
  await tap('Done');
  await lake.click();
  await tap('Monthly book');
  await expect(dialog).toContainText('4/4');
});

test('outfits, saved looks and three real inputs survive restore without awarding training', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  await save(page);
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  async function backup() {
    await tap('Settings', 'Backup & restore');
    const dl = page.waitForEvent('download');
    await tap('Download backup');
    const file = await (await dl).path();
    return { file, data: JSON.parse(await readFile(file, 'utf8')).save };
  }
  await tap('Done');
  const original = await backup();
  await page.reload();
  await tap('Me', 'Shop');
  const modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: /Midnight Free/ }).click();
  await tap('Claim free', 'Wear outfit', 'Saved looks', '+ Save 1', 'Pieces', 'Headphones');
  await expect(button(page, 'Headphones')).toHaveAttribute('aria-pressed', 'false');
  await tap('Kits');
  await modal.getByRole('button', { name: /Court Play/ }).click();
  await tap('Play hoops');
  await modal.getByLabel('Aim at 50').fill('50');
  await tap('Shoot', 'Shoot');
  await expect(button(page, 'Try on Court Legends')).toHaveCount(0);
  await tap('Shoot');
  await expect(modal.getByText('Court Legends unlocked!')).toBeVisible();
  await tap('Try on Court Legends', 'Wear outfit', 'Close');
  await page.reload();
  const after = await backup();
  expect(after.data.workouts).toEqual(original.data.workouts);
  expect(after.data.hero.locker.owned).toEqual(['midnight', 'court']);
  expect(after.data.hero.appearance.wear).toMatchObject({
    jersey: 'court',
    headwear: 'band',
    headset: false,
  });
  expect(after.data.hero.locker.looks[0]).toMatchObject({ jersey: 'midnight', headset: true });
  for (const snap of [original, after]) {
    await page.getByLabel('Backup file').setInputFiles(snap.file);
    await tap('Replace my history');
    await page.reload();
    const re = await backup();
    expect(re.data.hero).toEqual(snap.data.hero);
    expect(re.data.workouts).toEqual(original.data.workouts);
  }
});

test('a matched demo leads into a clean athlete and the saved workout opens the correct region', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  await join(page);
  await expect(page.getByRole('status')).toContainText('After 100 workouts');
  await tap('Switch athlete', 'Back', 'Preview 30 workouts');
  await expect(page.getByRole('status')).toContainText('After 30 workouts');
  await tap('Build my athlete');
  await expect(button(page, 'Female')).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Athlete name').fill('Rae');
  await tap('Create athlete');
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible();
  await tap('Train', 'Strength', 'Chest & triceps', '45', 'Save workout', 'Impact');
  const sheet = page.getByRole('dialog', { name: 'Training impact' });
  await expect(sheet).toContainText('50%');
  await sheet.getByRole('button', { name: /Triceps/ }).click();
  await expect(page.getByRole('img', { name: 'Rear view' })).toBeVisible();
  await expect(button(page, 'Highlight')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.rb-body .rb-cycle')).toContainText('Triceps · 1 session');
  await tap('Start');
  await expect(page.getByText('Same outfit · Starting build')).toBeVisible();
  await tap('Today', 'Home', 'Train', 'Run');
  await page.getByLabel('Minutes', { exact: true }).fill('1');
  await tap('Save workout');
  await expect(page.getByText('Under 8 credited minutes')).toBeVisible();
  await expect(page.locator('.growth-links')).toHaveCount(0);
});

test.describe('shootout touch input', () => {
  test.use({ hasTouch: true });
  test('centre survives the flight, the next attempt and a cancelled timed press', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    await create(page);
    await button(page, 'Play hoops').tap();
    await button(page, 'Untimed aim').tap();
    const slider = page.getByLabel('Aim at 50');
    await slider.tap();
    await expect(slider).toHaveValue('50');
    await button(page, 'Shoot').tap();
    await expect(slider).toBeDisabled();
    await expect(slider).toHaveValue('50');
    await expect(button(page, 'Shoot')).toBeEnabled();
    await expect(slider).toHaveValue('50');
    await expect(page.getByText('Swish! +3')).toBeVisible();
    await expect(page.locator('.rb-camp canvas')).toBeInViewport();
    await expect(button(page, 'Shoot')).toBeInViewport();
    await button(page, 'Timed aim').tap();
    const hit = button(page, 'Shoot on meter');
    await hit.dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
    const stopped = await slider.inputValue();
    await page.waitForTimeout(160);
    await expect(slider).toHaveValue(stopped);
    await hit.dispatchEvent('pointercancel');
    await expect(slider).not.toHaveValue(stopped);
    await expect(page.getByText('2 / 3', { exact: true })).toBeVisible();
    // Hold at the scoring boundary. Some mobile browsers dispatch pointerleave
    // before the synthetic click, with another animation frame in between.
    await hit.evaluate((button) => {
      const input = document.querySelector<HTMLInputElement>('input[aria-label="Aim at 50"]')!;
      input.value = '45';
      const { left, top } = button.getBoundingClientRect();
      const init = { pointerId: 4, isPrimary: true, clientX: left + 10, clientY: top + 10, bubbles: true };
      button.dispatchEvent(new PointerEvent('pointerdown', init));
      button.dispatchEvent(new PointerEvent('pointerup', init));
      button.dispatchEvent(new PointerEvent('pointerout', init));
    });
    await expect(hit).toBeDisabled();
    const shot = await slider.inputValue();
    expect(shot).toBe('45');
    await page.waitForTimeout(160);
    await expect(slider).toHaveValue(shot);
  });
});

test.describe('pickleball on the lake', () => {
  test.use({ hasTouch: true });
  test('the bounce counts once, a miss allows retry and a device best is separate from training', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    await create(page);
    const tap = (name: string) => button(page, name).tap();
    const score = page.locator('.dink-board b');
    const stats = await page.locator('.rb-scoreline').textContent();
    await tap('Play pickleball');
    await expect(button(page, 'Serve')).toBeInViewport({ ratio: 1 });
    await tap('Serve');
    await page.waitForFunction(
      () => document.querySelector('.dink-panel')?.getAttribute('data-phase') === 'bounce'
    );
    await tap('Dink now!');
    await expect(score.nth(1)).toHaveText('1');
    await expect(button(page, 'Play again')).toBeVisible();
    await expect(score.last()).toHaveText('1');
    await tap('Play again');
    await expect(score.nth(1)).toHaveText('0');
    await tap('Exit pickleball');
    await expect(page.locator('.rb-scoreline')).toHaveText(stats!);
    await page.reload();
    await tap('Play pickleball');
    await expect(score.last()).toHaveText('1');
    await tap('Practice · waits for you');
    await tap('Serve');
    await expect(button(page, 'Dink now!')).toBeVisible();
    await page.waitForTimeout(950);
    await tap('Tap court to play');
    await expect(score.nth(1)).toHaveText('1');
    await tap('Exit pickleball');
    await tap('Me');
    await tap('History');
    await tap('Full history');
    await expect(page.getByText('Your training journal is empty.')).toBeVisible();
  });
});

test('wardrobe stays anchored and retains the new layers after reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await create(page);
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  await tap('Me', 'Change look');
  for (const [width, height] of [[360, 560], [390, 844], [430, 932]]) {
    await page.setViewportSize({width, height});
    const stage = page.locator('.fitting');
    await tap('Tops');
    const initial = (await stage.boundingBox())!.height;
    for (const name of ['Colour', 'Bottoms', 'Accessories', 'Shoes']) {
      await tap(name);
      expect(Math.abs((await stage.boundingBox())!.height - initial)).toBeLessThan(2);
      expect(await page.locator('.rb-page').evaluate(el => el.scrollHeight-el.clientHeight)).toBe(0);
    }
  }
  await tap('Tops', 'Quarter zip', 'Colour', 'Kit colour 12', 'Bottoms', 'Joggers', 'Colour',
    'Bottoms colour 3', 'Shoes', 'Colour', 'Shoe colour 11', 'Save changes');
  await expect(button(page, 'Change look')).toBeVisible();
  await page.reload();
  await tap('Me', 'Change look', 'Tops');
  await expect(button(page, 'Quarter zip')).toHaveAttribute('aria-pressed', 'true');
  await tap('Colour');
  await expect(button(page, 'Kit colour 12')).toHaveAttribute('aria-pressed', 'true');
  await tap('Bottoms', 'Colour');
  await expect(button(page, 'Bottoms colour 3')).toHaveAttribute('aria-pressed', 'true');
  await tap('Shoes', 'Colour');
  await expect(button(page, 'Shoe colour 11')).toHaveAttribute('aria-pressed', 'true');
});

test('Yoga outfits, undo, visual growth demo and Yoga log persist separately', async ({page})=>{
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.setViewportSize({width:360,height:560})
  await create(page)
  const tap=async(...names:string[])=>{for(const name of names)await button(page,name).click()}
  await tap('Me','Change look','Growth · Athletic ›','Toned','Outfits','Yoga','Matcha','Cocoa','↶ Undo')
  await expect(button(page,'Matcha')).toHaveAttribute('aria-pressed','true')
  await tap('Save changes','Home')
  await expect(page.getByText('0 ACTIVE DAYS')).toBeVisible()
  await page.reload()
  await tap('Me','Change look','Growth · Toned ›','Outfits','Yoga')
  await expect(button(page,'Matcha')).toHaveAttribute('aria-pressed','true')
  await tap('Save changes','Train','Yoga','30','Save workout','Done')
  await expect(button(page,'Repeat Yoga · 30 min')).toBeVisible()
})

test('medals and personal trophies fit the phone, survive backup and never log a workout', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await page.clock.setFixedTime(new Date('2026-12-14T09:00:00Z'));
  await create(page);
  const tap = async (...labels: string[]) => {
    for (const label of labels) await button(page, label).click();
  };
  await tap('Me', 'Medals');
  const grid = page.locator('.award-grid');
  await expect(grid).toBeVisible();
  expect(await grid.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  expect(await grid.locator('button').evaluateAll(tiles =>
    tiles.every(t => t.scrollHeight <= t.clientHeight + 1))).toBe(true);
  await page.getByPlaceholder('Search by event or city').fill('bondi');
  await expect(grid.locator('button')).toHaveCount(1);
  await tap('City2Surf · 14 km', 'I finished this event');
  const png = await page.locator('.award-plinth canvas').screenshot();
  await tap('Back to collection', '+ Personal', 'Trophy');
  await page.getByLabel('Event or award').fill('Club final');
  await tap('Add to shelf', 'Use my own photo');
  await page.getByLabel('Choose a photo').setInputFiles({ name:'crop.png', mimeType:'image/png', buffer:png });
  await tap('Save pixel art', 'Back to collection', 'City2Surf · 14 km', 'Display in Me', 'Close');
  await page.reload();
  await tap('Settings', 'Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const path = await (await dl).path();
  const { save: snap } = JSON.parse(await readFile(path, 'utf8'));
  expect(snap.workouts).toEqual([]);
  expect(snap.hero.awards[0]).toEqual({ id:'bondi26' });
  expect(snap.hero.awards[1].pixels).toHaveLength(10924);
  await page.reload();
  await tap('Me', 'Medals', 'Club final · Trophy', 'Remove from shelf', 'Yes, remove');
  await expect(grid.locator('button')).toHaveCount(1);
  await tap('Close', 'Settings', 'Backup & restore');
  await page.getByLabel('Backup file').setInputFiles(path);
  await tap('Replace my history', 'Me', 'Medals');
  await expect(grid.locator('button')).toHaveCount(2);
  await tap('Club final · Trophy');
  await expect(button(page,'Change photo')).toBeVisible();
});

test('regional form follows the date, keeps one peak and recovers after repeat', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const advance = async (day: number) => {
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 0, 1 + day, 10)));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  };
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  await advance(0);
  await create(page);
  await tap('Train', 'Strength', 'Chest & triceps', '45', 'Save workout', 'Done', 'Me');
  const detail = button(page, 'Compare form');
  await expect(detail).toContainText('100% form');
  await advance(7);
  await expect(detail).toContainText('100% form');
  await advance(8);
  await expect(detail).toContainText('97.5% form');
  await advance(21);
  await expect(detail).toContainText('65% form');
  await advance(35);
  await expect(detail).toContainText('30% form');
  await tap('Peak');
  await expect(detail).toContainText('1 Jan 2026');
  await tap('Today', 'Compare form');
  await expect(page.getByRole('dialog', { name: 'Your form' })).toContainText('Peak form · 1 Jan 2026');
  await tap('Compare up close', 'Split');
  const slider = page.getByRole('slider', { name: 'Reveal today over peak' });
  await expect(slider).toHaveValue('50');
  await page.getByRole('dialog').getByRole('button', { name: 'Today' }).click();
  await expect(slider).toHaveValue('100');
  await tap('Close');
  for (const [width, height] of [[360, 560], [360, 640], [390, 844], [430, 932]]) {
    await page.setViewportSize({ width, height });
    await expect(detail).toBeInViewport({ ratio: 1 });
    // Read both bounds in one layout pass after the visual viewport has resized.
    await expect.poll(() => detail.evaluate((el, h) => {
      const nav = document.querySelector('.rb nav')!.getBoundingClientRect();
      return Math.abs(nav.bottom - h) < 1 && el.getBoundingClientRect().bottom <= nav.top;
    }, height)).toBe(true);
  }
  await page.reload();
  await page.getByRole('button', { name: /^Repeat.*45 min/ }).first().click();
  await tap('Save workout');
  await expect(page.locator('.return-banner')).toContainText('30% → 45%');
  await expect(button(page, 'Impact')).toBeVisible();
  await tap('Done', 'Me');
  await expect(detail).toContainText('45% form');
});

test.describe('Lakeside hurdles and the new wardrobe', () => {
  test.use({ hasTouch: true });
  test('jump on touch, score once, retry and practise without training credit', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    await create(page);
    const tap = (name: string) => button(page, name).tap();
    const board = page.locator('.race-board b');
    const before = await page.locator('.rb-scoreline').textContent();
    await tap('Running shoes');
    await expect(button(page, 'Start run')).toBeInViewport({ ratio: 1 });
    await tap('Start run');
    await expect(button(page, 'Jump now!')).toBeVisible();
    await tap('Tap track to play');
    await expect(board.nth(1)).toHaveText('1');
    await expect(button(page, 'Run again')).toBeVisible();
    await expect(board.last()).toHaveText('1');
    await expect(button(page, 'Ghost on · 1')).toBeVisible();
    await tap('Run again');
    await tap('Jump');
    await expect(page.getByText('Early · wait for green')).toBeVisible();
    await tap('Practice');
    await tap('Start run');
    for (let n = 1; n <= 3; n++) {
      await expect(button(page, 'Jump now!')).toBeVisible();
      await page.waitForTimeout(680);
      await tap('Jump now!');
      await expect(board.nth(1)).toHaveText(String(n));
    }
    await expect(button(page, 'Wear Relay shoes')).toBeInViewport({ ratio: 1 });
    await tap('Exit hurdles');
    await expect(page.locator('.rb-scoreline')).toHaveText(before!);
    await page.reload();
    await tap('Running shoes');
    await expect(board.last()).toHaveText('1');
    await tap('Exit hurdles');
    await tap('Me');
    await tap('History');
    await tap('Full history');
    await expect(page.getByText('Your training journal is empty.')).toBeVisible();
  });

  test('mix Coast and Club, turn around and restore the exact gear on reload', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await create(page);
    const tap = async (...names: string[]) => {
      for (const name of names) await button(page, name).tap();
    };
    await tap('Me', 'Change look', 'Shoes');
    await expect(page.getByRole('button', { name: /^Relay locked/ })).toBeDisabled();
    await tap('Outfits', 'Club', 'Overtime', 'Back view', 'Front');
    for (const [width, height] of [
      [360, 560],
      [360, 640],
      [390, 844],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height });
      await tap('Coast', 'Lagoon', 'Papaya', 'Soleil');
      await expect(button(page, 'Save changes')).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() => page.locator('.rb-page').evaluate((e) => e.scrollHeight - e.clientHeight))
        .toBe(0);
      for (const key of ['Coast', 'Street', 'Back view']) {
        const box = await button(page, key).boundingBox();
        expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
      }
    }
    await tap('Accessories', 'New gear');
    await expect(button(page, 'Sun shield')).toHaveAttribute('aria-pressed', 'true');
    await tap('Sun shield', 'Arm sleeve', 'Snapback', 'Save changes');
    await expect(button(page, 'Change look')).toBeVisible();
    await page.reload();
    await tap('Me', 'Change look', 'Accessories', 'New gear');
    await expect(button(page, 'Sun shield')).toHaveAttribute('aria-pressed', 'false');
    for (const key of ['Snapback', 'Star charm', 'Arm sleeve'])
      await expect(button(page, key)).toHaveAttribute('aria-pressed', 'true');
  });
});

test('living Hearth keeps decor across backup, opens the cabinet and separates flight from training', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await create(page);
  const tap = async (...names: string[]) => {
    for (const n of names) await button(page, n).click();
  };
  await tap(
    'Me',
    'Inventory',
    'My Hearth',
    'Cedar lodge',
    'Lounge',
    'Book club',
    'Display',
    'Trophy case',
    'Sky',
    'Blossom',
    'Deck',
    'Woven mat'
  );
  expect(await page.locator('dialog[open]').evaluate((d) => d.scrollHeight - d.clientHeight)).toBe(0);
  await tap('Save Hearth', 'Rest');
  await expect(page.locator('canvas[data-action="read"]')).toBeVisible();
  await tap('Trophy cabinet');
  await expect(page.locator('.award-grid')).toBeVisible();
  await tap('Close', 'Play', 'Play Shuttle flight', 'Serve');
  await tap('Retry flight', 'Exit badminton', 'Settings', 'Backup & restore');
  const dl = page.waitForEvent('download');
  await tap('Download backup');
  const path = await (await dl).path();
  const { save } = JSON.parse(await readFile(path, 'utf8'));
  expect(save.workouts).toEqual([]);
  expect(save.hero.locker.retreat).toEqual({
    Stay: 'cedar',
    Lounge: 'book',
    Display: 'case',
    Sky: 'bloom',
    Deck: 'tatami',
  });
  await page.reload();
  await tap('Decorate', 'Base camp', 'Save Hearth', 'Settings', 'Backup & restore');
  await page.getByLabel('Backup file').setInputFiles(path);
  await tap('Replace my history', 'Decorate');
  await expect(button(page, 'Cedar lodge')).toHaveAttribute('aria-pressed', 'true');
  await tap('Close', 'Start a gym workout');
  await expect(page.getByRole('button', { name: /Start empty workout/ })).toBeVisible();
});

test('Pro outfits can be tried on, undone, turned and saved without training', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await create(page);
  const tap = async (...names: string[]) => {
    for (const name of names) await button(page, name).click();
  };
  await tap('Me', 'Change look', 'Outfits', 'Pro');
  for (const name of ['Cloud', 'Volt', 'Rim', 'Muse']) {
    await tap(name);
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'Save changes')).toBeInViewport({ ratio: 1 });
  }
  await tap('↶ Undo', 'Back view', 'Front', 'Save changes');
  await expect(button(page, 'Change look')).toBeVisible();
  await page.reload();
  await tap('Me', 'Change look', 'Outfits');
  await expect(button(page, 'Rim')).toHaveAttribute('aria-pressed', 'true');
  await tap('Save changes', 'History', 'Full history');
  await expect(page.getByText('Your training journal is empty.')).toBeVisible();
});
