import { test, expect } from '@playwright/test';

// Needs a production build (the service worker is disabled in dev):
//   npx next build --webpack && npx next start -p 3202   (E2E_PORT matches playwright.config.ts)
// Skipped automatically against `next dev`.
test('@critical the shell opens offline after one online visit', async ({ page, context }) => {
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response?.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(response?.headers()['x-content-type-options']).toBe('nosniff');
  await expect(page.getByTestId('app')).toBeVisible();

  const hasSw = await page
    .waitForFunction(async () => (await navigator.serviceWorker.getRegistration('/'))?.active?.state === 'activated', null, { timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasSw, 'No service worker: run against a production build (next build && next start), not next dev');

  // The page must be controlled, and the precache must be complete, before going offline.
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).some((k) => k.startsWith('repbound-precache'))))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('app')).toBeVisible();

  // An unknown route falls back to the offline page, not the browser error page.
  await page.goto('/not-cached-route');
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  await context.setOffline(false);
});
