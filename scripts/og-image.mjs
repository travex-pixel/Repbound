// Run against a local production server. The title scene paints its own night camp and resting hero.
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 632 }, timezoneId: 'UTC', reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-01T21:00:00Z') });
  // Let the game boot and load its assets, but start its animation at the same frame on every capture.
  await page.addInitScript(() => {
    const requestFrame = window.requestAnimationFrame.bind(window);
    const cancelFrame = window.cancelAnimationFrame.bind(window);
    const pending = new Map();
    let nextId = -1;
    window.requestAnimationFrame = callback => {
      const id = nextId--;
      pending.set(id, callback);
      return id;
    };
    window.cancelAnimationFrame = id => { pending.delete(id); };
    window.startCardAnimation = () => {
      window.requestAnimationFrame = requestFrame;
      window.cancelAnimationFrame = cancelFrame;
      for (const callback of pending.values()) requestFrame(callback);
      pending.clear();
    };
  });
  await page.goto(process.argv[2] ?? 'http://localhost:3000');
  // Poll with a timer while animation frames are held.
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="btn-begin"]') && document.querySelector('.canvas-host canvas'),
    null, { polling: 50, timeout: 30_000 });
  await page.clock.pauseAt(new Date('2026-12-01T21:01:00Z'));
  await page.addStyleTag({ content: `
    .app { max-width: none }
    .canvas-host canvas { image-rendering: pixelated }
    .ob-bottom, .canvas-shade { visibility: hidden }
    .ob-top { padding-top: 22px !important }
    .ob-top .logo { font-size: 76px; letter-spacing: .04em }
    .ob-top .tagline { font-size: 26px }
  ` });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.startCardAnimation());
  await page.clock.runFor(1600);
  const canvas = page.locator('.canvas-host canvas');
  if (!await canvas.evaluate(el => el.clientWidth % el.width === 0 && el.clientHeight % el.height === 0))
    throw new Error('Game canvas must use an integer pixel scale');
  await page.screenshot({ path: 'public/og-image.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
} finally {
  await browser.close();
}
