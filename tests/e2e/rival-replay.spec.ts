import { expect, test, type Page } from '@playwright/test';
import type { SaveData } from '../../src/core/types';
import { bootDemo, gotoTab } from './helpers';

const save = (page: Page) => page.evaluate(() =>
  (window as unknown as { __REPBOUND_TEST__: { store: { getState(): { save: SaveData } } } }).__REPBOUND_TEST__.store.getState().save);

test('Friends replays the selected rival’s latest saved duel without a second result or reward', async ({ page }, info) => {
  test.setTimeout(150_000);
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'friends');
  const rivals = page.getByTestId('rival-list');
  const mara = rivals.getByRole('button', { name: /Mara Quill/ });
  const sheet = page.getByTestId('compare-sheet');
  await mara.click();
  await expect(sheet.getByText('Simulated', { exact: true })).toBeVisible();
  await expect(page.getByTestId('btn-replay-rival')).toHaveCount(0);

  for (const mode of ['friendly', 'balanced']) {
    await page.getByTestId('btn-challenge-' + mode).click();
    await expect(page.getByTestId('fighter-b')).toContainText('Mara Quill');
    await page.getByTestId('btn-skip').click();
    await page.getByTestId('btn-results-done').click();
    await mara.click();
  }
  const before = await save(page);
  const latest = before.battles.at(-1)!;
  expect(latest.setup.mode).toBe('balanced');
  expect(before.battles.at(-2)!.setup.b.stats.hp).not.toBe(latest.setup.b.stats.hp);
  const duels = before.battles.filter((b) => b.setup.b.id === latest.setup.b.id);
  const count = (winner: string) => duels.filter((b) => b.winner === winner).length;
  await page.screenshot({ path: info.outputPath('comparison.png'), style: 'nextjs-portal { display: none }' });
  await expect(page.getByTestId('rival-record')).toContainText(`Wins ${count('a')} · Losses ${count('b')} · Draws ${count('draw')}`);
  await page.getByTestId('btn-replay-rival').click();
  await expect(page.getByTestId('fighter-b')).toContainText('/' + Math.round(latest.setup.b.stats.hp));
  await page.getByTestId('btn-skip').click();
  await expect(page.getByTestId('result-title')).toHaveText(latest.winner === 'a' ? 'Victory' : latest.winner === 'b' ? 'Defeat' : 'Draw');
  await page.getByTestId('btn-results-done').click();
  await expect(sheet.getByText('Mara Quill', { exact: true })).toBeVisible();
  expect(await save(page)).toEqual(before);
  await page.getByTestId('compare-sheet-close').click();
  await rivals.getByRole('button').filter({ hasNotText: 'Mara Quill' }).first().click();
  await expect(page.getByTestId('btn-replay-rival')).toHaveCount(0);
});
