import { expect, test } from '@playwright/test';
import { renderSfx } from '../../src/audio/synth';
import { getItem } from '../../src/core/items/inventory';
import type { RewardEvent } from '../../src/state/store';
import { freezeAndStep, openApp } from './helpers';

test.setTimeout(120_000);

test.beforeEach(async ({ page }) => {
  const fingerprints = (['level_up', 'item_unlock'] as const).map((name) => {
    const buffer = renderSfx(name);
    return { name, size: buffer.length, sample: buffer[64] };
  });
  await page.addInitScript((cues) => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const cue = cues.find(({ size, sample }) => this.buffer?.length === size && this.buffer.getChannelData(0)[64] === sample);
      if (cue) {
        const counts = document.documentElement.dataset;
        counts[cue.name] = String(Number(counts[cue.name] ?? 0) + 1);
      }
      return start.apply(this, args);
    };
  }, fingerprints);

  await openApp(page, { fixedClock: true });
  for (const id of ['btn-begin', 'btn-look-next', 'btn-premise-next', 'btn-sample-session']) {
    if (id === 'btn-look-next') await page.getByTestId('input-name').fill('Rowan');
    await page.getByTestId(id).click();
  }
  await freezeAndStep(page, 1);
  await page.getByTestId('btn-forge-it').click();
  await expect(page.getByTestId('forge-strip')).toBeVisible();
  expect(await page.locator('html').getAttribute('data-level_up')).toBeNull();
});

test('Forge names the item on its reveal beat and rings once through the equip prompt', async ({ page }, info) => {
  const itemId = await page.evaluate(() => {
    const hook = (window as unknown as { __REPBOUND_TEST__: { store: { getState(): { rewards: RewardEvent[] } } } }).__REPBOUND_TEST__;
    return hook.store.getState().rewards[0].newItemIds[0];
  });
  const html = page.locator('html');
  for (const cue of ['level_up', 'item_unlock']) {
    await expect.poll(async () => {
      await freezeAndStep(page, 16);
      return html.getAttribute('data-' + cue);
    }, { timeout: 40_000, intervals: [10] }).toBe('1');
    if (cue === 'level_up') await expect(page.getByTestId('forge-beat-title')).toHaveText('Level 2');
  }
  await page.screenshot({ path: info.outputPath('item-reveal.png'), style: 'nextjs-portal { display: none }' });
  await expect(page.getByTestId('forge-beat-title')).toHaveText(getItem(itemId)!.name);
  await page.getByTestId('btn-forge-skip').click();
  await page.getByTestId('btn-forge-continue').click();
  await expect(page.getByTestId('equip-prompt')).toBeVisible();
  await expect(html).toHaveAttribute('data-item_unlock', '1');
  await expect(html).toHaveAttribute('data-level_up', '1');
});

test('skipping early sounds the level on gains and the item on equip', async ({ page }) => {
  const html = page.locator('html');
  await page.getByTestId('btn-forge-skip').click();
  await expect(page.getByTestId('gain-level')).toBeVisible();
  await expect(html).toHaveAttribute('data-level_up', '1');
  expect(await html.getAttribute('data-item_unlock')).toBeNull();
  await page.getByTestId('btn-forge-continue').click();
  await expect(page.getByTestId('equip-prompt')).toBeVisible();
  await expect(html).toHaveAttribute('data-item_unlock', '1');
});
