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
