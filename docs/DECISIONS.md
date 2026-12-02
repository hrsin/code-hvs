# DECISIONS: Architecture decision log

> Append-only. One entry per decision or dependency. Newest at the bottom.
> Format:
> ### ADR-NNN: Title (YYYY-MM-DD, phase-NN)
> **Decision:** … **Why:** … **Alternatives considered:** … **Consequences / porting notes:** …

### ADR-001: Initial stack (pre-seeded by the brief, phase-00)
**Decision:** Astro (latest stable) + TypeScript strict, vanilla Three.js for 3D, GSAP (+ScrollTrigger) for animation, Lenis for smooth scroll, Astro View Transitions (`<ClientRouter />`) for page transitions, Vercel adapter for the few server routes (contact API, lab gate).
**Why:**
- Astro ships zero JS by default, has content collections (Markdown/JSON plus zod schemas) that stay portable, and supports islands for any framework.
- View Transitions with `transition:persist` keep one WebGL canvas alive across pages, so there is no scene reload on navigation.
- Vanilla Three.js (not React Three Fiber) keeps the 3D engine framework-agnostic, so it ports unchanged to React, Vue, Svelte or plain HTML.
- GSAP is free for all uses, including the formerly paid plugins. It is the industry standard for timeline and scroll animation.
**Alternatives considered:** Next.js + R3F (couples the 3D to React; page transitions with a persistent canvas are awkward in the App Router). Vite SPA (weaker SEO and no content collections).
**Consequences:** All logic lives in `src/core` (framework-free). A port only rewrites `src/ui` and `src/pages`.

### ADR-002: Astro 7.4.14 on Node 26 LTS (2026-12-02, phase-01)
**Decision:** Scaffold from the Astro `minimal` template with `astro/tsconfigs/strict`. Pin `astro` to exactly `7.4.14` (latest stable at scaffold time). Local Node is pinned by `.nvmrc` to `26` (Active LTS; dev machine runs 26.14.0). `package.json` `engines.node` is `>=22.23.4`, which is Astro 7's own minimum.
**Why:** Astro 7 is current and the brief asks for latest stable. Node 22.20 (the previous machine version) is below Astro 7's floor, so the owner upgraded to Node 26 LTS. `engines` mirrors Astro's floor instead of `>=26` so Vercel can pick any supported runtime ≥22.23.4 without failing the build.
**Alternatives considered:** Astro 6.4.8 on Node 22.20 (avoids the upgrade but starts a new project on the previous major).
**Consequences / porting notes:** Upgrade Astro deliberately (exact pin) and record each bump here. The template's `AGENTS.md` and `README.md` were not copied: `CLAUDE.md` governs agents and T8 writes the README.

### ADR-003: Lint, format and architecture guard tooling (2026-12-02, phase-01)
**Decision:** Dev dependencies `eslint` 10, `@eslint/js`, `typescript-eslint` 8, `eslint-plugin-astro` 3, `globals`, `prettier` 3, `prettier-plugin-astro`, `typescript` 6 (needed by typescript-eslint, `astro check` and editors). Flat config in `eslint.config.js`. `no-restricted-imports` on `src/core/**` forbids `astro`, `astro/*`, `astro:*`, `@astrojs/*`, `react(-dom)`, `vue`, `svelte` and anything under `@ui/*` or a `ui/` path.
**Why:** The brief (§16) requires the build to fail if core imports a framework; an ESLint rule is the cheapest enforcement and runs inside `npm run verify`. typescript-eslint's `no-explicit-any` backs CLAUDE.md §5.
**Alternatives considered:** dependency-cruiser (more powerful graph rules, but another tool and config to port); Biome (faster, but no Astro component support yet comparable to eslint-plugin-astro).
**Consequences / porting notes:** Prettier skips `docs/`, `prompts/`, `CLAUDE.md` and `00-HOW-TO-USE.md` so owner-authored and script-maintained docs stay byte-identical. `.gitattributes` forces LF so `format:check` passes on Windows checkouts. A port keeps the same guard by pointing the rule at the new UI layer.

### ADR-004: Test stack: Vitest + jsdom, Playwright (2026-12-02, phase-01)
**Decision:** Dev dependencies `vitest` 5, `jsdom` 31 and `@playwright/test` 1.65 (Chromium only for now). `vitest.config.ts` wraps Astro's `getViteConfig` so tsconfig aliases resolve identically in tests and builds. Unit tests live in `tests/unit/**` (or co-located `src/**/*.test.ts`); e2e lives in `tests/e2e/**`, runs against `astro build && astro preview` on port 4322, and stays out of `npm run verify` because it is slow.
**Why:** Vitest shares Vite's resolver and transforms with Astro, so there is no second build pipeline to maintain. jsdom gives `src/core` behaviors and scene mounting a DOM. Playwright covers routes and key interactions across engines (Firefox/WebKit projects can be added in phase 10).
**Alternatives considered:** happy-dom (faster, but less complete DOM APIs for behaviors); Jest (needs separate TS/ESM transforms); Cypress (heavier, weaker multi-browser story).
**Consequences / porting notes:** Unit tests import only `@core/*`, so they port unchanged. Browsers live outside the repo (`%LOCALAPPDATA%\ms-playwright`); run `npx playwright install chromium` on a new machine or in CI.

### ADR-005: `verify` gate, `@astrojs/check`, `@types/node` (2026-12-02, phase-01)
**Decision:** `npm run verify` = `astro check && eslint . && vitest run && astro build` (also `typecheck` = `astro check`, `format` / `format:check` via Prettier). Dev dependencies: `@astrojs/check` (required by `astro check`) and `@types/node@^22` (for `process` in config files). ESLint config uses ESLint's own `defineConfig` (`eslint/config`); `tseslint.config()` is deprecated.
**Why:** One command is the Definition of Done in CLAUDE.md §1.2. `@types/node` is pinned to major 22 to match the `engines` floor, so the types never offer Node APIs that the minimum runtime lacks.
**Alternatives considered:** Running `tsc --noEmit` instead of `astro check` (misses `.astro` files); reading `CI` without Node types (needs a `// reason:` escape hatch instead of real types).
**Consequences / porting notes:** `format:check` and `test:e2e` are not part of verify (formatting is enforced by editors/CI later; e2e is slow). A port swaps `astro check` and `astro build` for the target framework's equivalents.
