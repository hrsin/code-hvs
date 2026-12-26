/**
 * Plain Vite build of the vanilla port (docs/PORTING.md). Only the two path aliases that
 * `src/core` uses are needed; there is no Astro anywhere in this graph.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { contentPlugin } from '../../scripts/content.ts';

const src = (dir: string) => fileURLToPath(new URL(`../../src/${dir}`, import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [contentPlugin()],
  resolve: {
    alias: { '@core': src('core'), '@design': src('design'), '@content': src('content') },
  },
  // The city's photo textures (public/textures) are fetched from the site root.
  publicDir: fileURLToPath(new URL('../../public', import.meta.url)),
  build: {
    copyPublicDir: false,
    outDir: 'dist',
    emptyOutDir: true,
    // Top-level await (the lazy scene import) needs a modern target.
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
