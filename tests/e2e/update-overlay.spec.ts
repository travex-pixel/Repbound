import { expect, test, type Page } from '@playwright/test';
import { bootDemo, gotoTab } from './helpers';

// Exercise the same event contract SwRegister uses when a worker is waiting.
async function announceUpdate(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('repbound:sw-update', {
    detail: { apply: () => { document.documentElement.dataset.updateApplied = 'yes'; } },
  })));
}

test('a waiting update leaves an open workout draft alone and returns when the editor closes', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'train');
  await page.getByTestId('history').getByRole('button').first().click();
  const effort = page.getByRole('group', { name: 'Effort' });
  const initial = await effort.getByRole('button', { pressed: true }).innerText();
  const change = await effort.getByRole('button', { pressed: false }).first().innerText();
  await effort.getByRole('button', { name: change, exact: true }).click();
  await announceUpdate(page);
  const prompt = page.getByTestId('update-toast');
  await expect(prompt).toBeAttached();
  await page.screenshot({ path: info.outputPath('pending-update.png'), animations: 'disabled' });
  await expect(prompt).toBeHidden();
  await expect(effort.getByRole('button', { name: change, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await effort.getByRole('button', { name: initial, exact: true }).click();
  await expect(prompt).toBeHidden();
  await page.getByTestId('edit-sheet-close').click();
  await expect(prompt).toBeVisible();
  await page.getByTestId('update-apply').click();
  await expect(page.locator('html')).toHaveAttribute('data-update-applied', 'yes');
});

test('a waiting update returns after a rival fight and its results', async ({ page }) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'friends');
  await page.getByTestId('rival-list').getByRole('button').first().click();
  await page.getByTestId('btn-challenge-friendly').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  await announceUpdate(page);
  const prompt = page.getByTestId('update-toast');
  await expect(prompt).toBeAttached();
  await expect(prompt).toBeHidden();
  await page.getByTestId('btn-skip').click();
  await expect(page.getByTestId('battle-results')).toBeVisible();
  await expect(prompt).toBeHidden();
  await page.getByTestId('btn-results-done').click();
  await expect(prompt).toBeVisible();
  await page.getByTestId('update-later').click();
  await expect(prompt).toBeHidden();
  await expect(page.locator('html')).not.toHaveAttribute('data-update-applied', 'yes');
});
