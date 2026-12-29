import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const pkgVersion = '0.5.1';
const buildStamp = `${pkgVersion}-${(process.env.GITHUB_SHA ?? Date.now().toString(36)).slice(0, 7)}`;

// base './' so the same bundle works on GitHub Pages (/jokerna/) and any host.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'jokerna-cache-bust',
      transformIndexHtml(html) {
        // كاش-باستنغ لملفات public (manifest/favicon) عشان الجوال يجيب النسخة الجديدة
        return html
          .replace('./manifest.webmanifest', `./manifest.webmanifest?v=${buildStamp}`)
          .replace('./favicon.svg', `./favicon.svg?v=${buildStamp}`)
          .replace('./icons/apple-touch-icon.png', `./icons/apple-touch-icon.png?v=${buildStamp}`);
      },
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(`v${pkgVersion}`),
    __BUILD_STAMP__: JSON.stringify(buildStamp),
  },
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
