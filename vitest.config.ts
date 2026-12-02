import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Generated from the Axess OpenAPI spec.
      exclude: ['src/adapters/axess/schema.ts', 'src/server.ts'],
      reporter: ['text', 'html'],
    },
  },
});
