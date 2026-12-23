import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    setupFiles: ['test/helpers/integration-setup.ts'],
    include: ['test/browser/*.browser-spec.ts'],
    testTimeout: 180000,
    hookTimeout: 30000,
  },
});
