// Run against a local production server. The title scene paints its own night camp and resting hero.
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 632 }, reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-01T21:00:00Z') });
  await page.goto(process.argv[2] ?? 'http://localhost:3000');
  await page.getByTestId('btn-begin').waitFor();
  await page.locator(".canvas-host canvas").waitFor();
  await page.clock.pauseAt(new Date("2026-12-01T21:01:00Z"));
  await page.addStyleTag({ content: `
    .app { max-width: none }
    .canvas-host canvas { image-rendering: pixelated }
    .ob-bottom, .canvas-shade { visibility: hidden }
    .ob-top { padding-top: 22px !important }
    .ob-top .logo { font-size: 76px; letter-spacing: .04em }
    .ob-top .tagline { font-size: 26px }
  ` });
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(1600);
  const canvas = page.locator('.canvas-host canvas');
  if (!await canvas.evaluate(el => el.clientWidth % el.width === 0 && el.clientHeight % el.height === 0))
    throw new Error('Game canvas must use an integer pixel scale');
  await page.screenshot({ path: 'public/og-image.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
} finally {
  await browser.close();
}
