# code-hvs

A cinematic, 3D-first portfolio for **Harshvardhan Singh** (embedded systems, data acquisition, web, AI/agentic), deployed at [code-hvs.com](https://code-hvs.com).

Built with [Astro](https://astro.build), [React](https://react.dev) and TypeScript (strict), on a framework-agnostic vanilla [Three.js](https://threejs.org) engine with GSAP and Lenis. The public site is one city you scroll through (`src/core/city` and `src/ui/city`); the private lab keeps plain Astro pages. Content is plain Markdown/JSON, and design tokens are JSON compiled to CSS custom properties. The whole thing is layered so it can be ported to another framework by rewriting only the UI adapters.

## Requirements

- Node **≥ 22.23.4** (`.nvmrc` pins 26 LTS)
- npm 10+

## Getting started

```sh
npm install
cp .env.example .env.local   # fill in secrets; never commit them
npm run dev                  # http://localhost:4321
```

For e2e tests, install the browsers once: `npx playwright install chromium firefox webkit`.

## Scripts

| Script                   | What it does                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`            | Start the dev server                                                                                                         |
| `npm run build`          | Production build (static output + Vercel adapter)                                                                            |
| `npm run preview`        | Serve the production build locally                                                                                           |
| `npm run verify`         | **Definition of Done:** `astro check` → `eslint .` → `prettier --check` → `vitest run` → `astro build`                       |
| `npm run verify:full`    | `verify` + every e2e project (1 retry: load flakes report as flaky) + Lighthouse CI (phase-exit gate)                        |
| `npm run typecheck`      | `astro check` (TypeScript + `.astro` files)                                                                                  |
| `npm run lint`           | ESLint, including the `src/core` architecture guard                                                                          |
| `npm run lint:fix`       | ESLint with autofix                                                                                                          |
| `npm run format`         | Prettier, write                                                                                                              |
| `npm run format:check`   | Prettier, check only                                                                                                         |
| `npm run test`           | Vitest unit tests (jsdom)                                                                                                    |
| `npm run test:watch`     | Vitest in watch mode                                                                                                         |
| `npm run test:e2e`       | Playwright on the production build: Chromium, Firefox, WebKit, iPhone 14, Pixel 7 (`E2E_PROJECTS=chromium,webkit` to narrow) |
| `npm run lhci`           | Build, then Lighthouse CI budgets (mobile + desktop, `lighthouserc*.cjs`)                                                    |
| `npm run contrast`       | WCAG contrast table for the token pairs                                                                                      |
| `npm run diagrams`       | Render the Mermaid diagrams used in project write-ups                                                                        |
| `npm run invite`         | Make a signed, expiring lab invite link                                                                                      |
| `npm run github`         | Refresh the GitHub activity shown on the About page                                                                          |
| `npm run capture:stills` | Re-render the still pictures shown where there is no 3D                                                                      |
| `npm run look`           | Take pictures of the city from any place, while changing it (`docs/SCENE.md`)                                                |

## Structure

```
src/
  content/   all the site's words and facts, in content.yaml; no code
  design/    JSON tokens → generated CSS variables, global styles
  core/      framework-agnostic TS: the 3D city, behaviors, motion, utils (no astro/react imports; lint-enforced)
  ui/        city/ (React: the public site), and Astro components and layouts
  pages/     routes only
  lab/       private sub-projects under /lab
tests/       unit/ (Vitest) and e2e/ (Playwright)
scripts/     build-time scripts (tokens, contrast, assets)
public/      static assets (resume.pdf, fonts, stills, textures, robots.txt); icons, manifest and OG images are generated at build
```

Each folder has a `README.md` explaining its purpose and import rules. Path aliases: `@core/*`, `@ui/*`, `@content/*`, `@design/*`.

## Docs

Start in [`docs/`](docs/):

- [`docs/PROJECT_BRIEF.md`](docs/PROJECT_BRIEF.md): what to build (the spec)
- [`docs/PROGRESS.md`](docs/PROGRESS.md): live build state, phase by phase
- [`docs/DECISIONS.md`](docs/DECISIONS.md): architecture decision records (stack, versions, dependencies)
- [`docs/AUDIT.md`](docs/AUDIT.md): every brief requirement traced to code and tests (phase 10)
- [`docs/SCENE.md`](docs/SCENE.md): the 3D city, its quality levels and how to change it
- [`CLAUDE.md`](CLAUDE.md): standing rules for working in this repo
