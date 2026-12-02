// @ts-check
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';

const SITE = 'https://code-hvs.com';

// https://astro.build/config
export default defineConfig({
  site: SITE,
  // Static by default; individual routes (api/contact, lab gate) opt into SSR with
  // `export const prerender = false`, served by the Vercel adapter.
  output: 'static',
  adapter: vercel(),
  vite: {
    build: {
      // The only chunk above Vite's 500 KB default is the lazily imported three.js engine
      // (~740 KB min, ~200 KB gzip), loaded after first paint (ADR-015). Warn above that.
      chunkSizeWarningLimit: 800,
    },
  },
  integrations: [
    sitemap({
      // The lab is private (Brief §12): never advertise it to crawlers.
      filter: (page) => !new URL(page).pathname.startsWith('/lab'),
    }),
  ],
});
