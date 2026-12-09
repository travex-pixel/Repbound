import { test, expect } from '@playwright/test';
import { bootDemo, expectClean, freezeAndStep, gotoTab, noHorizontalScroll, unfreeze, watch, type Tab } from './helpers';

const VIEWPORTS = [
  { w: 360, h: 800 }, { w: 390, h: 844 }, { w: 430, h: 932 }, { w: 768, h: 1024 }, { w: 1280, h: 800 },
];
const TABS: Tab[] = ['hearth', 'train', 'arena', 'friends'];

/** Interactive controls that are visible, inside the viewport and smaller than 44x44 CSS px. */
async function undersized(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]';
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      if (r.width < 43.5 || r.height < 43.5) {
        const id = el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 18);
        out.push(`${el.tagName.toLowerCase()}[${id}] ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
      }
    }
    return out;
  });
}

for (const vp of VIEWPORTS) {
  test(`viewport ${vp.w}x${vp.h}: four tabs with a demo hero`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const errors = watch(page);
    await bootDemo(page, { fixedClock: true });
    const small: Record<string, string[]> = {};

    for (const tab of TABS) {
      await gotoTab(page, tab);
      await unfreeze(page);
      await expect(page.getByTestId('tab-' + tab)).toHaveAttribute('aria-current', 'page');
      await page.waitForTimeout(400); // let the scene swap and the dock settle
      await freezeAndStep(page, 20);

      expect(await noHorizontalScroll(page), `${tab}: no horizontal scroll`).toBe(true);
      const host = await page.getByTestId('canvas-host').boundingBox();
      expect(host, `${tab}: canvas host present`).not.toBeNull();
      // The app is a centred column capped at 520 CSS px (src/styles/app.css .app max-width).
      expect(Math.abs(host!.width - Math.min(vp.w, 520)), `${tab}: host width`).toBeLessThanOrEqual(1);
      expect(Math.abs(host!.height - vp.h), `${tab}: host height`).toBeLessThanOrEqual(1);
      const cv = await page.getByTestId('canvas-host').locator('canvas').boundingBox();
      expect(cv, `${tab}: pixi canvas inside host`).not.toBeNull();
      expect(cv!.width).toBeGreaterThanOrEqual(host!.width - 1);
      expect(cv!.height).toBeGreaterThanOrEqual(host!.height - 1);

      small[tab] = await undersized(page);
      await page.screenshot({ path: `docs/qa/e2e-viewport-${vp.w}x${vp.h}-${tab}.png` });
    }
    info.annotations.push({ type: 'undersized', description: JSON.stringify(small) });
    console.log(`UNDERSIZED ${vp.w}x${vp.h} ${JSON.stringify(small)}`);
    const unknown = Object.entries(small).flatMap(([t, l]) => l.map((x) => `${t}: ${x}`));
    expect(unknown, 'controls under 44x44 CSS px (beyond the known exceptions)').toEqual([]);
    expectClean(errors);
  });
}


// Was P3 D-T14-1 (demo Exit 36px high, dock handle 24px high): fixed, so this now passes.
test('every control is at least 44x44 at 390x844', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await bootDemo(page, { fixedClock: true });
  const all: string[] = [];
  for (const tab of TABS) { await gotoTab(page, tab); await page.waitForTimeout(300); all.push(...(await undersized(page))); }
  expect(all).toEqual([]);
});

test('Settings volume and battle speed have 44px touch targets', async ({ page }) => {
  await bootDemo(page);
  await page.getByTestId('btn-menu').click();
  for (const { w, h } of VIEWPORTS) {
    await page.setViewportSize({ width: w, height: h });
    for (const id of ['set-volume', 'set-speed-1', 'set-speed-2', 'set-speed-4']) {
      const control = page.getByTestId(id);
      await expect(control).toBeVisible();
      const bounds = await control.boundingBox();
      expect(bounds!.height, id).toBeGreaterThanOrEqual(44);
      expect(bounds!.width, id).toBeGreaterThanOrEqual(44);
    }
  }
});
