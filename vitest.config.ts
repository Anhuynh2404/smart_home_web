import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: {
    jsx: 'automatic',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@contracts': path.resolve(__dirname, 'contracts'),
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify('V0.3.3-dev'),
    __BUILD_MODE__: JSON.stringify('test'),
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: [
      'tests/unit/**/*.test.{ts,tsx}',
      'tests/component/**/*.test.tsx',
      'tests/contracts/**/*.test.ts',
    ],
    css: true,
  },
});
