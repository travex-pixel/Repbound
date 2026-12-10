import { expect, test } from '@playwright/test';
import { renderSfx } from '../../src/audio/synth';

test('battle playback and skipped replay each play one outcome cue', async ({ page }, info) => {
  test.setTimeout(100_000);
  const cues: string[] = [];
  await page.exposeFunction('recordOutcome', (name: string) => cues.push(name));
  const signatures = (['victory', 'defeat'] as const).map((name) => {
    const pcm = renderSfx(name);
    return { name, length: pcm.length, sample: pcm[100] };
  });
  await page.addInitScript((sounds) => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const data = this.buffer?.getChannelData(0);
      const cue = sounds.find(s => data?.length === s.length && Math.abs(data[100] - s.sample) < 0.000001);
      if (cue) void (window as unknown as { recordOutcome(name: string): Promise<void> }).recordOutcome(cue.name);
      return start.apply(this, args);
    };
  }, signatures);
  await page.clock.setFixedTime(new Date('2026-12-10T06:00:00Z'));
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await page.getByTestId('tab-arena').click();
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('speed-2').click();
  const title = page.getByTestId('result-title');
  await expect(title).toBeVisible({ timeout: 70_000 });
  const cue = (await title.innerText()).trim().toLowerCase();
  await page.screenshot({ path: info.outputPath('result.png'), animations: 'disabled' });
  expect(cues).toEqual([cue]);
  await page.getByTestId('btn-results-done').click();
  await page.getByTestId('battle-history').getByRole('button', { name: 'Replay' }).first().click();
  await page.getByTestId('btn-skip').click();
  await expect(title).toBeVisible();
  expect(cues).toEqual([cue, cue]);
});
