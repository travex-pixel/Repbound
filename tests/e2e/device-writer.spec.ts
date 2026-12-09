import { expect, test, type Page } from '@playwright/test';
import type { GameRuntime } from '../../src/state/boot';
import { openApp } from './helpers';

type HookWindow = Window & { __REPBOUND_TEST__: Pick<GameRuntime, 'store' | 'outbox' | 'clock'> & { storage: Pick<GameRuntime['storage'], 'flush'> } };

async function readProgress(page: Page) {
  return page.evaluate(() => {
    const h = (window as unknown as HookWindow).__REPBOUND_TEST__;
    return { sound: h.store.getState().save?.settings.sound, ops: h.outbox.list().map(op => op.id) };
  });
}

test('only the owner opens the save or outbox, and the next tab resumes both after reload', async ({ page, context }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.getByTestId('btn-demo').click();
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText('Your hero is open in another tab.', { exact: false })).toBeVisible({ timeout: 60_000 });
  expect(await second.evaluate(() => '__REPBOUND_TEST__' in window)).toBe(false);

  // Write after the second tab has started waiting. A stale mirror would miss both edits.
  await page.evaluate(() => {
    const h = (window as unknown as HookWindow).__REPBOUND_TEST__;
    h.store.updateSettings({ sound: false });
    h.outbox.enqueue('first', 'profile', {}, h.clock());
  });
  // Reload the original owner. The already-waiting tab wins the lock ahead of this new document.
  await page.reload();
  await expect(page.getByText('Your hero is open in another tab.', { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(second.getByTestId('demo-banner')).toBeVisible({ timeout: 60_000 });
  expect(await readProgress(second)).toEqual({ sound: false, ops: ['first'] });
  await second.evaluate(() => {
    const h = (window as unknown as HookWindow).__REPBOUND_TEST__;
    h.store.updateSettings({ sound: true });
    h.outbox.enqueue('second', 'profile', {}, h.clock());
  });
  await second.close();
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 60_000 });
  expect(await readProgress(page)).toEqual({ sound: true, ops: ['first', 'second'] });
});

test('unavailable locking requires an explicit temporary copy and leaves shared storage intact', async ({ page, context }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.getByTestId('btn-demo').click();
  await page.evaluate(() => (window as unknown as HookWindow).__REPBOUND_TEST__.storage.flush());
  const original = await readProgress(page);
  const copy = await context.newPage();
  await copy.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
  });
  await copy.goto('/');
  await copy.getByRole('button', { name: 'Play a temporary copy' }).click();
  await expect(copy.getByTestId('demo-banner')).toBeVisible({ timeout: 60_000 });
  expect(await readProgress(copy)).toEqual(original);
  await copy.evaluate(() => {
    const h = (window as unknown as HookWindow).__REPBOUND_TEST__;
    h.store.updateSettings({ sound: !h.store.getState().save!.settings.sound });
    h.outbox.enqueue('temporary', 'profile', {}, h.clock());
    return h.storage.flush();
  });
  expect((await readProgress(copy)).ops).toEqual(['temporary']);
  await copy.close();
  await page.reload();
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 60_000 });
  expect(await readProgress(page)).toEqual(original);
});

test('a browser without storage or Web Locks can still open a temporary game', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined });
    for (const key of ['indexedDB', 'localStorage']) {
      Object.defineProperty(window, key, { get() { throw new DOMException('Blocked', 'SecurityError'); } });
    }
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play a temporary copy' }).click();
  await expect(page.getByTestId('btn-begin')).toBeVisible({ timeout: 60_000 });
});
