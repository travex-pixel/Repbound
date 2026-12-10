import { expect, test } from '@playwright/test';
import { defaultAppearance, newSave } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { gotoTab, openApp } from './helpers';

test.use({ timezoneId: 'America/Los_Angeles' });

test('edit identifies the selected workout by its original local date and time', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  const createdAt = '2026-12-08T08:00:00+10:00';
  const save = newSave('player', { name: 'Rowan', appearance: defaultAppearance(), createdAt }, createdAt);
  save.onboarded = true;
  for (const [id, performedAt] of [['first', '2026-12-08T23:30:00+10:00'], ['second', '2026-12-09T00:30:00+10:00']]) {
    save.workouts.push({ id, performedAt, loggedAt: performedAt, title: 'Walk', category: 'walk',
      rpe: 4, durationMin: 20, source: { kind: 'manual' } });
  }
  const imported = await page.evaluate(json =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.importSave(json).ok,
  JSON.stringify(save));
  expect(imported).toBe(true);
  await gotoTab(page, 'train');
  await page.getByTestId('hist-second').click();
  const editor = page.getByTestId('edit-sheet');
  await page.screenshot({ path: info.outputPath('edit-390.png'), animations: 'disabled', style: 'nextjs-portal {display:none}' });
  await expect(editor.locator('time')).toHaveText('9 Dec 2026 · 12:30 am');
  await page.getByTestId('edit-sheet-close').click();
  await page.getByTestId('hist-first').click();
  await expect(editor.locator('time')).toHaveText('8 Dec 2026 · 11:30 pm');
  await page.getByTestId('edit-sheet-close').click();
  await page.getByTestId('hist-second').click();
  await editor.getByTestId('duration-plus').click();
  await editor.getByTestId('btn-save-edit').click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByTestId('hist-second')).toContainText('25 min');
  await expect(page.getByTestId('hist-first')).toContainText('20 min');
});
