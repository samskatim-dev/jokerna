import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// base './' so the same bundle works on GitHub Pages (/jokerna/) and any host.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(rootDir, '../shared/src'),
    },
  },
  server: { port: 5173, host: true },
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
  },
});
