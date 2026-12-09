import { expect, type Page } from '@playwright/test';

export interface Errors { page: string[]; console: string[] }

/** Collect uncaught page errors and console.error output for the whole test. */
export function watch(page: Page): Errors {
  const e: Errors = { page: [], console: [] };
  page.on('pageerror', (err) => e.page.push(err.message));
  page.on('console', (m) => { if (m.type() === 'error') e.console.push(`${m.text()} ${m.location().url}`); });
  return e;
}

export interface CanvasStats {
  scene: string | null; frames: number; fps: number; p50: number; p95: number; quality: string;
  textures: number; sceneObjects: number; contextLost: boolean; contextLosses: number; frozen: boolean; paused: boolean;
}

/** Open the app and wait until boot finished (IndexedDB runtime, Pixi canvas, UI). */
export async function openApp(page: Page, opts: { fixedClock?: boolean } = {}): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', /^(new|ready)$/, { timeout: 60_000 });
  await page.waitForFunction(() => {
    const h = (window as unknown as { __REPBOUND_TEST__?: { canvas?: { stats(): { scene: string | null } } } }).__REPBOUND_TEST__;
    return !!h?.canvas && !!h.canvas.stats().scene;
  }, null, { timeout: 60_000 });
  if (opts.fixedClock) await setClock(page, '2026-12-09T09:00:00+10:00');
}

export const setClock = (page: Page, iso: string) =>
  page.evaluate((v) => (window as unknown as { __REPBOUND_TEST__: { clock: { set(s: string): void } } }).__REPBOUND_TEST__.clock.set(v), iso);

export const stats = (page: Page) =>
  page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { canvas: { stats(): unknown } } }).__REPBOUND_TEST__.canvas.stats()) as Promise<CanvasStats>;

export const creations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { canvas: { creations(): number } } }).__REPBOUND_TEST__.canvas.creations());

export const storageBackend = (page: Page) =>
  page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { storage: { backend: string } } }).__REPBOUND_TEST__.storage.backend);

export const flushStorage = (page: Page) =>
  page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { storage: { flush(): Promise<void> } } }).__REPBOUND_TEST__.storage.flush());

/** Freeze the canvas ticker and render `frames` deterministic frames. */
export const freezeAndStep = (page: Page, frames = 30) =>
  page.evaluate((n) => {
    const c = (window as unknown as { __REPBOUND_TEST__: { canvas: { freeze(o: boolean): void; step(n: number, dt: number): void } } }).__REPBOUND_TEST__.canvas;
    c.freeze(true); c.step(n, 1 / 60);
  }, frames);

export const unfreeze = (page: Page) =>
  page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: { canvas: { freeze(o: boolean): void } } }).__REPBOUND_TEST__.canvas.freeze(false));

export const enterDemo = (page: Page, id = 'iron-week2') =>
  page.evaluate((v) => (window as unknown as { __REPBOUND_TEST__: { store: { enterDemo(id: string): void } } }).__REPBOUND_TEST__.store.enterDemo(v), id);

export type Tab = 'hearth' | 'train' | 'arena' | 'friends';
export async function gotoTab(page: Page, tab: Tab) {
  await page.getByTestId(`tab-${tab}`).click();
  await expect(page.getByTestId(`tab-${tab}`)).toHaveAttribute('aria-current', 'page');
}

/** Boot, enter the demo hero through the real hook, wait for the Hearth. */
export async function bootDemo(page: Page, opts: { fixedClock?: boolean } = {}) {
  await openApp(page, opts);
  await enterDemo(page);
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
}

export const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);

export function expectClean(e: Errors) {
  expect(e.page, 'uncaught page errors').toEqual([]);
  expect(e.console, 'console errors').toEqual([]);
}
