/**
 * Plain Vite build of the vanilla port (docs/PORTING.md). Only the two path aliases that
 * `src/core` uses are needed; there is no Astro anywhere in this graph.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const src = (dir: string) => fileURLToPath(new URL(`../../src/${dir}`, import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: { alias: { '@core': src('core'), '@design': src('design') } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Top-level await (the lazy scene import) needs a modern target.
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
