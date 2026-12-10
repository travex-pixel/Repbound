import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test('a new player can revise a hero before saving it', async ({ page }, info) => {
  await openApp(page, { fixedClock: true });
  await page.getByTestId('btn-begin').click();
  const name = page.getByRole('textbox', { name: 'Hero name' });
  await name.fill('Rowen');
  const hair = page.getByTestId('hair-2');
  if (!await hair.isVisible()) await page.getByText('Customise appearance', { exact: true }).click();
  await hair.click();
  await page.getByTestId('btn-look-next').click();
  await expect(page.getByTestId('premise')).toBeVisible();
  await page.screenshot({ path: info.outputPath('premise.png'), animations: 'disabled', style: 'nextjs-portal { display:none }' });

  const back = page.getByRole('button', { name: 'Back', exact: true });
  await expect(back).toBeVisible();
  const target = await back.boundingBox();
  expect(target?.width).toBeGreaterThanOrEqual(44);
  expect(target?.height).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(name).toHaveValue('Rowen');
  await expect(hair).toHaveAttribute('aria-pressed', 'true');
  await name.fill('Rowan');
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'new');
  await page.getByTestId('btn-begin').click();
  await expect(name).toHaveValue('Rowan');
  await expect(hair).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('btn-look-next').click();
  await page.getByTestId('btn-premise-next').click();
  await expect(page.getByTestId('hud-hero')).toContainText('Rowan');
  await expect(page.getByTestId('train-dock')).toBeVisible();
});
