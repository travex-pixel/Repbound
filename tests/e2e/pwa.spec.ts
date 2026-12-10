import { test, expect } from '@playwright/test';

// Needs a production build (the service worker is disabled in dev):
//   npx next build --webpack && npx next start -p 3202   (E2E_PORT matches playwright.config.ts)
// E2E_DEV=1 selects the development server, which disables registration.
test('@critical the shell opens offline after one online visit', async ({ page, context }) => {
  test.skip(process.env.E2E_DEV === '1', 'The development build disables service worker registration');
  await page.goto('/');
  await expect(page.getByTestId('app')).toBeVisible();

  await expect.poll(
    () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/'))?.active?.state),
    { timeout: 15_000, message: 'The production service worker must finish activating' },
  ).toBe('activated');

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
