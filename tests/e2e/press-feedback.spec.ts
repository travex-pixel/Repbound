import { expect, test, type Locator, type Page } from '@playwright/test';

async function press(page: Page, button: Locator) {
  await button.scrollIntoViewIfNeeded();
  const bounds = await button.boundingBox();
  const resting = await button.evaluate(el => getComputedStyle(el).boxShadow);
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  try {
    const held = await button.evaluate(el => ({
      shadow: getComputedStyle(el).boxShadow,
      transform: getComputedStyle(el).transform,
    }));
    expect(held.shadow).not.toBe(resting);
    expect(held.shadow).toContain('inset');
    expect(held.transform).toBe('none');
  } finally {
    await page.mouse.up();
  }
}

test('nav, session tiles and speed choices show a stationary press cue', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('btn-demo').click();
  await press(page, page.getByTestId('tab-train'));
  await press(page, page.getByTestId('tpl-full-body'));
  await page.getByTestId('confirm-sheet-close').click();
  await page.getByTestId('btn-menu').click();
  await press(page, page.getByTestId('set-speed-1'));
});

test.describe('touch press feedback', () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('holding a workout highlights it and cancelling restores the tile', async ({ page, context }) => {
    await page.goto('/');
    await page.getByTestId('btn-demo').tap();
    await page.getByTestId('tab-train').tap();
    const tile = page.getByTestId('tpl-full-body');
    await tile.scrollIntoViewIfNeeded();
    const bounds = (await tile.boundingBox())!;
    const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    const resting = await tile.evaluate(el => getComputedStyle(el).boxShadow);
    const input = await context.newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await expect(tile).not.toHaveCSS('box-shadow', resting);
    await expect(page.getByTestId('confirm-sheet')).toHaveCount(0);
    await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(tile).toHaveCSS('box-shadow', resting);
    await expect(page.getByTestId('confirm-sheet')).toHaveCount(0);
    await tile.tap();
    await expect(page.getByTestId('confirm-sheet')).toBeVisible();
  });
});
