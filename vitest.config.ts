import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Service-layer tests run in node by default (fast, no DOM needed).
    // Component tests opt in per-file with `// @vitest-environment jsdom`.
    environment: 'node',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    globals: false,
  },
});
