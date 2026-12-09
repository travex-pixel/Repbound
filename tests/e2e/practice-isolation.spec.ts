import { expect, test, type Page } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { flushStorage, openApp } from './helpers';

function playerSnapshot(page: Page) {
  return page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return { exported: store.exportSave()!, xp: store.getState().derived!.progress.forgeXp };
  });
}

test('demo practice survives reload without changing the new player', async ({ page }) => {
  await openApp(page, { fixedClock: true });
  const button = (id: string) => page.getByTestId(id);
  await button('btn-begin').click();
  await button('input-name').fill('Tess');
  await button('btn-look-next').click();
  await button('btn-premise-next').click();
  const before = await playerSnapshot(page);

  await button('btn-practice-demo').click();
  await expect(button('demo-banner')).toBeVisible();
  await button('tab-train').click();
  await button('tpl-full-body').click();
  await button('btn-forge-it').click();
  await expect(button('forge-overlay')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await button('btn-exit-demo').click();
  await expect(button('btn-practice-demo')).toBeVisible();
  expect(await playerSnapshot(page)).toEqual(before);

  await button('tpl-full-body').click();
  await button('btn-forge-it').click();
  await expect(button('forge-overlay')).toBeVisible();
  const after = await playerSnapshot(page);
  expect(JSON.parse(after.exported).save.workouts).toHaveLength(1);
  expect(after.xp).toBeGreaterThan(before.xp);
});
