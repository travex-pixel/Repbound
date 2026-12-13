// Smoke test of a production deployment, by taps only (test hooks must be off).
// Usage: node scripts/smoke-prod.mjs <baseUrl> [outDir]
//   e.g. node scripts/smoke-prod.mjs https://<your-project>.vercel.app
// Needs Playwright's Chromium (npx playwright install chromium). Writes screenshots to outDir
// (default test-results/smoke) and exits 1 on any failed step, page error, console error or HTTP error.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base, out = 'test-results/smoke'] = process.argv.slice(2);
if (!base) {
  console.error('usage: node scripts/smoke-prod.mjs <baseUrl> [outDir]');
  process.exit(2);
}
const root = base.replace(/\/$/, '');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const problems = [];
const watch = (page, tag) => {
  page.on('pageerror', (e) => problems.push(`${tag} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${tag} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${tag} http ${r.status()} ${r.url()}`); });
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
watch(page, 'player');
const tid = (id) => page.getByTestId(id);
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const step = async (name, fn) => {
  const t = Date.now();
  await fn();
  console.log(`ok   ${name} (${Date.now() - t} ms)`);
};

try {
  await step('social preview metadata and images', async () => {
    // Link unfurlers read the initial HTML without running the game or its service worker.
    const crawler = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
    const card = await crawler.newPage();
    await card.goto(root + '/');
    const tags = await card.locator('head meta').evaluateAll(nodes =>
      Object.fromEntries(nodes.map(node => [node.getAttribute('property') ?? node.name, node.content])));
    const origin = 'https://repbound.vercel.app';
    const expected = {
      'og:type': 'website', 'og:url': origin, 'og:site_name': 'REPBOUND', 'og:locale': 'en_AU',
      'og:title': 'REPBOUND — Your training. Your character. Your world.', 'og:image': origin + '/og-image.png',
      'og:image:width': '1200', 'og:image:height': '630', 'og:image:type': 'image/png',
      'twitter:card': 'summary_large_image', 'twitter:title': tags['og:title'],
      'twitter:description': tags['og:description'], 'twitter:image': tags['og:image'],
    };
    for (const [key, value] of Object.entries(expected)) {
      if (tags[key] !== value) throw new Error(key + ' mismatch: ' + tags[key]);
    }
    if (!tags['og:description'] || !tags['og:image:alt']) throw new Error('Missing social description or image alt');
    const apple = await card.locator('link[rel="apple-touch-icon"][sizes="180x180"]').getAttribute('href');
    if (!apple) throw new Error('Missing apple-touch-icon URL');
    for (const image of [tags['og:image'], apple]) {
      // On a PR, check the asset on that deployment even though metadata is canonical.
      const path = new URL(image, root).pathname;
      const asset = await card.goto(root + path);
      if (asset?.status() !== 200 || asset.headers()['content-type'] !== 'image/png') {
        throw new Error(path + ': expected an HTTP 200 PNG');
      }
    }
    await card.goto(root + '/athlete');
    const url = await card.locator('meta[property="og:url"]').getAttribute('content');
    const image = await card.locator('meta[property="og:image"]').getAttribute('content');
    if (url !== origin + '/athlete' || image !== tags['og:image']) throw Error('Athlete preview mismatch');
    const manifest = await card.locator('link[rel=manifest]').getAttribute('href');
    if (manifest !== '/athlete/manifest.webmanifest') throw Error('Missing athlete manifest');
    const response = await crawler.request.get(root + manifest);
    if (response.status() !== 200 || (await response.json()).start_url !== '/athlete') {
      throw Error('Athlete install must open /athlete');
    }
    await crawler.close();
  });
  await step('athlete entry and original portrait with hooks off', async () => {
    const athlete = await browser.newPage({ viewport: {width:390,height:844}, reducedMotion: 'reduce' });
    watch(athlete, 'athlete');
    await athlete.goto(root + '/athlete');
    await athlete.getByRole('button', {name:'Build my athlete'}).waitFor();
    await athlete.locator('[data-art=portrait]').waitFor();
    if (await athlete.evaluate(() => '__REPBOUND_TEST__' in window)) throw Error('Test hooks on athlete page');
    await athlete.screenshot({path:out+'/00-athlete.png'});
    await athlete.close();
  });
  await step('title loads with test hooks off', async () => {
    await page.goto(root + '/');
    await tid('btn-begin').waitFor({ timeout: 30_000 });
    const hooks = await page.evaluate(() => typeof window.__REPBOUND_TEST__);
    if (hooks !== 'undefined') throw new Error('test hooks are present in this build');
    await page.waitForTimeout(1500);
    await shot('01-title');
  });
  await step('new player: look, premise, full-body workout, forge', async () => {
    await tid('btn-begin').click();
    await tid('input-name').fill('Smoke');
    await tid('btn-look-next').click();
    await tid('btn-premise-next').click();
    await tid('tpl-full-body').click();
    await tid('btn-forge-it').click();
    await tid('gain-xp').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(2500);
    await shot('02-forge');
    await tid('btn-forge-continue').click();
    await tid('btn-equip-done').click();
  });
  await step('first boss fight to results', async () => {
    await tid('btn-enter-arena').click();
    await tid('btn-fight').click();
    await tid('battle-overlay').waitFor();
    await tid('speed-4').click();
    await tid('battle-results').waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1200);
    await shot('03-results');
    await tid('btn-results-done').click();
    await tid('tab-hearth').waitFor({ timeout: 30_000 });
  });
  await step('reload keeps progress', async () => {
    await page.reload();
    await tid('tab-hearth').waitFor({ timeout: 30_000 });
    if (await tid('btn-begin').count()) throw new Error('back at the title after a reload');
  });
  await step('four tabs', async () => {
    for (const t of ['train', 'arena', 'friends', 'hearth']) {
      await tid('tab-' + t).click();
      await page.waitForTimeout(600);
    }
    await shot('04-hearth');
  });
  await step('service worker controls the page and an offline reload works', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await tid('tab-hearth').waitFor({ timeout: 30_000 });
    if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) throw new Error('no service worker controller');
    await ctx.setOffline(true);
    await page.reload();
    await tid('tab-hearth').waitFor({ timeout: 30_000 });
    await shot('05-offline');
    await ctx.setOffline(false);
  });
  await step('static files', async () => {
    // Loaded through the browser (its network stack and proxy settings) in a fresh context with no
    // service worker, so each response comes from the server.
    const files = [['/favicon.ico', 'image/'], ['/assets/index.json', 'json'], ['/manifest.webmanifest', 'manifest'], ['/serwist/sw.js', 'javascript'], ['/~offline', 'html']];
    const fresh = await (await browser.newContext()).newPage();
    for (const [path, type] of files) {
      const r = await fresh.goto(root + path);
      const ct = r?.headers()['content-type'] ?? '';
      if (!r || r.status() !== 200 || !ct.includes(type)) throw new Error(`${path}: ${r?.status()} ${ct}`);
    }
  });
  await step('demo hero for a fresh visitor', async () => {
    const demo = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    watch(demo, 'demo');
    await demo.goto(root + '/');
    await demo.getByTestId('btn-demo').click();
    await demo.getByTestId('demo-banner').waitFor({ timeout: 30_000 });
    await demo.waitForTimeout(1200);
    await demo.screenshot({ path: `${out}/06-demo.png` });
  });
  await step('Artist Studio', async () => {
    await page.goto(root + '/artist-preview');
    await page.waitForTimeout(2500);
    await shot('07-studio');
  });
} catch (e) {
  problems.push(`step failed: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
}
await browser.close();
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'PASS: no page errors, console errors or failed requests');
process.exit(problems.length ? 1 : 0);
