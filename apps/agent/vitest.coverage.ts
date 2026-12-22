import type { InlineConfig } from 'vitest/node';

export const agentCoverage = {
  provider: 'v8',
  reporter: ['text', 'html'],
  include: ['src/**/*.{ts,tsx}'],
  exclude: ['src/**/generated/**', '**/*.{spec,test,d}.{ts,tsx}'],
} satisfies NonNullable<InlineConfig['coverage']>;
