import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(__dirname, 'notices-site'),
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist/notices'),
    emptyOutDir: true,
    assetsDir: 'assets',
  },
});
