import { test, expect } from '@playwright/test';
import { GameStore } from '../../src/state/store';
import { createMemoryStorage, SAVE_PREFIX } from '../../src/core/save/store';
import { gotoTab, openApp } from './helpers';

test('battle history preserves incompatible results and plays a compatible fight', async ({ page }) => {
  const store = new GameStore(createMemoryStorage(), () => '2026-12-09T09:00:00+10:00');
  store.enterDemo('iron-week2');
  const { record } = store.fightBoss(1);
  const save = store.getState().save!;
  const incompatible = { ...record, id: 'other-version', setup: { ...record.setup, simVersion: record.setup.simVersion + 1 } };
  await page.addInitScript(({ key, slot, data }) => {
    localStorage.setItem('repbound:last-slot', slot);
    localStorage.setItem(key, data);
  }, { key: SAVE_PREFIX + save.slot, slot: save.slot, data: JSON.stringify({ ...save, battles: [record, incompatible] }) });

  await openApp(page);
  await gotoTab(page, 'arena');
  const history = page.getByTestId('battle-history');
  await expect(history.getByText(record.opponentName, { exact: true })).toHaveCount(2);
  await expect(history.getByText('Replay unavailable')).toBeVisible();
  await expect(history.getByRole('button', { name: 'Replay' })).toHaveCount(1);
  await page.getByTestId(`btn-replay-${record.id}`).click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  await page.getByTestId('btn-skip').click();
  await page.getByTestId('btn-results-done').click();
  await expect(history.getByText(record.opponentName, { exact: true })).toHaveCount(2);
});
