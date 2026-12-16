// @ts-check
import { globSync, statSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { mermaidPlugin, todoOwnerPlugin } from './src/ui/lib/markdownPlugins.ts';
import { onMissingDiagram, readDiagram } from './scripts/diagrams.ts';
import { hiddenProjectSlugs } from './scripts/seo.ts';
import { canonicalUrl, sitemapAllows } from './src/core/seo/meta.ts';

const SITE = 'https://code-hvs.com';
// `astro dev` shows owner TODOs and unrendered diagrams; build/preview ship the quiet versions.
const HIDDEN_PROJECTS = hiddenProjectSlugs();
const MODE = process.argv.includes('dev') ? 'dev' : 'prod';
// Static lab sub-project builds ship inside the function, served by the gated
// /lab/builds/<name>/ route; never from public/, which the CDN serves ungated (ADR-035/037).
const LAB_BUILD_FILES = globSync('lab-builds/*/**/*').filter((f) => statSync(f).isFile());

// https://astro.build/config
export default defineConfig({
  site: SITE,
  // Static by default; individual routes (api/contact, lab gate) opt into SSR with
  // `export const prerender = false`, served by the Vercel adapter.
  output: 'static',
  adapter: vercel({ includeFiles: LAB_BUILD_FILES }),
  // Server-only secrets, read at request time (never inlined into a bundle). All optional: the
  // contact route picks its provider from what is set (ADR-030/031); the lab closes (ADR-035).
  env: {
    schema: {
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_TO_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_FROM_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_PROVIDER: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Lab gate (ADR-034/035): shared password and the HMAC key; the lab is closed without them.
      LAB_PASSWORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      LAB_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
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
      // Never inline a processed <script> into the HTML: the CSP allows inline scripts by hash
      // only (ADR-054), and an on-demand lab page can't be hashed at build time. Nor a font: the CSP
      // takes fonts from this site only, not from data: URLs. Images and CSS keep Vite's default
      // 4 KB rule (`undefined` = default).
      assetsInlineLimit: (file) => (/\.(js|woff2?)$/.test(file) ? false : undefined),
      // The only chunks above Vite's 500 KB default are three.js and the city's engine, loaded
      // after first paint and only where there is 3D. Warn when one grows past this.
      chunkSizeWarningLimit: 900,
      // CSS for real browsers, not "esnext": with no targets the minifier also drops vendor
      // prefixes, e.g. -webkit-backdrop-filter, which Safari/iOS before 18 still need (ADR-045).
      // Baseline "widely available" as of Vite 8; the minifier adds the prefixes itself.
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    },
  },
  integrations: [
    sitemap({
      // Public pages only (Brief §12, §15): no lab, 404, API, OG images or non-public projects.
      filter: (page) => sitemapAllows(page, HIDDEN_PROJECTS),
      // Same URL form as each page's canonical link (no trailing slash).
      serialize: (item) => ({ ...item, url: canonicalUrl(item.url, SITE) }),
    }),
  ],
});
