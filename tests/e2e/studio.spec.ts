import { expect, test, type Page } from '@playwright/test';

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

async function open(page: Page, query = '') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/artist-preview${query}`);
  await expect(page.getByTestId('studio')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
  return errors;
}

for (const s of SIZES) {
  test(`dusk-mantle (added through public/assets only) renders on the animated hero at ${s.name}`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    const errors = await open(page, '?clip=walk&zoom=' + (s.width < 640 ? 2 : 4));
    await expect(page.getByTestId('studio')).toHaveAttribute('data-artist-items', /^[1-9]/);
    await page.getByTestId('equip-back').selectOption('dusk-mantle');
    await expect(page.getByTestId('studio')).toHaveAttribute('data-equipped', /dusk-mantle/);
    await expect(page.getByTestId('studio')).toHaveAttribute('data-sprites-loaded', /^[1-9]/);
    await expect(page.getByTestId('validation-summary')).toContainText('0 problems');

    // The preview is animating: two frames a moment apart differ.
    const frame = () => page.getByTestId('preview').locator('canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    const a = await frame();
    await page.waitForTimeout(350);
    expect(await frame()).not.toBe(a);

    // No horizontal scroll on the page.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.screenshot({ path: `docs/qa/studio-${s.name}.png` });
    expect(errors).toEqual([]);
  });
}

test('touch targets are at least 44px and the layout fits 390 wide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await open(page);
  const small = await page.locator('main button, main select, main a, main input').evaluateAll((els) =>
    els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 43.5 || r.width < 43.5); })
      .map((e) => `${e.tagName} "${(e.textContent ?? '').slice(0, 20)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('controls change the preview: zoom, background, clip, family, stage, side by side, rescan', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors = await open(page);
  const canvas = page.getByTestId('preview').locator('canvas');
  const w1 = await canvas.evaluate((c) => c.getBoundingClientRect().width);
  await page.getByRole('group', { name: 'Zoom' }).getByRole('button', { name: '1×' }).click();
  const w2 = await canvas.evaluate((c) => c.getBoundingClientRect().height);
  expect(w2).toBe(96); // 1x: one game pixel per screen pixel
  expect(w1).toBeGreaterThan(w2);
  for (const bg of ['checker', 'hearth', 'arena', 'plain']) await page.getByRole('group', { name: 'Background' }).getByRole('button', { name: bg }).click();
  await page.getByTestId('clip').selectOption('strikeHeavy');
  await page.getByTestId('palette').selectOption('gale+iron');
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: '3' }).click();
  await page.getByRole('group', { name: 'Facing' }).getByRole('button', { name: 'Left' }).click();

  // Side by side shows the artist item and a built-in for the same slot.
  await expect(page.getByTestId('cmp-artist')).toHaveValue('dusk-mantle');
  await expect(page.getByTestId('cmp-builtin')).not.toHaveValue('');
  await expect(page.getByTestId('cmp-artist-canvas')).toBeVisible();
  await expect(page.getByTestId('cmp-builtin-canvas')).toBeVisible();

  // Rescan reloads without a page refresh.
  await page.evaluate(() => { (window as unknown as { __marker: number }).__marker = 7; });
  await page.getByTestId('rescan').click();
  await expect(page.getByTestId('studio')).toHaveAttribute('data-ready', 'true');
  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(7);
  await expect(page.getByTestId('studio')).toHaveAttribute('data-artist-items', /^[1-9]/);
  expect(errors).toEqual([]);
});

for (const s of SIZES) {
  test(`morphology editor: sliders, frame and dress change the hero pixels at ${s.name}`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    const errors = await open(page, '?zoom=2');
    const frame = () => page.getByTestId('preview').locator('canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    await page.getByRole('button', { name: 'Pause' }).first().click();
    await page.getByRole('group', { name: 'Dress' }).getByRole('button', { name: 'minimal' }).click();
    await page.getByRole('group', { name: 'Physique preset' }).getByRole('button', { name: 'Novice' }).click();
    await page.waitForTimeout(250);
    const base = await frame();

    const arms = page.getByRole('slider', { name: 'Arms size', exact: true });
    await arms.scrollIntoViewIfNeeded();
    await arms.fill('100');
    await page.waitForTimeout(250);
    const big = await frame();
    expect(big).not.toBe(base);

    // keyboard access: arrow keys move a slider
    await arms.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(arms).toHaveValue('99');

    await page.getByRole('group', { name: 'Frame' }).getByRole('button', { name: 'Female' }).click();
    await page.waitForTimeout(250);
    expect(await frame()).not.toBe(big);

    // all 9 + 9 sliders are labelled and at least 44 px tall; reset returns the novice
    expect(await page.getByRole('slider').count()).toBe(18);
    const tooSmall = await page.getByTestId('body').getByRole('slider').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 43.5).length);
    expect(tooSmall).toBe(0);
    await page.getByTestId('body-reset').click();
    await expect(arms).toHaveValue('10');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('reduced motion pauses Studio previews until the artist chooses Play', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '?clip=walk');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeVisible();
  const frames = () => page.locator('[data-testid="studio"] canvas').evaluateAll((canvases) =>
    canvases.map((canvas) => (canvas as HTMLCanvasElement).toDataURL()));
  const first = await frames();
  expect(first).toHaveLength(3);
  await page.waitForTimeout(300);
  expect(await frames()).toEqual(first);
  await play.click();
  await expect.poll(frames).not.toEqual(first);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(play).toBeVisible();
});
