import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // Simulation suites run thousands of fights; under a parallel run they can pass 5 s.
    testTimeout: 30_000,
  },
});
