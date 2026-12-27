import { defineConfig } from 'vitest/config'

// Unit tests for pure logic (src/utils, api). Kept separate from vite.config.ts
// so the PWA plugin doesn't run during tests.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'api/**/*.test.ts'],
    passWithNoTests: true,
  },
})
