// @ts-check
import { globSync, statSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { mermaidPlugin, todoOwnerPlugin } from './src/ui/lib/markdownPlugins.ts';
import { contentPlugin, readContent } from './scripts/content.ts';
import { onMissingDiagram, readDiagram } from './scripts/diagrams.ts';
import { hiddenProjectSlugs, updatedDays } from './scripts/seo.ts';
import { PRIVATE_NAMES } from './src/core/private/settings.ts';
import { canonicalUrl, sitemapAllows } from './src/core/seo/meta.ts';

// The site's address has one home, `domain` in the profile: canonical links, sitemap, robots.txt and cards follow it.
const SITE = `https://${readContent().profile.domain}`;
// `astro dev` shows owner TODOs and unrendered diagrams; build/preview ship the quiet versions.
const HIDDEN_PROJECTS = hiddenProjectSlugs();
const UPDATED = updatedDays();
const MODE = process.argv.includes('dev') ? 'dev' : 'prod';
// Static lab sub-project builds ship inside the function, served by the gated
// /lab/builds/<name>/ route; never from public/, which the CDN serves ungated (ADR-035/037).
const LAB_BUILD_FILES = globSync('lab-builds/*/**/*').filter((f) => statSync(f).isFile());

/**
 * The sizes of the city's film that are there (ADR-146), as `take-3/dusk-wide-1080-hevc`. They are not in git, so the
 * page is told here and never asks the server. A folder that lacks a clip the others of its take have is left out.
 */
function filmFolders() {
  const clips = globSync('public/city-video/*/*/*.mp4')
    .filter((f) => statSync(f).size > 0)
    .map((f) => f.replaceAll('\\', '/').split('/').slice(2));
  return [...new Set(clips.map(([take, size]) => `${take}/${size}`))].filter((dir) => {
    const [take, size] = dir.split('/');
    const whole = new Set(clips.filter((c) => c[0] === take).map((c) => c[2])).size;
    const has = clips.filter((c) => c[0] === take && c[1] === size).length;
    if (has < whole) console.warn(`[city-film] ${dir} has ${has} of ${whole} clips: left out`);
    return has === whole;
  });
}

const IN_WORKTREE = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(process.cwd());

// https://astro.build/config
export default defineConfig({
  site: SITE,
  // Static by default; individual routes (api/contact, lab gate) opt into SSR with
  // `export const prerender = false`, served by the Vercel adapter.
  output: 'static',
  // Some tools look only here for the sitemap.
  redirects: { '/sitemap.xml': { status: 308, destination: '/sitemap-index.xml' } },
  adapter: vercel({ includeFiles: LAB_BUILD_FILES }),
  // Server-only secrets, read at request time (never inlined into a bundle). All optional: the
  // contact route picks its provider from what is set (ADR-030/031); the lab closes without its two
  // (ADR-034/035). The names live in one list, shared with the module that reads them (ADR-072).
  env: {
    schema: Object.fromEntries(
      PRIVATE_NAMES.map((name) => [
        name,
        envField.string({ context: 'server', access: 'secret', optional: true }),
      ]),
    ),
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
    plugins: [contentPlugin()],
    define: { 'import.meta.env.PUBLIC_CITY_FILMS': JSON.stringify(filmFolders().join(' ')) },
    // A copy of the repo under .claude/worktrees runs on the packages of the main one, three folders up.
    server: { fs: { allow: ['.', ...(IN_WORKTREE ? ['../../../node_modules'] : [])] } },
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
      // `lastmod` is the day in the content file, never the build's (ADR-131).
      serialize: (item) => {
        const url = canonicalUrl(item.url, SITE);
        const lastmod = UPDATED.get(new URL(url).pathname);
        return { ...item, url, ...(lastmod ? { lastmod } : {}) };
      },
    }),
  ],
});
