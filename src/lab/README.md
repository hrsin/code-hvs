# `src/lab/`

Private sub-projects mounted under `/lab` (Brief §12, ADR-037). Everything under `/lab` is behind the lab gate (ADR-035): it needs a session whose scope covers the path. Each lab page must be on-demand (`export const prerender = false`); a prerendered lab page fails the build. Pages carry `noindex`, and the gate adds `noindex`, `private, no-store` and `no-referrer` headers.

## Adding a sub-project

Pick the mode that fits. `/lab/embed` shows modes 1 and 3 running.

1. **Astro page or component (default).**
   - Copy `_template/` to `src/lab/<name>/` and import it as `@lab/<name>/…`.
   - Mount it from `src/pages/lab/<name>.astro`.
   - Use the site's ui components and tokens. Put logic in framework-free TypeScript (`src/core/` or a `.ts` beside it) with unit tests.
2. **Framework island (React, Svelte, …).**
   - Add the Astro integration first. That is a new dependency, so it needs a `docs/DECISIONS.md` entry.
   - Then mount the island with `client:visible` from a lab page.
   - Keep the island's code in `src/lab/<name>/`.
3. **Static build (any toolchain, WASM, a separate app).**
   - Build with relative asset URLs (for example Vite `base: './'`) into `lab-builds/<name>/`. That folder is at the repo root, **never `public/`**: the CDN serves `public/` before the gate runs.
   - The gated route `/lab/builds/<name>/…` serves the build, and `astro.config.mjs` ships the files inside the Vercel function.
   - Embed it with `<LabFrame name="<name>" title="…" />` (`src/ui/lab/LabFrame.astro`). That gives a sandboxed iframe: scripts, forms and same-origin requests only.
   - Same-origin is what lets the build's own files through the gate, so only put your own code there.

## Sharing one sub-project

Mint an invite scoped to its path. It opens only that path and anything below it:

```sh
npm run invite -- --days 7 --scope /lab/<name> --scope /lab/builds/<name>
```

A static build needs both scopes: the page and its build files.

A lab-only write-up (a project with `visibility: lab`) renders at `/lab/projects/<slug>` and appears on the lab home.
