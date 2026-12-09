import { expect, test } from '@playwright/test';
import { bootDemo } from './helpers';

test('an interrupted touch leaves Settings at the chosen height', async ({ page }, info) => {
  await bootDemo(page);
  await page.getByTestId('btn-menu').click();
  const sheet = page.getByTestId('settings-sheet');
  const handle = sheet.locator('.grab');
  await handle.click();
  await expect(sheet).not.toHaveClass(/\bfull\b/);
  const box = await handle.boundingBox();
  if (!box) throw new Error('Missing Settings handle');
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(sheet).toBeVisible();
  await page.screenshot({ path: info.outputPath('interrupted-390.png'), style: 'nextjs-portal { display: none }' });
  await expect(sheet).not.toHaveClass(/\bfull\b/);
  await handle.click();
  await expect(sheet).toHaveClass(/\bfull\b/);
});
