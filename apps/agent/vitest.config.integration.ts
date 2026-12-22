import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    setupFiles: ['test/helpers/integration-setup.ts'],
    include: ['**/*.integration-spec.ts'],
  },
});
