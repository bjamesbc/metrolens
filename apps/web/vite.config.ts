import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // One .env at the repo root serves both apps. Vite only exposes variables
  // that start with VITE_ to browser code.
  envDir: '../..',
  server: {
    // Fixed so it matches the origin the API allows by default (see apps/api/src/cors.ts).
    port: 5173,
    strictPort: true,
  },
  test: {
    include: ['src/**/*.test.tsx', 'src/**/*.test.ts'],
    // Simulates a browser DOM so components can render in tests.
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});
