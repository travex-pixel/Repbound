import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 3202);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 390, height: 844 } },
  webServer: {
    command: `npx next dev --webpack -p ${port}`,
    url: `http://localhost:${port}/artist-preview`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
