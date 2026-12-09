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
