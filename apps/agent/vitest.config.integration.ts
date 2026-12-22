import { defineConfig } from 'vitest/config';
import { agentCoverage } from './vitest.coverage.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    setupFiles: ['test/helpers/integration-setup.ts'],
    include: ['**/*.integration-spec.ts'],
    coverage: { ...agentCoverage, reportsDirectory: 'coverage/integration' },
  },
});
