import { defineConfig, devices } from '@playwright/test';

// Default: build once with the test hook compiled in, then serve with `next start` (fast, production code
// path). Set E2E_DEV=1 to use `next dev --webpack` instead. An already-running server on E2E_PORT is reused.
const port = Number(process.env.E2E_PORT ?? 3301);
const dev = process.env.E2E_DEV === '1';
const command = dev
  ? `npx next dev --webpack -p ${port}`
  : `npx tsx scripts/asset-index.ts && NEXT_PUBLIC_TEST_HOOKS=1 npx next build --webpack && npx next start -p ${port}`;

const chromiumArgs = ['--js-flags=--expose-gc', '--enable-precise-memory-info'];

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: process.env.GITHUB_ACTIONS === 'true' ? [['dot'], ['github']] : undefined,
  timeout: 60_000,
  retries: 0,
  workers: 1, // timing and heap numbers are only comparable when specs do not share the CPU
  expect: { toHaveScreenshot: { maxDiffPixelRatio: process.env.E2E_STRICT ? 0 : 0.002, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 390, height: 844 } },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, launchOptions: { args: chromiumArgs } },
    },
    {
      // WebKit runs the journey only. The spec skips itself, with the reason, when the browser is not installed.
      name: 'webkit',
      testMatch: /journey\.spec\.ts/,
      use: { ...devices['Desktop Safari'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command,
    url: `http://localhost:${port}/artist-preview`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
