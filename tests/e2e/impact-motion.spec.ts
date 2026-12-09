import { test, expect } from '@playwright/test';
import { bootDemo, freezeAndStep, gotoTab } from './helpers';

test('reduced motion thins impact sparks and keeps the damage number', async ({ browser }, info) => {
  test.setTimeout(150_000);
  const counts: number[] = [];
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const page = await browser.newPage({ baseURL: info.project.use.baseURL, reducedMotion, viewport: { width: 390, height: 844 } });
    try {
      await page.addInitScript(() => localStorage.setItem('repbound:quality', 'high'));
      await bootDemo(page, { fixedClock: true });
      await gotoTab(page, 'arena');
      await freezeAndStep(page, 40);
      await page.getByTestId('btn-prepare').click();
      await page.getByTestId('btn-fight').click();
      await expect(page.getByTestId('battle-overlay')).toBeVisible();
      const count = await page.evaluate(() => {
        const win = window as unknown as {
          __REPBOUND_TEST__: { canvas: { step(frames: number, dt: number): void } };
          __REPBOUND_RENDER__: { arena(): { damageVisible: boolean; particles: number } };
        };
        for (let i = 0; i < 900; i++) {
          win.__REPBOUND_TEST__.canvas.step(1, 1 / 60);
          const frame = win.__REPBOUND_RENDER__.arena();
          if (frame.damageVisible) return frame.particles;
        }
        throw new Error('No damage number in the first 15 seconds');
      });
      counts.push(count);
      await freezeAndStep(page, 6);
      await page.screenshot({ path: info.outputPath(reducedMotion + '.png'), style: 'nextjs-portal { display: none }' });
    } finally {
      await page.close();
    }
  }
  await info.attach('first-impact-particles', { body: JSON.stringify({ normal: counts[0], reduced: counts[1] }), contentType: 'application/json' });
  expect(counts[1]).toBeGreaterThan(0);
  expect(counts[1]).toBeLessThan(counts[0]!);
});
