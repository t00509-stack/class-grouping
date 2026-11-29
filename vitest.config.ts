import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environmentMatchGlobs: [['tests/art/**', 'jsdom'], ['tests/pages/**', 'jsdom']],
    testTimeout: 20000,
  },
});
