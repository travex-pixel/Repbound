import { expect, test } from '@playwright/test';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { enterDemo, gotoTab, openApp, setClock } from './helpers';

test('Repeat last and history order the two occurrences of a fall-back hour correctly', async ({ page }, info) => {
  await openApp(page);
  await setClock(page, '2026-10-31T09:00:00-04:00');
  await enterDemo(page);
  await setClock(page, '2026-11-01T09:00:00-05:00');
  await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    for (const [title, performedAt] of [
      ['Early jog', '2026-11-01T01:55:00-04:00'],
      ['Recovery walk', '2026-11-01T01:30:00-05:00'],
    ]) {
      const result = store.logWorkout({ title, performedAt, category: 'walk', durationMin: 20 });
      if (!result.ok) throw new Error(result.errors.join(', '));
      store.consumeReward(result.reward.id);
    }
  });
  await gotoTab(page, 'train');
  const first = await page.getByTestId('history').getByRole('button').first().innerText();
  await page.getByTestId('btn-repeat-last').click();
  const sheet = page.getByTestId('confirm-sheet');
  await expect(sheet).toBeVisible();
  await page.screenshot({ path: info.outputPath('repeat-clock-390.png'), style: 'nextjs-portal { display:none }' });
  expect(first).toContain('Recovery walk');
  await expect(sheet).toContainText('Recovery walk');
});

test('a date-only workout imported from a save displays its duration without inventing a time', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  const createdAt = '2026-12-09T07:00:00+10:00';
  const save = newSave('player', { name: 'Wanderer', appearance: defaultAppearance(), createdAt }, createdAt);
  save.onboarded = true;
  save.workouts.push({
    id: 'old-walk', title: 'Morning walk', category: 'walk', performedAt: '2026-12-08',
    loggedAt: createdAt, durationMin: 20, source: { kind: 'manual' },
  });
  const imported = await page.evaluate(text => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.importSave(text).ok;
  }, JSON.stringify(save));
  expect(imported).toBe(true);
  await gotoTab(page, 'train');
  const row = page.getByTestId('hist-old-walk');
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('legacy-time-390.png'), style: 'nextjs-portal { display:none }' });
  await expect(row.locator('small')).toHaveText('20 min');
});
