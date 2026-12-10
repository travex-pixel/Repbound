import { expect, test } from '@playwright/test';

test('Settings reports the audio state and respects Sound when testing playback', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('btn-menu').click();
  const testSound = page.getByRole('button', { name: 'Test sound' });
  await testSound.click();
  await expect(page.getByText('Audio state: running')).toBeVisible();
  await page.getByTestId('set-sound').click();
  await expect(testSound).toBeDisabled();
});

test('Settings explains a silent playback check at zero game volume', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('btn-menu').click();
  const volume = page.getByRole('slider', { name: 'Volume' });
  const testSound = page.getByRole('button', { name: 'Test sound' });
  await volume.press('Home');
  await expect(volume).toHaveValue('0');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('volume-zero.png'), animations: 'disabled' });
  await expect(page.getByText('Raise the in-game volume to test sound.')).toBeVisible();
  await expect(testSound).toBeDisabled();
  await volume.press('ArrowRight');
  await expect(volume).toHaveValue('1');
  await expect(testSound).toBeEnabled();
  await expect(page.getByText('Raise the in-game volume to test sound.')).toHaveCount(0);
  await testSound.click();
  await expect(page.getByText('Audio state: running')).toBeVisible();
});
