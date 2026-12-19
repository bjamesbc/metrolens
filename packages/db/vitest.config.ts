import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Starting Postgres takes seconds, and minutes the first time, when Docker downloads the image.
    hookTimeout: 180_000,
  },
});
