// Captures the concept scene frame by frame in headless Chromium.
// usage: node render.mjs stills 1,5,8      -> out/still-<t>.png
//        node render.mjs frames [from to]  -> out/f/000000.png ... at 30 fps
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }

const root = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

const [mode = 'stills', ...args] = process.argv.slice(2);
const pix = process.env.PIX || 3, fps = 30;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open() {
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: +(process.env.DSF || 1) });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('console', m.text()); });
  await page.goto(`http://localhost:${port}/index.html?pix=${pix}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 60000 });
  return page;
}
fs.mkdirSync(path.join(root, 'out/f'), { recursive: true });
if (mode === 'stills') {
  const page = await open();
  for (const t of (args[0] || '1').split(',').map(Number)) {
    await page.evaluate((x) => window.frame(x), t);
    await page.screenshot({ path: path.join(root, `out/still-${t.toFixed(2)}.png`) });
  }
} else {
  const total = Math.round((await (await open()).evaluate('window.DURATION')) * fps);
  const from = +(args[0] ?? 0), to = Math.min(+(args[1] ?? total), total), workers = +(process.env.WORKERS || 4);
  let next = from;
  await Promise.all(Array.from({ length: workers }, async () => {
    const page = await open();
    while (next < to) {
      const i = next++;
      await page.evaluate((x) => window.frame(x), i / fps);
      await page.screenshot({ path: path.join(root, 'out/f', String(i).padStart(6, '0') + '.png') });
      if (i % 100 === 0) console.log('frame', i, '/', to);
    }
  }));
}
await browser.close(); server.close();
