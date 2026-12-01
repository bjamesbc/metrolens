import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
  plugins: [
    // Vitest's default compiler drops the decorator metadata that NestJS
    // dependency injection relies on. SWC keeps it, and reads the decorator
    // settings from tsconfig.json.
    swc.vite({
      // SWC does not recognise the ES2025 target in tsconfig.base.json. Tests
      // run on the same Node as production, so no syntax needs converting.
      jsc: { target: 'esnext' },
    }),
  ],
});
