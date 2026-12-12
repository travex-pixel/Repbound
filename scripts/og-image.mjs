// Compose the live, original Hearth and the two character-creator canvases.
// No saved player, screenshot of a private account, concept art or test hook.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await page.goto(new URL('/athlete', process.argv[2] ?? 'http://localhost:3000').href);
  const capture = async (art) => {
    const canvas = page.locator('[data-art="' + art + '"]');
    await canvas.waitFor();
    await page.waitForFunction((key) => {
      const el = document.querySelector('[data-art="' + key + '"]');
      return el && el.getContext('2d').getImageData(el.width / 2, el.height / 2, 1, 1).data[3] > 0;
    }, art);
    return canvas.evaluate((el) => el.toDataURL());
  };
  const landscape = await capture('hearth');
  const first = await capture('portrait');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Build my athlete' }).click();
  await page.getByRole('button', { name: 'Female', exact: true }).click();
  await page.getByRole('combobox', { name: 'Hair', exact: true }).selectOption('4');
  await page.getByRole('combobox', { name: 'Top', exact: true }).selectOption('2');
  await page.getByRole('combobox', { name: 'Bottom', exact: true }).selectOption('1');
  await page.getByRole('button', { name: 'Skin tone 5', exact: true }).click();
  await page.getByRole('button', { name: 'Kit colour 2', exact: true }).click();
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const second = await capture('portrait');
  if (first === second) throw Error('The character creator did not update.');
  const png = await page.evaluate(
    async (images) => {
      const [scene, left, right] = await Promise.all(
        images.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return img;
        })
      );
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const c = canvas.getContext('2d');
      c.imageSmoothingEnabled = false;
      c.drawImage(scene, 0, -198, 1200, 850);
      c.fillStyle = '#352a40';
      c.fillRect(367, 541, 466, 25);
      c.drawImage(left, 324, 142, 320, 448);
      c.drawImage(right, 552, 142, 320, 448);
      // Hand-lettered 5 x 7 glyphs. The logo and portraits fit x=285…914.
      const letters = [
        [30, 17, 17, 30, 20, 18, 17],
        [31, 16, 16, 30, 16, 16, 31],
        [30, 17, 17, 30, 16, 16, 16],
        [30, 17, 17, 30, 17, 17, 30],
        [14, 17, 17, 17, 17, 17, 14],
        [17, 17, 17, 17, 17, 17, 14],
        [17, 25, 25, 21, 19, 19, 17],
        [30, 17, 17, 17, 17, 17, 30],
      ];
      for (const outline of [true, false]) {
        letters.forEach((glyph, i) =>
          glyph.forEach((row, y) => {
            for (let x = 0; x < 5; x++) {
              if (!(row & (16 >> x))) continue;
              const px = 334 + i * 67 + 11 * x + (6 - y) * 2,
                py = 30 + y * 13;
              c.fillStyle = outline ? '#111a2b' : i < 3 ? '#fff7d9' : '#ffa34e';
              if (outline) c.fillRect(px - 9, py - 9, 31, 37);
              else c.fillRect(px, py, 13, 13);
            }
          })
        );
      }
      return canvas.toDataURL('image/png').split(',')[1];
    },
    [landscape, first, second]
  );
  const data = Buffer.from(png, 'base64');
  if (data.length > 300000) throw Error('Preview image exceeds the size budget');
  await writeFile('public/og-image.png', data);
  console.log('1200 x 630, ' + data.length + ' bytes');
} finally {
  await browser.close();
}
