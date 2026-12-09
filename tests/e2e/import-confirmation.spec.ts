import { test, expect } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { openApp } from './helpers';

test('a file chosen from a demo replaces the player only on confirmation', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.getByTestId('btn-begin').click();
  await page.getByTestId('input-name').fill('Rowan');
  await page.getByTestId('btn-look-next').click();
  await page.getByTestId('btn-premise-next').click();
  const original = await page.evaluate(() => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    store.completeOnboarding();
    const save = store.exportSave()!;
    store.enterDemo('iron-week2');
    return save;
  });
  const exported = JSON.parse(original);
  exported.save.hero.name = 'Vale';
  const input = { name: 'vale-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) };
  const settings = page.getByTestId('btn-menu');
  await settings.click();
  const file = page.getByTestId('input-import');
  await file.setInputFiles(input);
  const confirm = page.getByRole('button', { name: 'Replace hero', exact: true });
  await expect(confirm).toBeVisible();
  await page.screenshot({ path: info.outputPath('import-confirmation.png'), style: 'nextjs-portal { display: none }' });
  await page.getByRole('button', {name: 'Cancel import'}).click();
  await expect(confirm).toHaveCount(0);
  await file.setInputFiles(input);
  await page.getByTestId('settings-sheet-close').click();
  await settings.click();
  await expect(confirm).toHaveCount(0);
  await page.getByTestId('btn-exit-demo-settings').click();
  const exportPlayer = () => page.evaluate(() =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.exportSave());
  expect(await exportPlayer()).toBe(original);
  await settings.click();
  await file.setInputFiles({ ...input, buffer: Buffer.from('invalid') });
  await confirm.click();
  await expect(page.getByRole('status').filter({hasText:'Not valid JSON'})).toBeVisible();
  expect(await exportPlayer()).toBe(original);
  await file.setInputFiles(input);
  await confirm.click();
  await expect.poll(async () => JSON.parse((await exportPlayer())!).save.hero.name).toBe('Vale');
});
