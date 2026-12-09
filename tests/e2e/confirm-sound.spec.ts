import { expect, test } from '@playwright/test';
import { renderSfx } from '../../src/audio/synth';

test('onboarding confirmation schedules the two-note confirmation sound', async ({ page }) => {
  await page.addInitScript(() => {
    const lengths: number[] = [];
    Object.assign(window, { testSoundLengths: lengths });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) lengths.push(this.buffer.length);
      return start.apply(this, args);
    };
  });
  await page.goto('/');
  await page.getByTestId('btn-begin').click();
  await page.getByTestId('input-name').fill('Rowan');
  await page.evaluate(() => { (window as unknown as { testSoundLengths: number[] }).testSoundLengths.length = 0; });
  await page.getByTestId('btn-look-next').click();
  await expect(page.getByTestId('premise')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { testSoundLengths: number[] }).testSoundLengths))
    .toContain(renderSfx('ui_confirm').length);
});
