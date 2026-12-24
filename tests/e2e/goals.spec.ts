import { test, expect } from '@playwright/test';
test.use({ hasTouch: true, reducedMotion: 'reduce', viewport: { width: 360, height: 560 } });
test('goals update from a confirmed run and survive reload, editing and removal without changing the workout', async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  const tap = async (...names: string[]) => {
    for (const n of names) await btn(n).tap();
  };
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await tap('Build my athlete');
  await page.getByLabel('Athlete name').fill('Lake');
  await tap('Create athlete', 'Goals', 'Set weekly goal', 'Minutes');
  const goal = page.getByLabel('Goal target');
  await goal.fill('0');
  await expect(btn('Save goal')).toBeDisabled();
  await goal.fill('30');
  await tap('Save goal', 'Set personal goal');
  await expect(page.getByLabel('Goal activity').locator('option:checked')).toHaveText('Run · Distance');
  await goal.fill('5,0');
  await tap('Save goal');
  const panel = page.getByRole('dialog');
  await expect(panel).toContainText('0 / 5 km');
  expect(await panel.evaluate((d) => d.scrollHeight - d.clientHeight)).toBe(0);
  await tap('Done', 'Log workout', 'Run', '30');
  await page.getByLabel('Distance (km)').fill('5');
  await tap('Save workout');
  await expect(page.locator('.aim-finish')).toContainText('5 / 5 km');
  await tap('Done');
  await page.reload();
  await tap('Goals');
  await expect(panel).toContainText('Both goals reached!');
  await expect(panel).toContainText('30 / 30 min');
  await tap('Edit personal goal', 'Increase target', 'Save goal');
  await expect(panel).toContainText('5 / 5.5 km');
  await tap('Edit personal goal', 'Remove goal', 'Cancel', 'Remove goal', 'Remove goal');
  await expect(btn('Set personal goal')).toBeVisible();
  await expect(panel).toContainText('30 / 30 min');
  await tap('Done', 'Me', 'History', 'Full history');
  await expect(btn('Correct')).toHaveCount(1);
});

test('weekly day choices fit in one row with full size touch targets', async ({ page }) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto('/athlete');
  await page.getByRole('checkbox').check();
  await click('Build my athlete');
  await page.getByLabel('Athlete name').fill('Robin');
  await click('Create athlete');
  await click('Goals');
  await click('Set weekly goal');
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 640 });
    const boxes = await page.locator('.aim-dates button').evaluateAll((buttons) =>
      buttons.map((button) => button.getBoundingClientRect().toJSON())
    );
    expect(boxes).toHaveLength(7);
    expect(boxes.every((b) => b.y === boxes[0].y && b.width >= 44 && b.height >= 44)).toBe(true);
  }
});
