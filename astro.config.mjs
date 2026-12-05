// @ts-check
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { mermaidPlugin, todoOwnerPlugin } from './src/ui/lib/markdownPlugins.ts';
import { onMissingDiagram, readDiagram } from './scripts/diagrams.ts';

const SITE = 'https://code-hvs.com';
// `astro dev` shows owner TODOs and unrendered diagrams; build/preview ship the quiet versions.
const MODE = process.argv.includes('dev') ? 'dev' : 'prod';

// https://astro.build/config
export default defineConfig({
  site: SITE,
  // Static by default; individual routes (api/contact, lab gate) opt into SSR with
  // `export const prerender = false`, served by the Vercel adapter.
  output: 'static',
  adapter: vercel(),
  // Server-only secrets, read at request time (never inlined into a bundle). All optional: the
  // contact route picks its provider from what is set (ADR-030/031).
  env: {
    schema: {
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_TO_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_FROM_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_PROVIDER: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  markdown: {
    // Code colours come from --astro-code-* custom properties, mapped to tokens in Prose.astro.
    shikiConfig: { theme: 'css-variables' },
    processor: satteri({
      mdastPlugins: [
        todoOwnerPlugin(MODE),
        mermaidPlugin({ lookup: (id) => readDiagram(id), onMissing: onMissingDiagram(MODE) }),
      ],
    }),
  },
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
