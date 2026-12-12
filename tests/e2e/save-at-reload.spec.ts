import { expect, test, type Page } from '@playwright/test';
import { defaultAppearance } from '../../src/core/save/schema';
import type { GameStore } from '../../src/state/store';
import { flushStorage, gotoTab, openApp, storageBackend } from './helpers';

async function clickAndReload(page: Page, id: string) {
  // React handles the button in its root. The same click then bubbles to the document.
  await page.evaluate(id => {
    document.addEventListener('click', event => {
      if ((event.target as Element).closest('[data-testid]')?.getAttribute('data-testid') === id) location.reload();
    }, { once: true });
  }, id);
  await Promise.all([
    page.waitForEvent('framenavigated', frame => frame === page.mainFrame()),
    page.getByTestId(id).click(),
  ]);
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', /^(ready|new)$/);
  expect(await storageBackend(page)).toBe('indexeddb');
}

async function startPlayer(page: Page) {
  await openApp(page, { fixedClock: true });
  await page.evaluate(appearance => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.createHero({ name: 'Ash', appearance });
    store.completeOnboarding();
  }, defaultAppearance());
  await flushStorage(page); // Only the empty starting hero is flushed explicitly.
}

test('@critical the workout and equipped reward each survive reloading in their confirmation click', async ({ page }, info) => {
  await startPlayer(page);
  await gotoTab(page, 'train');
  await page.getByTestId('tpl-full-body').click();
  await clickAndReload(page, 'btn-forge-it');
  await gotoTab(page, 'train');
  const history = page.getByTestId('history');
  await history.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('workout-390.png'), animations: 'disabled', style: 'nextjs-portal { display:none }' });
  await expect(history.getByRole('button')).toHaveCount(1);
  await expect(history).toContainText('Full body');
  await page.getByTestId('hud-hero').click();
  await page.getByTestId('ctab-gear').click();
  await page.getByTestId('slot-arms').click();
  await page.getByTestId('btn-equip-ember-wraps').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('before-equip-390.png'), animations: 'disabled', style: 'nextjs-portal { display:none }' });
  await clickAndReload(page, 'btn-equip-ember-wraps');
  await page.getByTestId('hud-hero').click();
  await page.getByTestId('ctab-gear').click();
  await expect(page.getByTestId('slot-arms')).toContainText('Ember Wraps');
  await page.getByTestId('slot-arms').click();
  const item = page.getByTestId('item-ember-wraps');
  await expect(item).toContainText('Equipped');
  await item.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('after-equip-reload-390.png'), animations: 'disabled', style: 'nextjs-portal { display:none }' });
  const saved = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.getState().save;
  });
  expect(saved?.workouts).toHaveLength(1);
  expect(saved?.workouts[0]).toMatchObject({ durationMin: 60, source: { kind: 'manual' } });
  expect(saved?.inventory.filter(item => item.itemId === 'ember-wraps')).toHaveLength(1);
});

test('reduced motion stays on after reloading in the Settings click', async ({ page }, info) => {
  await startPlayer(page);
  await page.getByTestId('btn-menu').click();
  await expect(page.getByTestId('set-rm-system')).toHaveAttribute('aria-pressed', 'true');
  await clickAndReload(page, 'set-rm-on');
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('set-rm-on').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('motion-reload-390.png'), animations: 'disabled' });
  await expect(page.getByTestId('set-rm-on')).toHaveAttribute('aria-pressed', 'true');
});

test('@critical an erased hero stays deleted after reloading in the reset click', async ({ page }, info) => {
  await startPlayer(page);
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('btn-reset').click();
  await page.getByTestId('input-reset').fill('RESET');
  await clickAndReload(page, 'btn-reset-confirm');
  await page.screenshot({ path: info.outputPath('reset-reload-390.png'), animations: 'disabled' });
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  const hasPlayer = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.hasPlayerSave();
  });
  expect(hasPlayer).toBe(false);
});
