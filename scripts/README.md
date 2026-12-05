# `scripts/`

Node build-time scripts (token generation, contrast checks, asset optimisation) run via npm scripts. They may import `src/design/tokens` and `src/core` pure helpers, but are never imported by the site itself (`astro.config.mjs` reads the diagram cache through `diagrams.ts`).

| Script                | npm                        | What                                                                                                                                                                                                                       |
| --------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `optimize-assets.ts`  | `npm run assets`           | 3D asset gate: §15 budget, power-of-two textures, meshopt/Draco glTF (prints the gltf-transform command to compress). Also run by the unit tests.                                                                          |
| `capture-fallback.ts` | `npm run capture:fallback` | Dev only. With `npm run dev` running, renders the hero waypoint in headless Chromium and writes `public/scene-fallback.avif`. Re-run when the hero look changes.                                                           |
| `diagrams.ts`         | `npm run diagrams`         | Renders ```mermaid fences in project Markdown to `src/content/diagrams/<hash>.svg` (Mermaid CLI via npx, Playwright's Chromium). `--check`, `--prune`. Also imported by `astro.config.mjs` for the cache lookup (ADR-027). |
| `serve-build.ts`      | `npm run preview`          | Serves the production build from `.vercel/output` (static files, routes, and the on-demand function) on `--port`, the way Vercel will; `astro preview` cannot with the Vercel adapter (ADR-031). Used by Playwright.       |
