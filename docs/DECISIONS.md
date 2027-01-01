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

### ADR-006: Core runtime dependencies and Astro config (2026-12-02, phase-01)
**Decision:** Runtime dependencies, as caret ranges locked by `package-lock.json`:
- `three` ^0.187 (+ dev `@types/three`): the vanilla WebGL engine in `src/core/scene` (ADR-001).
- `gsap` ^3.15: timelines for the loader, page transitions and scroll (free for all uses).
- `lenis` ^1.3: smooth scroll, which drives GSAP ScrollTrigger.
- `zod` ^4.6: content and contact schemas, shared by Astro collections and `src/core/contact`.
- `@fontsource/chakra-petch` (display), `@fontsource-variable/inter` (body, one variable file covers every weight) and `@fontsource/jetbrains-mono` (code/HUD): self-hosted fonts, with no third-party font CDN request.
- `@astrojs/vercel` ^12: adapter, so routes can opt into SSR with `prerender = false`.
- `@astrojs/sitemap` ^3.7: sitemap that filters out `/lab`.

`astro.config.mjs` sets `site: 'https://code-hvs.com'`, `output: 'static'` and `adapter: vercel()`.
**Why:** These are the libraries ADR-001 already chose. Self-hosted fonts avoid a render-blocking cross-origin request (LCP budget, Brief §15) and a privacy leak.
**Alternatives considered:** Google Fonts CDN (extra connection, privacy); `@fontsource-variable/jetbrains-mono` (smaller if many weights are needed: revisit in phase 02 when typography tokens fix the weights); `@astrojs/node` (not our host).
**Consequences / porting notes:** `npm audit` reports high-severity advisories in `path-to-regexp` and `tar`, both pulled in only by `@astrojs/vercel`'s build-time tooling (`@vercel/routing-utils`, file tracing). They don't ship to the browser. The only offered "fix" downgrades the adapter to v8, so it was not applied. Re-audit in phase 11 (deploy). `astro preview` works with this adapter, so Playwright still tests the production build. Fonts, three, gsap, lenis and zod are framework-neutral and port unchanged.

### ADR-007: Two-level design tokens and values the brief left open (2026-12-02, phase-02)
**Decision:** Seven token files in `src/design/tokens/` (color, typography, spacing, radius, motion, z, shadow), each `{ primitive, semantic }`. `primitive` holds raw values and is **never emitted** as CSS; `semantic` is `{ group: { key: value } }` and emits `--<group>-<key>`. Semantic values are literals or `{file.path}` references into any file's primitives, validated by zod in `scripts/tokens.schema.ts` (shape, kebab-case names, references resolve, no duplicate CSS var across files).
Values the brief does not pin, chosen here:
- **Type scale:** fluid `clamp()` from 16px × 1.2 at 360px to 18px × 1.25 at 1440px (Utopia-style); `xs`/`sm` floored at 12/14px for legibility. Weights 400/500/600/700, leading display 1.1 / snug 1.3 / body 1.5, tracking tight/normal/wide/wider.
- **Spacing in rem** (`--space-1` = 0.25rem = 4px at default size) so spacing follows the user's font-size setting; plus `--space-section`, `--space-gutter` (fluid) and `--size-container` (75rem), `--size-prose` (68ch).
- **Radius:** `--radius-none`, `--radius-pill` (9999px), `--radius-chamfer` (12px corner cut for HUD clip-paths).
- **Extra colour roles:** `--color-on-accent` and `--color-on-danger` (dark text: white on magenta/rose fails AA), `--color-primary-soft` (HUD inner tint), `--color-scrim` (modal backdrop).
- **Extra z layers:** `--z-toast` 600 and `--z-tooltip` 700 (above overlay/modal, below loader).
- **Shadows:** `--glow-primary-tight` (pressed state), `--glow-danger`, elevation `--shadow-sm|md|lg`. Ease `--ease-linear` added.
**Why:** Primitive/semantic separation lets a palette tweak happen in one place while components only ever see roles. Not emitting primitives stops components from hard-wiring a raw shade.
**Alternatives considered:** Style Dictionary / Tokens Studio format (a dependency and a heavier format for ~100 tokens); flat single-level JSON (no palette/role separation).
**Consequences / porting notes:** Token JSON and the generated CSS/TS are framework-neutral; a port reuses them unchanged.

### ADR-008: Font subsets, global CSS entry and an early BaseLayout (2026-12-02, phase-02)
**Decision:** `src/design/styles/fonts.css` imports only Chakra Petch 600/700 (latin), Inter Variable `wght.css` (all scripts declared, but `unicode-range` means only latin downloads) and JetBrains Mono 400/500 (latin). `src/design/styles/index.css` is the single global entry (tokens → fonts → reset → global → utilities). A minimal `src/ui/layout/BaseLayout.astro` exists from phase 02 so `/lab/ui` and the placeholder `/` get the global styles; it preloads `chakra-petch-latin-700-normal.woff2` via a Vite `?url` import (same hashed asset the CSS references).
**Why:** Smallest font payload that covers the typography tokens; `font-display: swap` (fontsource default) avoids FOIT. One CSS entry keeps the cascade order explicit.
**Alternatives considered:** `@fontsource-variable/jetbrains-mono` (one file for all weights, larger than two static latin files for two weights); latin-ext subsets (not needed for current content; add if names with diacritics appear).
**Consequences / porting notes:** Phase 04 extends BaseLayout (nav, loader, transitions) rather than replacing it. A port imports `index.css` from its root layout.

### ADR-009: Component customization mechanics (2026-12-02, phase-02)
**Decision:** Components expose **component tokens** (`--btn-*`, `--link-*`, `--t-*`, …) that default to semantic tokens; variants reassign them via `data-variant`/`data-size`; instances override via the `tokens` prop (rendered inline as `--btn-bg: var(--color-accent)` by `src/ui/lib/tokenStyle.ts`, which resolves token names against the generated set and warns in dev on unknown names) or `style`. A bare `bg` override on Button also picks `on-<bg>` text and `glow-<bg>` when those tokens exist. `behaviors` merge with component defaults (Button: ripple; `hud`: ripple + scramble); a `-name` entry removes a default (`src/ui/lib/behaviorAttrs.ts`). Unavailable controls use `aria-disabled`/`aria-busy` (still focusable); one capture-phase guard in `src/core/ui/disabledGuard.ts` blocks their click/Enter/Space. The HUD chamfer is drawn by two clipped pseudo-layers so focus outlines and glows (drop-shadow) are not clipped. New tokens: `--glow-primary-inset`, `--color-on-success` (contrast 10.42). Button hover defaults to `color-mix()` of `--btn-bg` toward `--color-text`, so an instance colour override gets a matching hover without extra props. Icons are original glyphs; `github`/`linkedin` are a branch glyph and a profile-card glyph rather than brand logos (CLAUDE.md §2); the owner confirmed on 2026-12-02 to keep these generic glyphs.
**Why:** Brief §6 three-level model with one mechanism (custom properties) at every level; ports need only re-implement the thin prop→attribute mapping.
**Alternatives considered:** Class-name variants (`.btn--ghost`; harder to override per instance), CSS-in-JS (framework lock-in), native `disabled` (removes the control from tab order, hiding it from keyboard users).
**Consequences / porting notes:** `color-mix()` needs 2023+ browsers (all targets in Brief §15). A port keeps every `.css` file and `src/ui/lib/*.ts` logic; only the `.astro` markup is rewritten.

### ADR-010: Content schemas live in core; collection config at `src/content.config.ts` (2026-12-02, phase-03)
**Decision:** All content schemas are zod schemas in `src/core/content/` (`types.ts` for projects, experience and skills; `siteTypes.ts` for site data; `primitives.ts` for shared pieces). `src/content.config.ts` only wraps them in Astro collections (`projects` = Markdown via the glob loader, `experience` and `skills` = JSON). Site data files (`profile`, `socials`, `achievements`, `education`, `nav`, `flags`) are single JSON objects, so they are not collections: the UI adapter imports them and parses them with the same core schemas. Shape choices the brief left open:
- **Location:** the phase prompt names `src/content/config.ts`, but Astro 7 throws `LegacyContentConfigError` for that path. `src/content.config.ts` is the supported path and keeps `src/content/` data-only.
- **Periods** are `{ start: "YYYY-MM", end?: "YYYY-MM" | "present" }`, matching the resume's month precision.
- **`category`** is an enum of the §2 tags (`embedded, hardware, pcb, perception, robotics, data, python, web, ai, agentic`) so typos fail validation; the `/projects` filter uses the subset `PROJECT_FILTERS` = embedded, data, web, ai (§10).
- **`sceneProp`** is an enum of prop ids for the §4 props: `orion-ev, lidar-scanner, pcb-tower, can-stream, battery-tower, billboard, workstation, trophy, singularity`. **Phase 06 must build props under these ids.**
- **Metrics** (`{ value, label, headline? }`) can sit on projects, roles and achievements; `headline: 1–3` places one in the hero stats (§9), so those stats come from data, not hard-coded copy.
- **Socials** are a `type: link | email` union; the email entry has no address and resolves to `profile.email`, so the address is stored once (§2).
- **Flags** schema is strict over the five §12 flags, so an unknown or missing flag fails.
- Added beyond §14: `profile.tagline` (§9 value prop), `profile.resume`, `links.site`, `experience.location?`, `experience.metrics`, `skills.groups[].note`.
**Why:** Schemas in core survive a framework port (§16) and can be unit-tested without Astro.
**Alternatives considered:** Enabling Astro's legacy-collections compatibility to keep `src/content/config.ts` (deprecated path, likely removed later); a `file()`-loader `site` collection (needs one schema for six differently shaped files).
**Consequences / porting notes:** A port re-uses `src/core/content/**` and the JSON/Markdown unchanged and rewrites only `src/content.config.ts` + `src/ui/lib/content.ts`.

### ADR-011: `yaml` as a dev dependency for content tests (2026-12-02, phase-03)
**Decision:** Add `yaml` ^2.9.1 (devDependency) so Vitest can parse project front matter in `tests/unit/helpers/content.ts`. It was already installed transitively (by `@astrojs/check`) at the same version; declaring it makes the dependency explicit.
**Why:** Content integrity tests (schema, referential integrity, selectors on real data) must read the same Markdown the site builds from, without the Astro runtime (`astro:content` is not available in Vitest).
**Alternatives considered:** `gray-matter` (pulls `js-yaml` plus extra packages); relying on the transitive copy (breaks silently if `@astrojs/check` drops it); a hand-written front-matter parser (YAML flow syntax makes that fragile).
**Consequences / porting notes:** Test-only; nothing ships to the browser. A port keeps the helper unchanged.

### ADR-012: Motion presets, smooth scroll and the persisted shell (2026-12-02, phase-04)
**Decision:**
- Every GSAP preset in `src/core/motion` returns a `MotionHandle` `{ finished: Promise<void>, kill() }`. `finished` always resolves (also when killed), and `kill()` leaves elements in a safe state: content visible, overlay and loader hidden. This makes rapid navigation safe: the transition controller kills whatever runs and starts the next motion.
- Token easings are shared with CSS: GSAP `CustomEase` is built from the `cubic-bezier()` strings in `tokens.ts` (`hvsOut`, `hvsInOut`, `hvsSnap`). `CustomEase` ships inside the `gsap` package, so no new dependency.
- Lenis runs on the GSAP ticker and calls `ScrollTrigger.update` on scroll. It is not created under reduced motion or without a fine pointer, and it destroys itself if reduced motion turns on mid-session. Lenis `anchors` is **off**: Astro's router already jumps natively to same-page `#hash` links, and both handling the click fought each other. In-page links that should glide use the new `scrollTo` behavior, which handles the click itself.
- `html` runtime classes (`js`, Lenis state) are copied onto the incoming document in `astro:before-swap`, because the swap replaces `<html>` attributes with the new page's `class="no-js"`.
- The header (with Nav) is persisted. The nav glass is a `::before` layer, and the header is only translated (hidden) while the menu is closed. `backdrop-filter` or `transform` on the header itself would become the containing block of the fixed full-screen menu.
**Why:** Brief §8 requires that no view breaks during or after an animation; a uniform handle makes that a property of every preset rather than of each call site.
**Alternatives considered:** Astro `transition:animate` custom animations only (CSS view transitions; no fallback control or kill semantics across rapid navigations); Lenis `anchors: true` with `data-astro-reload` on hash links (breaks the persisted shell).
**Consequences / porting notes:** Everything except `src/ui/lib/shell.ts` (event wiring) is framework-free and ports unchanged.

### ADR-013: Scene contract additions, `gyro` flag and camera-rig choices (2026-12-03, phase-05)
**Decision:**
- **Scene API (`src/core/scene/api.ts` + `types.ts`):** Brief §7.1's `createScene(canvas, { theme, quality, reducedMotion })` is kept and extended: options `waypoint`, `decoderPath`, `flags`, `setCursor`; handle methods `scrubPath`, `getQuality`, `stats`; events `tier`, `contextLost`, `contextRestored` and `disposed` (leak report: GPU geometries/textures still counted after release). `createScene` never throws: unsupported WebGL or tier `off` returns an inert handle and emits `error` on the next microtask. `types.ts` imports nothing from three, so the UI can type against it without pulling three into the initial bundle.
- **`gyro` flag:** added to `FLAG_NAMES` and `flags.json` (default `false`). This changes the phase-03 flags schema (strict over the flag list); call sites updated in the same task: `flags.json`, `src/content/README.md`; `site.test.ts` derives its list from `FLAG_NAMES`.
- **Damping:** the brief's "lerp ≈ 0.06 per frame" becomes `1 − e^(−k·dt)` with `k = −60·ln(0.94) ≈ 3.71/s`, identical to 0.06 at 60 fps and frame-rate independent.
- **`scrubPath`:** position and target each follow a CatmullRom spline parameterised by waypoint index (`getPoint`, not arc-length `getPointAt`), so both pass through a waypoint at the same progress. Under reduced motion it snaps to the nearest waypoint (static camera per waypoint, Brief §7.2).
- **Touch:** drag-to-look listens on `window` passively (the canvas is `pointer-events: none` behind content) and never prevents scrolling; after 3 s without touch a slow Lissajous drift takes over. **Gyro** needs the flag, a coarse pointer and permission requested on the first tap (iOS `requestPermission`); it reads relative to the first orientation sample.
- **Engine loop:** delta is clamped to 1/20 s and is 0 on the first frame after any pause, so a stall never makes the camera or animations jump.
**Why:** the extra events and the never-throw rule let any UI adapter handle fallback without branching on whether a scene exists. The rest is what Brief §7.2 asks for, made deterministic and testable.
**Alternatives considered:** OrbitControls (wrong interaction model: drag-orbit, not mouse-look); arc-length spline sampling (desyncs position and target between waypoints); gyro on by default (permission prompts and motion without consent).
**Consequences / porting notes:** pure maths lives in `cameraMath.ts` (unit-tested without three). A port reuses the whole `src/core/scene` tree.

### ADR-014: Post-processing with three/examples EffectComposer; selective bloom by darkening (2026-12-03, phase-05)
**Decision:** `src/core/scene/postfx.ts` uses `three/examples/jsm/postprocessing` (EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass). Selective bloom follows three's own technique: objects opt in with `markBloom()` (layer 1); a bloom composer renders the scene with every other mesh swapped to an unlit black material (so they still occlude the glow) on a black background, and the main composer adds that texture back. Vignette, film grain and radial chromatic aberration share one final `ShaderPass` after `OutputPass` (display space). Tiers: high = bloom + grain + vignette + CA; medium = the same without CA; low = no composer (the engine renders directly, the renderer tone-maps). Effect strengths live in the theme (`SceneTheme.postfx`). The engine sets `renderer.info.autoReset = false` and resets once per frame so stats cover all passes.
**Why:** no new dependency (CLAUDE.md: prefer none); the passes ship with the three version we already pin, so they stay in sync; the darkening approach keeps occlusion correct, which plain layer-only bloom does not.
**Alternatives considered:** the `postprocessing` library (merges effects into fewer passes and has a native SelectiveBloom, so it is faster at scale, but it is a second dependency to version against three); threshold-only bloom with HDR emissive values (no per-object control; bright non-neon surfaces would glow too).
**Consequences / porting notes:** the darkening pass costs one extra scene render plus a traversal per frame on high/medium. If phase 06 draws many meshes and FPS drops, switch to `postprocessing` (record a new ADR) or render bloom at a lower resolution. Measured on the test scene: 60 fps on all tiers on the dev GPU (headless Chromium, ANGLE D3D11); 28 draw calls with post, 6 without.

### ADR-015: Scene UI adapter, lazy three.js, bundled decoders, boot-loader wiring (2026-12-03, phase-05)
**Decision:**
- **Adapter** `src/ui/lib/scene.ts` (+ `SceneCanvas.astro`): boots once; after first paint (two rAFs + a macrotask) it `import()`s `@core/scene/api`. It creates the `<canvas>` only when the tier is not `off`, inserting it into the persisted root, so it survives every navigation. It calls `setWaypoint(routeToWaypoint(path))` on `astro:before-preparation` (the camera move overlaps the page transition) and again on `astro:page-load`; `setWaypoint` is idempotent for the current destination. Under reduced motion, the cut is hidden by the new opacity-only `fadeCut` preset. `objectClick` → Astro `navigate()`; `objectHover` → a HUD tooltip (a sibling of the canvas root, so it renders above page content) and the cursor's `target` state via `hvs:cursor-target`.
- **Fallback:** a still `/scene-fallback.avif` (22 KB, rendered from the test scene; phase 06 replaces it) plus a "3D off" note for: tier `off` (chosen or detected), no WebGL2, engine import failure, context loss (until restored). It is inserted by script, with a `<noscript>` copy for no-JS visitors. It is never in the initial HTML for JS visitors, so it can't become the LCP element. The CSS gradient backdrop stays underneath all states.
- **Bundle (recorded 2026-12-03):** initial JS on `/` is 10 files, 192.8 KB raw, **73.1 KB gzip** (budget 120 KB) and contains no three.js; enforced by `scene-canvas.spec.ts`. The lazy engine chunk (three + engine + loaders + post) is ~740 KB min / **~200 KB gzip**. `vite.build.chunkSizeWarningLimit` = 800 KB, so only an unexpected chunk warns.
- **Decoders:** three r187's `DRACOLoader`/`KTX2Loader` reference their decoders with `new URL(…, import.meta.url)`, so Vite already emits content-hashed, same-origin copies (fetched only when a compressed asset needs them). The phase-05 T6 copy into `public/decoders/` was redundant and is removed (with its script and drift test); `SceneOptions.decoderPath` remains as an override.
- **Boot loader:** first visits wait for document readiness (weight 1) plus scene progress (weight 4: assets + shader compile). The short repeat-visit loader never waits for the scene; the canvas fades in when ready.
- **e2e:** specs default to the scene off; scene specs opt in (see `tests/e2e/README.md`).
**Why:** Brief §7.1/§15 (three never blocks LCP; persistent canvas), §7.2 (fly during transitions, reduced-motion cross-fade), §8.1 (real loading progress; short repeat version).
**Alternatives considered:** `requestIdleCallback` for the import (can be postponed for seconds while the boot animation runs, delaying the bar); creating the canvas in the HTML (a dead canvas on the `off` tier); importing in `astro:page-load` (runs again on every navigation).
**Consequences / porting notes:** only `scene.ts` and `SceneCanvas.astro` are Astro-specific; a port rewires the same handle calls to its router's events.

### ADR-016: Theme system and scene-contract additions for phase 06 (2026-12-03, phase-06)
**Decision:**
- `SceneTheme` moves to `src/core/scene/themes/types.ts` (still re-exported from `types.ts`, so the UI import path is unchanged) and grows sky, haze, hemisphere light, material palette (`ivory`, `iron`, `brass`, `concrete`, plus token colours `success`, `danger`), `neon` sign colours, skyline windows, singularity, particles and light cones. Every colour is a full `#rrggbb` (a test enforces it) so the tween can blend it.
- Themes: `neonMegacity` (default) and the stub `desertDune`. `setTheme(theme | id, { duration, instant })` now returns `boolean` and blends over 1200 ms (smoothstep) via the pure `lerpTheme` / `createThemeTween` in `themes/index.ts`; reduced motion switches instantly. `SceneOptions.theme` accepts an id too.
- Non-default themes need the `sceneThemeSwitcher` flag (`SceneOptions.flags`, which is now `SceneFlags`: `gyro`, `sceneThemeSwitcher`, `labTeaser`). The Astro adapter passes the flag, forced on in dev builds, and exposes the handle as `window.__hvsScene` in dev only, for console experiments.
- `testTheme.ts` is deleted; the postfx test uses `neonMegacity`.
**Why:** Brief §4: "switching themes is one call", and a second theme must prove it. A plain-object blend needs no three.js and is unit-tested; props only re-read the blended theme.
**Alternatives considered:** GSAP tweening each three.js colour (couples every prop to GSAP and is hard to test); swapping without a blend (the prompt asks for a tween).
**Consequences / porting notes:** `setTheme` callers that relied on `void` are unaffected. A new theme is a new file with the same shape plus an entry in `THEME_IDS` and the registry.

### ADR-017: Hover UX, scene-object mirror and a real-time flight clock (2026-12-03, phase-06)
**Decision:**
- `InteractionOptions` gains an optional `onTarget(object | null)` (the hovered registered object changed) and Enter on the page activates the hovered object exactly like a click, unless focus is on a DOM control. Additive; existing callers are unaffected.
- Hover rim glow lives in `src/core/scene/hoverGlow.ts`: a fresnel shell per plain mesh of the hovered object (shared geometry, one shared material, bloom-marked, capped at 48 shells), created on hover and removed after the fade-out. Instanced meshes, points and invisible hit proxies are skipped.
- The HUD tooltip is placed by the pure `src/core/ui/placeTooltip.ts` (above-right, flips at the edges, clamped inside the viewport) and styled with HudFrame's chamfer.
- `SceneA11yMirror.astro` (after `<main>`) renders `sceneObjects()` from `props/registry.ts` as a "Scene objects" nav: visually hidden until focus is inside, link name = the object's label, `aria-describedby` = its description; the routeless singularity is a button that shows the same toast.
- `CameraRigOptions` gains an optional `now()` clock. Flights are paused GSAP tweens whose progress is set each frame from real time since `flyTo` was called.
**Why:** Brief §7.4 / phase 06 T8. The clock change fixes a real bug found by e2e under load: Lenis sets `gsap.ticker.lagSmoothing(0)`, so after a long main-thread task (scene build) GSAP's global time is stale and a new free-running tween starts "in the past", skipping most of the flight (measured 138 ms instead of 900 ms).
**Alternatives considered:** a selective outline pass (another full-screen pass on every tier); re-enabling lag smoothing (Lenis needs it off for scroll sync); driving flights from the engine's clamped `dt` (a software-rendered device would fly 3× too slowly).
**Consequences / porting notes:** the mirror is the keyboard/screen-reader source of truth for scene objects, so it must stay generated from the registry. The e2e scene specs run under `test.slow()` because headless Chromium renders the full world in software (SwiftShader); boot's main-thread long task (~0.5 s low, ~0.9 s high in SwiftShader) is a T10 item.

### ADR-018: Text-safe waypoint framing and the detail-page dim (2026-12-03, phase-06)
**Decision:**
- `Waypoint` gains two optional fields: `focus` (the world point the shot is about) and `frame` (`'center'`, or per-layout NDC overrides). Additive; waypoints without them behave as before.
- The pure `src/core/scene/framing.ts` (`frameWaypoint`, `framedFov`, `layoutFor`) turns the camera so the focus lands at NDC (0.33, −0.05) on wide screens (text holds the left third) and (0, −0.3) in portrait (text on top), and widens the portrait fov (capped at 75°). The runtime frames every `setWaypoint` / `scrubPath` for the current aspect and re-frames on resize when idle or when the layout flips.
- `routes.ts` exports `isDetailRoute()` (`/projects`, `/experience`, `/skills` and their children). The adapter sets `data-scene-dim` and `data-scene-tier` on the canvas root; `SceneCanvas.astro` fades a `--color-bg` overlay at 70% over the scene, with a `--space-1` backdrop blur only on the medium and high tiers.
**Why:** Brief §7.2 / phase 06 T9: one set of world-space waypoints has to keep the focal prop clear of the DOM text on both a 1440 px desktop and a 390 px phone; hand-tuning a second set per breakpoint would drift.
**Alternatives considered:** per-breakpoint waypoint tables (twice the data, drifts); `camera.setViewOffset` (shifts the projection, which skews the bloom and lensing passes); dimming inside the post stack (would need a uniform per route and still could not blur cheaply on low).
**Consequences / porting notes:** a new waypoint should set `focus`; the framing test checks every shipped focus stays on screen at both sizes. The dim is plain CSS keyed on data attributes, so a port keeps it by setting the same attributes.

### ADR-019: Scene performance pass, asset gate and a rendered fallback poster (2026-12-03, phase-06)
**Decision:**
- `world/mergeStatic.ts` bakes the static primitives of a prop into one mesh per material and render layer (frozen matrix); the workstation (minus its hover-scaled monitor), the EV (inside its bobbing float) and the LiDAR head use it. Scene objects 113 → 62.
- The selective-bloom pass skips surfaces that write no depth (sky, haze, particles, light cones) instead of drawing them black: they occlude nothing.
- Boot: the engine gains a `'compiling'` pause; no frame is drawn until shaders and textures are ready. `PostFx.prepare()` compiles the variants the composer really draws (scene materials into a render target, the bloom pass's black stand-in, every pass material on a FullScreenQuad-shaped quad); `loader.compile` then uploads textures one task at a time. First-frame long task on a real GPU: 387 ms → 68 ms.
- `scripts/optimize-assets.ts` (`npm run assets`, also asserted by a unit test) is an asset gate rather than a converter: all props are procedural, so there is nothing to compress. It enforces the §15 budget, power-of-two textures and meshopt/Draco glTF, and documents the on-demand `npx @gltf-transform/cli optimize … --compress meshopt --texture-compress ktx2` command. No new dependency.
- `scripts/capture-fallback.ts` (dev only) renders the hero waypoint with Playwright and encodes `public/scene-fallback.avif` with sharp. Sharp comes with Astro's image service; it is deliberately not added to `package.json` for a dev script.
- The phase-05 test assets (`test-beacon.glb`, `test-panel.png`) are deleted.
**Why:** Brief §15 / phase 06 T10. Most draw calls came from props built of dozens of primitives, each drawn twice (bloom and main pass). The boot hitch came from `compileAsync` compiling on-screen variants while the post tiers render into targets, so every program was compiled again, synchronously, in the first frame.
**Alternatives considered:** instancing the car and desk parts (they are all different shapes); a bloom pass that reuses the main depth buffer (needs a custom composer); installing gltf-transform as a dependency with no assets to process.
**Consequences / porting notes:** a prop that animates a sub-part must pass it to `mergeStatic`'s `skip` list. Re-run `npm run capture:fallback` when the hero look changes.

### ADR-020: Loader-gated hero motion, additive behavior options (2026-12-03, phase-07)
**Decision:**
- New `src/core/motion/loaderSignal.ts` owns `LOADER_DONE_EVENT` (re-exported from `loaderController`, unchanged name) plus `isLoaderActive()` / `whenLoaderDone(cb)`, so behaviors can wait on the boot loader without importing its GSAP sequence.
- `scramble` gains the trigger `'loader'` (run once the loader has exited, or at once when there is none) and now holds a block target's height while it runs, because random glyphs re-wrap a display heading (CLS).
- `counter` gains `afterLoader` (default false): it watches the viewport only after the loader exits.
- `Stat` gains an optional `countOpts` prop passed to its counter.
**Why:** Brief §8.1/§9: the hero name scrambles in and the stats count up when the loader opens, not behind it.
**Alternatives considered:** a hero-only script (logic in `ui`, breaks the behavior model); listening for the event inside `Hero.astro` and re-initialising behaviors (two code paths).
**Consequences / porting notes:** every change is additive; existing call sites are untouched. A port keeps the same `data-behavior-opts` JSON.

### ADR-021: `scene.highlight(ids)` and DOM → scene highlighting (2026-12-03, phase-07)
**Decision:**
- `SceneHandle` gains `highlight(ids: string | readonly string[] | null)` (also on the inert handle, a no-op). It drives `Interaction.highlight`, which keeps one hover state per object across pointer hover and highlight, and calls each object's own `onHover` plus the rim glow; no tooltip, no cursor, no `objectHover` event. `HoverGlow.setTarget` now accepts several objects (shared 48-shell budget); `InteractionOptions.onTarget` reports the lit list (internal).
- `sceneObjectId(prop, slug)` (props/registry.ts) maps content to scene ids (`billboard-<slug>` for billboards).
- DOM side is a behavior, `sceneHighlight`, that only dispatches `hvs:scene-highlight`; the Astro adapter forwards it to the handle. New `hscroll` behavior (pinned strip, GSAP matchMedia) and a `glitch` `onReveal` option support the featured-projects section. `scrollScene` measures a pinned section by its pin spacer.
**Why:** Phase 07 T3/T5: hovering or focusing a project card (and later a skill chip) lights the matching billboard or prop. Reusing the hover path keeps one look for "this is interactive/related" and needs no new shaders.
**Alternatives considered:** an `outline`/selection post pass (another full-screen pass on every tier); emitting a fake `pointermove` at the prop's screen position (fragile, also triggers tooltip/cursor); calling the scene from the behavior (would make `core/behaviors` depend on the scene handle).
**Consequences / porting notes:** additive to the public API; existing call sites are unchanged. A framework port keeps the event name and forwards it the same way. Props only visible from some waypoints are lit even when off screen (harmless; draw calls rise only while lit).

### ADR-022: Skill chips as toggle buttons: `Tag button`, `sceneHighlight` `related` + `toggle` (2026-12-03, phase-07)
**Decision:** `Tag` gets an additive `button` prop (renders `<button type="button">` with hover, focus-visible, active, pressed and disabled states). `sceneHighlight` gets an additive `related` opt (a selector; matches get `data-related` while the highlight is on) and `toggle` now pins on any click (mouse, tap, Enter/Space), sets `aria-pressed` on a button, and is unpinned when another element takes over. Previously `toggle` acted on touch-only devices and called `preventDefault`; no call site used it.
**Why:** Phase 07 T5: a skill chip lights its projects in the scene and on the featured cards, and must work by keyboard and touch. A pressed state the user can see and a screen reader can hear is clearer than a hover-only effect; one rule for all inputs is simpler to test.
**Alternatives considered:** links to `/skills#…` (the hover/tap would navigate away); a separate `relatedHighlight` behavior (two behaviors fighting over the same events and the page-wide owner).
**Consequences / porting notes:** additive props; existing call sites unchanged. Chips without project evidence stay `<span>` labels. A port keeps `data-related` / `aria-pressed` as the styling hooks.

### ADR-023: `copyText` behavior for the contact email (2026-12-03, phase-07)
**Decision:** a new behavior `copyText` (opts `source`, `done`, `fallback`) copies the source element's text with `navigator.clipboard.writeText`, shows a success toast through `showToast` (polite live region) and sets `data-state="success"` on the button for ~1.8s. When the API is missing or refused it selects the text (`Range` + `Selection`) and says so in a toast. The landing Contact CTA uses it next to a `mailto:` link; the button is hidden without JS.
**Why:** Phase 07 T6 (Brief §9.5): copy-email with an announced toast and a select-text fallback. A behavior keeps it reusable on /contact (phase 08) and framework-free.
**Alternatives considered:** `document.execCommand('copy')` as a second fallback (deprecated, and selecting the text lets the user copy anyway); page script in the section (breaks the behavior model).
**Consequences / porting notes:** additive; registered in `DEFAULT_BEHAVIORS`. A port keeps `data-behavior="copyText"` and the toast region contract. The core layering lint pattern `**/ui/**` also caught `src/core/ui` (framework-free); it now excepts `@core/ui/*`, and imports from `src/ui` (alias or relative) are still errors.

### ADR-024: Measured text contrast over the scene; `Section` `scrim` prop (2026-12-03, phase-07)
**Decision:** landing text contrast is measured against the painted background (screenshot with text made transparent, 5th-percentile ratio per text run; `tests/e2e/helpers/contrast.ts`, spec `landing-contrast.spec.ts`) and enforced with a per-section scrim band: `Section` gains an additive `scrim?: number` (0–100) prop that paints `--color-bg` at that opacity behind the section, fading over the padding. Tuned values: projects 70, experience 80, skills 85, contact 60. The hero's portrait gradient is denser (84% `--color-bg`) and its scroll cue label has a scrim pill.
**Why:** Phase 07 T7: AA over a moving 3D scene cannot be proven from token pairs; the poster and the live scene both have bright regions (lit windows, light streaks).
**Alternatives considered:** one global scrim (over-darkens sections that need little); per-element text backgrounds (busy, and still unmeasured); axe-core (does not see canvas pixels and would add a dependency); text-shadow halos (do not reliably meet a ratio).
**Consequences / porting notes:** additive prop; sections without `scrim` are unchanged. A port keeps the spec (it only reads the DOM and pixels). Scene lighting or layout changes need a re-run; the spec fails if any run drops below AA.

### ADR-025: Loader cap from navigation start; metric-matched Inter fallback (2026-12-03, phase-07)
**Decision:**
- The boot loader's 6s maximum now counts from navigation start (`performance.now()`), not from when its module runs. `runLoader` gets an optional `elapsedMs`; if the cap has passed it removes the loader at once and signals done. An inline timer in `BaseLayout` adds `loader-late` to `<html>` at 6s; CSS hides a loader that has not been started by then. `loaderSignal.introSkipped()` tells the hero scramble (`trigger: 'loader'`) and stat counters (`afterLoader`) not to replay over text that was already readable.
- `--font-body` gains `'Inter Fallback'`: a local Arial face with Inter's metrics (`size-adjust`, ascent/descent overrides) in `fonts.css`.
**Why:** Phase 07 T8 QA. On Slow 3G the module arrived at about 12s and then ran a fresh 6s loader, so a blank loader covered already-painted text for 12–18s; now text is uncovered at 6s and the scene follows at about 20s (`landing-network.spec.ts`). The Inter swap re-wrapped the hero value line on mobile (CLS 0.016, Lighthouse); with the fallback CLS is 0.
**Alternatives considered:** a shorter CSS failsafe (cannot see navigation start, and would cut normal intros); inlining the loader module (bigger HTML on every page); `font-display: optional` (would often show the fallback on first visits).
**Consequences / porting notes:** additive (`elapsedMs`, `LOADER_LATE_CLASS`, `introSkipped`); the `--font-body` value changed but not its name. A port keeps the inline timer in the document head and the fallback `@font-face`.

### ADR-026: `/projects` filter: `filterGrid` behavior with GSAP Flip; shared `ProjectCard` (2026-12-04, phase-08)
**Decision:**
- A new behavior `filterGrid` (opt `param`, default `c`) drives the /projects area filter. The buttons are ghost `Button`s with `aria-pressed`, and the choice is mirrored in `?c=<id>` with `replaceState`, so a deep link restores it. An unknown id shows an empty state with a reset that refocuses "All". A polite status line says what is shown. Layout changes animate with GSAP `Flip` (already part of the `gsap` package, so no new dependency); with reduced motion the items just swap. Without JS every project is rendered and the bar is hidden.
- `getFilterCategories(projects)` in `core/content/selectors` returns the areas in use, with counts, in `PROJECT_FILTERS` order.
- `ProjectCard.astro` (additive) is now the one project card, used by both the landing strip and the grid. FeaturedProjects keeps its behaviors and data attributes; only the card class names changed (`.pcard__*`, and the landing e2e was updated).
- `.btn[aria-pressed='true']` is a pressed style for every Button variant (additive).
**Why:** Phase 08 T1 (Brief §10): a shareable, keyboard-usable filter whose motion explains the change instead of a hard cut.
**Alternatives considered:** CSS-only `:has()` filtering with radio inputs (no URL sync, and hard to announce); one page per category (more routes for five projects); hand-rolled FLIP (Flip already ships with gsap).
**Consequences / porting notes:** additive; registered in `DEFAULT_BEHAVIORS`. A port keeps the `data-filter*` hooks and the `?c=` contract. The deep-link filter applies once JS runs, so all items show briefly before it does; we accept that.

### ADR-027: Project write-ups: Sätteri plugins for owner TODOs and pre-rendered Mermaid (2026-12-04, phase-08)
**Decision:**
- Astro 7 renders Markdown with Sätteri, which has its own visitor plugin API (remark plugins would need `@astrojs/markdown-remark`). `astro.config.mjs` sets `markdown.processor: satteri({ mdastPlugins })` with two thin adapters in `src/ui/lib/markdownPlugins.ts`. The decisions live in framework-free `src/core/content/markdown/` (`todoOwner.ts`, `mermaid.ts`).
- `@astrojs/markdown-satteri` (0.4.10, exactly the version Astro already installs) is now a direct dependency, because the config imports it. No new code is installed. The adapter unit test imports `satteri` (a dependency of that package) to run the real processor.
- **`TODO(owner)`:** a paragraph that opens with the marker becomes a highlighted aside under `astro dev`. In build/preview, a run of consecutive markers becomes one "Details coming soon." note, and the questions are not in the HTML.
- **Mermaid:** a ```mermaid fence (optional `title="…"`) is replaced at build time by a committed SVG, `src/content/diagrams/<hash>.svg`, in a `role="img"` figure with a caption and the source as a text equivalent. `npm run diagrams` renders missing SVGs with Mermaid CLI 12.2.0 through `npx` (pinned, not a package dependency) in Playwright's Chromium, themed from the tokens. Dev shows a flagged placeholder for an unrendered diagram; a build fails with the command to run.
- Code blocks use Shiki's `css-variables` theme, mapped to tokens in `Prose.astro`.
**Why:** Phase 08 T2. Diagrams must cost no runtime JS. Rendering during the Vercel build would need a headless browser there (`rehype-mermaid`/`mmdc` both drive Chromium), which is slow and brittle. A hash-keyed cache keeps builds browser-free and a stale diagram fails loudly.
**Alternatives considered:** `@astrojs/markdown-remark` + `rehype-mermaid` (new dependencies plus a browser in CI); client-side Mermaid (~600 KB of JS); hand-drawn SVGs only (loses diagrams-as-text); hiding TODOs with CSS (would still ship the questions).
**Consequences / porting notes:** a port re-wraps the same core helpers for its Markdown pipeline and keeps `src/content/diagrams/`. No project has a diagram yet: `npm run diagrams` has not been run end to end here (the sandbox refused the `npx` download), so the first real diagram should be checked when it is added.

### ADR-028: `/experience`: shared hash scrolling, arrival after transitions, full timeline (2026-12-04, phase-08)
**Decision:**
- New `core/motion/hashScroll.ts` (`hashTarget`, `targetTop`, `focusTarget`, `scrollToTarget`) holds the "scroll below the nav, then focus" logic. The `scrollTo` behavior now uses it, with the same behavior as before.
- **Shell, forward navigation to a URL with a `#hash`:** `after-swap` resets to the top, the page enters as usual, and then it glides (Lenis or native; a jump under reduced motion) to the target and focuses it.
- **Back/forward:** the router's restored position is kept, and focus moves to the target.
- **Fresh deep link:** after `document.fonts.ready`, the page realigns once with no animation and does not move focus.
- New sections: `RoleTimeline` (every bullet, metrics, skills; the existing `drawLine` behavior on a vertical line), `Achievements` (amber HudFrame cards with a softly glowing trophy), `Education`.
- Award cards show only numeric figures, and the year only when the event name doesn't already contain it.
- A `trophy` glyph is added to the icon sprite (original line drawing; additive).
- Every block on the page, the intro included, gets `scrim 90`, measured with the phase 07 contrast method.
**Why:** Phase 08 T3. Scene props deep-link to `/experience#bms` and `#achievements`. A native jump during the overlay wipe would land hidden under the nav or before fonts settled, with no sense of travel.
**Alternatives considered:** CSS `scroll-behavior: smooth` (fights Lenis, and the router jumps anyway); letting the router scroll and only offsetting via `scroll-margin` (correct position, but an abrupt cut, and wrong when fonts reflow).
**Consequences / porting notes:** additive. A port calls `scrollToTarget` after its own enter transition. The landing timeline is unchanged.

### ADR-029: `/skills`: resolved evidence links and a build-time constellation map (2026-12-04, phase-08)
**Decision:**
- `core/content/skillGraph.ts`: `getSkillGroups` resolves each skill's `usedIn` to public projects (`/projects/<slug>`) and roles (`/experience#<anchor>`), dropping unlisted and lab refs. `layoutSkillGraph` lays out a deterministic two-column graph: skills with evidence on the left, their projects/roles on the right ordered by barycenter (fewer crossings), S-curve edges, and a neighbour map.
- `SkillConstellation.astro` draws it as SVG at build time, behind a "Constellation view" toggle (`aria-expanded`, hidden without JS). The SVG is decorative (`aria-hidden`); the list is the equivalent. The new `constellation` behavior toggles the map and traces a node's neighbours on pointer hover, or when a list entry (its "used in" link) has focus, which is the keyboard route.
- The map panel is `data-scene-block`, so the 3D scene behind doesn't show its tooltip or cursor while tracing. On narrow screens the map keeps a readable 48rem width in a focusable sideways scroller (the reset's `svg { max-width: 100% }` is overridden there).
- Role links use the text colour with an accent underline: accent text is 5.5:1 on black but fell below 4.5:1 through the scrim over the lit workstation (measured).
**Why:** Phase 08 T4 (Brief §10): "used in" links plus an optional, lightweight constellation with no new dependency.
**Alternatives considered:** force-directed or radial layouts (needs a solver or a dependency; labels collide, and the result is not stable between builds); a canvas map (needs a separate accessible layer, and pixels instead of crisp text); a focusable SVG (duplicates the list for screen readers).
**Consequences / porting notes:** additive; registered in `DEFAULT_BEHAVIORS`. A port reuses `skillGraph.ts` unchanged and redraws the SVG from its output.

### ADR-030: Contact core: zod schema with bot signals, fetch-based Resend, in-memory sliding-window limit (2026-12-05, phase-08)
**Decision:**
- `core/contact/schema.ts` validates on both client and server: name 2–80 characters on one line (it goes into an email header), email ≤ 254, subject from a fixed list, message 20–4000 (all trimmed), honeypot `website` empty, `elapsedMs ≥ 3000`. `parseContact` separates **bot** signals (honeypot filled or the form sent too fast; the API answers with a quiet success) from **invalid** input (the first message per field, written for people). `validateField` drives inline errors.
- `ContactProvider` interface. `resend.ts` calls the REST API with `fetch` (no SDK), with an 8s timeout. It maps 429/5xx to `unavailable`, other 4xx to `rejected`, and throws to `network`. The key appears only in the `Authorization` header.
- `chooseProvider`: Resend when `RESEND_API_KEY` and `CONTACT_TO_EMAIL` are set (sender from `CONTACT_FROM_EMAIL`, default Resend's test sender). Otherwise the `console` provider in dev, or `unavailable` in production (→ 503 with a mailto hint in T6). The owner has no key yet (2026-12-04).
- `rateLimit.ts`: an in-memory sliding-window log per key, 5 per 10 minutes for the contact route. Denied attempts don't extend the lockout. Keys are bounded (the least recently seen is dropped).
**Why:** Phase 08 T5 (Brief §11). This keeps the form spam-resistant with no new dependency and a single seam for the provider.
**Alternatives considered:** the `resend` SDK (a dependency for one POST); a fixed-window counter (allows 2× bursts at window edges); Vercel KV / Upstash now (needs an account and a store before there is any traffic).
**Consequences / porting notes:** the in-memory limiter is per function instance and resets on cold starts. That blunts bursts from one client but not a distributed flood. To harden it, implement the same `check(key)` over Upstash Redis (sorted set per IP: `ZREMRANGEBYSCORE` + `ZCARD` + `ZADD` in one pipeline) and pick it in the route when its env vars exist.

### ADR-031: `/api/contact` route, `/contact` form, and serving the Vercel build locally (2026-12-05, phase-08)
**Decision:**
- `core/contact/handler.ts` holds the endpoint logic, framework-free: rate limit (429 + `Retry-After`) → read the JSON body (400) → `parseContact` (bot → quiet 200, nothing sent; invalid → 422 with field messages) → no provider (503 `unavailable`) → send (a provider `rejected` → 500 `send_failed`, anything else → 503). Every error is typed JSON with a `mailto:` for the owner's address. Logs carry no message content and no configuration. `src/pages/api/contact.ts` (`prerender = false`) only gathers the body, `clientAddress` and env, and writes the answer with `Cache-Control: no-store`.
- Env goes through an `astro:env` schema (four optional server secrets: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `CONTACT_PROVIDER`) read with `getSecret`, so nothing reaches the client bundle. `CONTACT_PROVIDER=console` forces the console provider. It exists for the e2e run against the production build and must never be set on Vercel.
- The form is a `contactForm` behavior (blur-then-change validation with the server's `validateField`, JSON post with `elapsedMs`, button `aria-busy` → `data-state`, `role=status` line, server field errors mapped back, prefilled mailto on any failure) over `ContactForm.astro`. `core/contact/client.ts` holds the DOM-free parts (send, wording, mailto). The API needs the script, so without JS the form is hidden and a mailto is shown. The honeypot is clipped (`visually-hidden`, `aria-hidden`, `tabindex=-1`), not `display:none`.
- `npm run preview` is now `scripts/serve-build.ts`: `astro preview` refuses to run with the Vercel adapter once any route is on demand. The script serves `.vercel/output` (the `config.json` routes, `static/`, and the bundled function's `fetch` handler) and passes an incoming `x-forwarded-for` through, so e2e tests can act as distinct clients for the rate limit.
**Why:** Phase 08 T6 (Brief §11). The route stays a thin adapter (portability, CLAUDE.md §3), and e2e runs the same output Vercel deploys.
**Alternatives considered:** `vercel dev` (needs the CLI and a linked project); `astro dev` for e2e (not the production build); a no-JS form post (the bot signals need the script, and a redirect flow is extra surface for little gain).
**Consequences / porting notes:** serve-build is local only: it implements just the Build Output API subset this site uses (routes with `src`/`dest`/`status`/`headers`/`continue`, the filesystem handle, one function). If the adapter output grows (middleware, ISR, edge functions), extend it or switch e2e to `vercel dev`.

### ADR-032: SEO: one metadata source, build-time OG cards with Satori + sharp, JSON-LD, public-only sitemap (2026-12-05, phase-08)
**Decision:**
- `core/seo/` is framework-free:
  - `meta.ts`: the title template `%s · Harshvardhan Singh` (home: name · first part of the job title), canonical URLs without a trailing slash, OG image paths, and `sitemapAllows`.
  - `pages.ts`: the single list of page metadata (title, description, OG card copy, image). Each page reads its entry and the OG route renders one card per entry, so they cannot drift.
  - `jsonLd.ts`: a `Person` (sameAs GitHub and LinkedIn) on `/`, and a `CreativeWork` per public project. All of it comes from content; `<` is escaped in the inline script.
  - `ogCard.ts`: the 1200×630 card as a Satori element tree in the HUD style, using token colours.
- **API change:** `BaseLayout`'s `title` is now the page part only (optional; the home page omits it), and `image` defaults to the home card. The head tags moved to `ui/layout/SEO.astro`. Every call site was updated in this task (all pages, 404, lab).
- OG images are a prerendered endpoint, `src/pages/og/[...key].png.ts`, rendered by `ui/lib/og.ts`: Satori lays out the card and turns the text into paths using the site's own fonts (Chakra Petch 700 and JetBrains Mono 400, WOFF from Fontsource). sharp then rasterises the result. Both are **devDependencies** (satori 0.64.3, and sharp pinned to 0.35.6, the copy Astro already installs). They run only during the build; the server function does not bundle satori.
- Sitemap: `sitemapAllows` drops lab, 404, API, OG and non-public projects (read from front matter by `scripts/seo.ts` before collections exist). `serialize` rewrites each URL to its canonical form.
**Why:** Phase 08 T7 (Brief §15): unique per-page metadata, per-project OG images generated at build time, structured data, and no lab pages in the sitemap.
**Alternatives considered:** `@vercel/og` (a wrapper over Satori + resvg-wasm, aimed at edge functions rather than static build output); Satori + `@resvg/resvg-js` (a second native rasteriser when sharp is already installed); capturing the cards with Playwright (needs a browser at build time, and the output is not deterministic); hand-written SVG rasterised by sharp (librsvg uses system fonts, so the cards would differ by machine).
**Consequences / porting notes:**
- Satori supports only a subset of CSS (flexbox; content-box sizing, so the root's width is the canvas minus its padding). Card changes are checked by `tests/unit/core/seo/ogCard.test.ts` and the pixel test in `tests/unit/ui/og.test.ts`.
- On a framework port, only the endpoint and `og.ts` need rewriting; the card tree, metadata and JSON-LD stay as they are.

### ADR-033: Back/forward restores the reader's place with Lenis; engine chunk warning limit (2026-12-05, phase-08)
**Decision:**
- `SmoothScroll.jumpTo` calls `lenis.resize()` before `scrollTo(y, { immediate, force })`. After a route swap the router has already restored the saved position, but Lenis still held the previous page's scroll limit, so syncing it clamped the page. For example, Back from `/contact` to `/experience#bms` landed at y=417 (the contact page's bottom) instead of 1530. `detail-journey.spec.ts` covers back and forward through every detail page.
- `vite.build.chunkSizeWarningLimit` goes from 800 to 900 KB. The phase-05 figure (~740 KB) predates the glTF/KTX2/meshopt loaders added in phase 06, so the lazy engine chunk (~860 KB min, ~230 KB gzip) has triggered the warning since then. It is not initial JS (the initial-JS budget is enforced in `scene-canvas.spec.ts`).
- Playwright runs `workers: '25%'` (8 on the 32-thread dev machine, 1 on a small CI runner). At the default (half the cores), the growing set of scene specs (SwiftShader WebGL in software) starved timers and rAF in other specs. Timing checks then failed at random: the slow-3G cap (8.4s against an 8s bound), the `#bms` glide, and arrival after navigation. Two full runs at 8 workers passed 140/140 in about 3 minutes, as fast as before. Navigation waits in `detail-journey` and `cls` are 15s; the slow-3G bound is 10s (the regression it guards against was 12–18s).
**Why:** Phase 08 T8 QA: back/forward, a clean build log, and a reliable suite.
**Alternatives considered:** dropping the `jumpTo` sync after swaps (Lenis would then ease from its stale position back to the old one); splitting the loaders into their own lazy chunks (worth doing in phase 10's performance pass if the scene's first-frame time needs it, but no change in what is downloaded today, since every scene load needs them).
**Consequences / porting notes:** any code that sets the scroll position natively and then hands it to Lenis must re-measure first; `jumpTo` now does this for every caller.

### ADR-034: Lab auth core: typed HMAC tokens with path scopes, Web Crypto only (2026-12-05, phase-09)
**Decision:**
- `core/lab/auth.ts` signs and verifies two token types with HMAC-SHA256 (`LAB_SECRET`, at least 32 characters, else it throws). The format is `base64url(JSON claims).base64url(MAC)`, and the claims are `{ t, iat, exp, scope }`. `t` is `s` (session) or `i` (invite), so an invite can't be used as a session cookie or the reverse. Sessions last at most 7 days and invites at most 30; both limits are enforced when signing and again when verifying. Up to 60s of clock skew is tolerated for `iat`.
- The MAC is checked with `crypto.subtle.verify` (constant time) **before** anything is parsed. Only the canonical base64url spelling is accepted. After that the claims are still shape-checked (finite times, a non-empty scope of normalised `/lab…` paths).
- **Scope** is a list of path prefixes, matched by whole segments (`scopeAllows`). The owner gets `['/lab']`; an invite gets e.g. `['/lab/projects/foo']`. Scope paths reject `..`, `//`, trailing slashes, query strings and percent-encoding, so a scope can't be widened by path tricks.
- **Password:** SHA-256 of both strings, then a constant-time byte compare. This keeps the length and any matching prefix out of the timing. An unset `LAB_PASSWORD` never matches, and attempts over 1 KB are refused.
- Secrets are passed in by the caller; core never reads env (portability, CLAUDE.md §3).
**Why:** Phase 09 T1 (Brief §12): a private lab on the live site with per-guest share links, with no dependency.
**Alternatives considered:** JWT via `jose` (a dependency, and algorithm agility we don't need); stateful sessions in a store (needs a database, while one owner plus a few guests is fine with stateless tokens); comparing hex strings in place of `subtle.verify` (more code, same guarantee).
**Consequences / porting notes:**
- Stateless means there is no per-token revocation. Rotating `LAB_SECRET` signs out every session and voids every invite; that is the kill switch.
- Keep invites short-lived.

### ADR-035: Lab gate middleware: on-demand lab pages, scope check, safe `next`, fail closed (2026-12-05, phase-09)
**Decision:**
- `src/middleware.ts` (adapter only) applies `core/lab/gate.ts` to `/lab/**`.
  - `/lab/login`, `/lab/invite` and `/lab/logout` are open.
  - Every other lab path needs a `lab_session` that verifies (ADR-034) and whose scope covers the path. Otherwise the response is a 302 to `/lab/login?next=…`.
  - A cookie that fails verification is cleared (`Path=/lab`).
  - Paths with encoded dots or slashes never pass a scope.
- `safeNext` accepts only a same-site path inside `/lab`, after URL normalisation, and never the login, invite or logout paths. It refuses absolute or protocol-relative URLs, backslashes, control characters, and encoded `/`, `\`, `.` or NUL. Anything else becomes `/lab`.
- Every lab response, redirects included, gets `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`. Headers are set in place, because a copied `Response` would drop the cookies Astro attaches.
- All lab pages are `prerender = false`; the static output has no `/lab` files. As a guard, the middleware throws (failing the build) if a lab page is ever prerendered.
- **Fail closed:** without a `LAB_SECRET` of at least 32 characters, every lab path answers 503 and the error is logged. `LAB_PASSWORD` and `LAB_SECRET` are optional `astro:env` server secrets.
- e2e uses test-only secrets (`tests/e2e/lab.ts`) passed to the Playwright web server. Specs that open lab pages opt in with `test.use({ labSession: true })`; by default the suite sees the lab as a stranger does.
**Why:** Phase 09 T2 (Brief §12).
**Alternatives considered:** Vercel's edge middleware or password protection (a paid feature, tied to the platform, and no per-guest scope); gating in each page (easy to forget on a new page; the middleware covers every route by default).
**Consequences / porting notes:**
- **Files in `public/` are served by the CDN before any function runs, so they cannot be gated.** Lab sub-project builds must not live in `public/`; T4 serves them through a gated route.
- An unknown `/lab/...` path gets the static 404 (it reveals nothing).
- The local `serve-build` resolves encoded `..` while serving static files, so `/lab/%2e%2e/projects` shows the public `/projects` page (the e2e asserts that no lab page or header ever answers such paths).

### ADR-036: Lab login, invites and logout: plain form, per-client limit, invite becomes a scoped session, CLI-only minting (2026-12-05, phase-09)
**Decision:**
- `core/lab/access.ts` holds the logic; the routes only read the request and apply the result.
  - `login()` counts every attempt (5 per 15 minutes per client address, `createRateLimiter`), then checks the password (`checkPassword`). It returns one generic message for every wrong try (`Access denied.`), 429 plus `Retry-After` when limited, and 503 when `LAB_PASSWORD` or `LAB_SECRET` is unset (fail closed). Success means an owner session (`['/lab']`, 7 days) and a 303 to `safeNext(next)`.
  - `redeemInvite()` turns a valid invite into a session with the invite's scope that ends when the invite does (never after 7 days), then 303s to the first scope path, so the token leaves the address bar at once. Anything invalid goes to `/lab/login?invite=invalid` with one generic note.
- `/lab/login` is an on-demand Astro page holding a plain HTML form (it works without JS). Astro's built-in `checkOrigin` refuses cross-site form posts (403), which covers login CSRF. The limiter lives in a module (`ui/lab/loginLimiter.ts`), because a page's frontmatter runs on every request.
- `/lab/logout` accepts GET and POST, clears the cookie (`Path=/lab`) and goes to the login page.
- Invites are minted only by `scripts/make-invite.ts` (`npm run invite -- --days 7 --scope /lab/projects/foo`), signed with `LAB_SECRET` from env or `.env.local`. No route can mint one.
- `serve-build` now forwards several `Set-Cookie` headers as several headers (`getSetCookie()`).
**Why:** Phase 09 T3 (Brief §12).
**Alternatives considered:** a JSON API plus client script for login (needs JS, and JSON bodies skip Astro's origin check); counting only failed attempts (the limiter API counts every check; 5 owner logins in 15 minutes is not a real constraint); single-use invites (needs a store; short expiries and secret rotation are the revocation story, ADR-034).
**Consequences / porting notes:**
- The limiter is per function instance (ADR-030's caveat applies): it blunts one client's burst, not a distributed guess. A strong `LAB_PASSWORD` is still the real defence.
- Opening an invite replaces the current session, owner's included.
- In Git Bash, run the CLI with `MSYS_NO_PATHCONV=1` so `/lab/...` arguments are not rewritten as Windows paths. PowerShell needs nothing.

### ADR-037: Lab home, lab project pages, and gated static sub-project builds (2026-12-05, phase-09)
**Decision:**
- `/lab` (on demand) lists lab projects as cards linking to `/lab/projects/<slug>`. It also has tool tiles (`/lab/ui`, `/lab/scene`, `/lab/embed`), placeholder AI/agent slots, a read-only flag panel (`LabFlags`; T5 swaps in resolved flags with their source) and a logout button (POST `/lab/logout`).
- `/lab/projects/[slug]` (on demand) renders only `visibility: lab` projects. Any other slug is a 404 rendered in place: `Astro.rewrite('/404')` cannot reach the prerendered 404 from an on-demand page. It uses no JSON-LD and no pager.
- Additive props: `ProjectHero.back` (default `/projects`), `ProjectCard.href` (default `/projects/<slug>`), and `labProjectHref` in selectors. Existing call sites are unchanged.
- **Static builds:**
  - Builds live in `lab-builds/<name>/` at the repo root, never in `public/` (ADR-035).
  - The gated route `src/pages/lab/builds/[...path].ts` serves them. The file a path means is decided by `core/lab/builds.ts`:
    - plain segments only;
    - a fixed list of content types;
    - the bare path 308s to the trailing-slash form so relative assets resolve.
  - Responses carry `frame-ancestors 'self'` and `nosniff` on top of the lab headers.
  - The files ship inside the Vercel function through `vercel({ includeFiles })` (globbed in `astro.config.mjs`), and are read from `process.cwd()`, which is the function root on Vercel and the repo root locally.
- `LabFrame` embeds a build in an iframe with `sandbox="allow-scripts allow-forms allow-same-origin"`.
- `src/lab/README.md` documents the three mounting modes. `src/lab/_template/` plus `/lab/embed` show modes 1 and 3 running. A new `@lab/*` alias points at `src/lab/`.
**Why:** Phase 09 T4 (Brief §12): drop-in private sub-projects that stay behind the gate, invite-scopable per project.
**Alternatives considered:**
- `public/lab-builds/` (ungated, which rules it out).
- `import.meta.glob(...?url)` assets (emitted to public `/_astro/`, so also ungated).
- Separate deployments per sub-project (no shared gate).
- A strict `sandbox="allow-scripts"` frame. The frame then has an opaque origin, so its requests count as cross-site, the `SameSite=Lax` cookie is not sent, and the gate refuses the build's own assets.
**Consequences / porting notes:**
- `allow-same-origin` means a framed build's script runs as the viewer on this origin. Lab builds must be the owner's own code. The sandbox isolates layout and globals, not trust.
- Sharing a build by invite needs its build path in scope (`/lab/builds/<name>`).
- **Owner to confirm on the first Vercel preview deploy** that `/lab/builds/hello/` serves (the `includeFiles` layout is only verified locally through serve-build).

### ADR-038: Feature flags: flags.json < PUBLIC_FLAG_* < a session-bound lab preview cookie (2026-12-05, phase-09)
**Decision:**
- `src/core/flags.ts` (framework-free) owns the flag names (`FLAG_NAMES`, `FlagName`, `Flags`). `core/content/siteTypes.ts` re-exports them, so existing imports are unchanged. The names moved so browser bundles that read flags don't pull in zod.
- Each flag resolves to `{ on, source }`, in rising precedence:
  - `flags.json` (the defaults);
  - `PUBLIC_FLAG_<SNAKE_NAME>` at build time (`1/true/on/yes` or `0/false/off/no`; anything else is ignored);
  - the `lab_flags` cookie (`aiChat:1,soundFx:0`).
- `ui/lib/flags.ts`:
  - `buildFlags` and `isEnabled(name)` give the build-time value, safe in browser scripts. The scene and its a11y mirror now read through it, so env overrides reach them.
  - `flagsFor(Astro.locals)` gives the per-request value.
- The middleware applies `lab_flags` **only after the session verifies** and sets `locals.flags`. Without a valid session the cookie is never read.
- `BaseLayout` writes `<html data-flags="…">` (the flags that are on) for CSS and scripts. T6 mounts the AI terminal from the same reader.
- The lab panel (`LabFlags`) posts to `POST /lab/flags`. That route sits behind the gate, so only a session scoped to all of `/lab` reaches it, and Astro's `checkOrigin` refuses cross-site posts.
  - Actions are `on`, `off` and `reset`.
  - The cookie is httpOnly, Secure, Lax, `Path=/lab`, and lives no longer than the session.
  - Logout clears it.
**Why:** Phase 09 T5 (Brief §12): preview a flagged feature on production without changing it for visitors.
**Alternatives considered:**
- A client-readable cookie applied on public pages. It can't be tied to a verified session (the session cookie is httpOnly and Path=/lab), so anyone could flip it.
- Rendering public pages per request (loses static hosting).
- A flags service such as LaunchDarkly or Vercel Flags (a dependency and an account, for six booleans).
**Consequences / porting notes:**
- Lab previews show only on pages rendered per request, which today means `/lab/**`. Public pages always use the build flags. T6 previews the AI terminal on lab pages.
- A scoped guest can't reach `/lab/flags`. A hand-made `lab_flags` cookie would still apply on the lab pages the guest can open, which only changes what that guest sees.
- A flag added to `FLAG_NAMES` must also go in `flags.json`; a unit test checks they match. Its env key derives from the name.

### ADR-039: "Ask my portfolio" terminal: a mock streaming client behind `aiChat`, with no JS when the flag is off (2026-12-05, phase-09)
**Decision:**
- `core/ai` (framework-free) holds four pieces:
  - The `ChatClient` contract: `send(messages, { signal }) → AsyncIterable<string>`. Aborting ends the stream quietly.
  - `createMockChatClient`, which streams a canned reply token by token (24 ms; 0 with reduced motion). The reply says the live assistant isn't online yet and **only points to pages** whose keywords match the question. It never states facts about the owner, so nothing can be invented.
  - `buildChatRoutes(projects)`, which builds those page pointers from content: public projects plus the four site sections.
  - `createChatController` (history, one stream at a time, stop, clear, a short error if the client fails) and `linkify` (standalone `/path` tokens become links).
- `AiTerminal.astro` renders a floating HUD launcher plus a non-modal panel (`role="dialog"`).
  - Open it with the button or `/` (ignored while typing in a field). Escape or × closes it and returns focus to the launcher.
  - The log is `role="log"` with `aria-busy` set while a reply streams, so a screen reader reads the finished reply once instead of every token.
  - Below 40rem it becomes a full-screen sheet.
  - It uses `transition:persist`, so a conversation survives view transitions between pages that render it.
  - It is rendered as DOM nodes only: text and `<a>` elements, never `innerHTML`.
- **Zero cost when off:** `BaseLayout` renders `<AiTerminal />` only when `flagsFor(Astro.locals).isEnabled('aiChat')`. Astro emits a component's script only where the component renders, so a flag-off page has no terminal markup and no terminal JS (the e2e checks every loaded script). When on, the page ships a small adapter (`ui/lib/aiTerminal.ts`), and the chat code is `import()`ed on first open.
- New token: `z.widget` (400), between the nav and the overlay.
**Why:** Phase 09 T6 (Brief §13): the slot and the interface now, the backend later.
**Alternatives considered:** a framework island (a dependency); `<dialog>`/Modal (modal, and it would trap focus away from the page while chatting); streaming into an `aria-live` region (announces every token).
**Consequences / porting notes:**
- The build flag is off, so visitors see nothing. The owner previews it on `/lab` pages through the flag panel (ADR-038).
- Turning it on for everyone means `PUBLIC_FLAG_AI_CHAT=true` plus a rebuild. Do that only once a real client exists, or the public would get canned replies.
- A real client must keep citations as plain `/path` text, or `linkify` must learn its format.

### ADR-040: Agent and ML demo slots: a schema-checked mock run and an inference contract with a mock model (2026-12-05, phase-09)
**Decision:**
- **`/lab/agents`** renders `src/lab/agents/sample-run.json` through `core/ai/agentRun.ts`, a zod schema.
  - Steps are `plan`, `tool`, `observation` or `answer`; a tool step names its tool, and a run must end with an answer. A `mock: true` run is labelled "Mock data".
  - The mock run is about the lab itself (its routes and tool descriptions), so it states nothing about the owner.
  - `AgentTimeline` draws a vertical rail with a coloured node per step kind. Each step is a native `<details>` (expands without JS) showing its offset and duration. Steps reveal one after another through the `reveal` behavior.
  - The kind filter reuses the `filterGrid` behavior (`?kind=`, live status, Flip animation). It gained additive `noun` / `nouns` opts (default `project` / `projects`), so the status says "steps".
- **`/lab/ml`** shows the contract in `core/ai/inference.ts`: `load(modelUrl)` → `{ predict(input), dispose(), mock }`.
  - The only model is `mock:lap-time`: a hand-written formula (base pace, time per corner, tyre factor, derating below 30 % charge), labelled mock everywhere. Any other URL is refused.
  - `LapPredictor` is a plain form validated by `validateLapInput`; errors use FormField's `aria-invalid` and error line. The model is `import()`ed on first submit, and the result appears in a polite `<output>` that reserves its height.
- The lab home's Agents and ML tiles now link to these pages. The AI-terminal tile shows the live `aiChat` state.
**Why:** Phase 09 T7 (Brief §13): slots and interfaces now, real runs and models later.
**Alternatives considered:**
- Installing `onnxruntime-web` with a tiny model. That adds a dependency plus ~10 MB of WASM for a placeholder, and the brief says not yet.
- A bespoke filter script, which would duplicate `filterGrid`.
- An animation library for the timeline (`reveal` is enough).
**Consequences / porting notes:**
- A real runtime is one change in `load()`: dynamic-import `onnxruntime-web`, create a session from the URL, and map inputs to tensors. The UI and the contract stay as they are. Add the dependency (with a DECISIONS entry) only then.
- A recorded real run must pass `agentRunSchema` (see docs/FUTURE_AI.md, T8).

### ADR-041: Lab security review: threat model checked, casing variants of lab paths answer 404 (2026-12-05, phase-09)
**Decision:**
- Phase 09 T9 walked the threat model from the phase preflight. Every mitigation is backed by a test or a recorded manual check (the checklist is in PROGRESS → Phase 09 exit report).
- **One hardening:** `isLabPathVariant` in `core/lab/gate.ts`. The middleware answers `/LAB/ui`, `/Lab` and other casing variants of a lab path with a 404 (with the lab headers), even when the request carries a session.
  - Astro's routes are case-sensitive, so today these 404 anyway.
  - But Vercel's route `src` matching may ignore case, and a future host or adapter could route `/LAB/ui` to the `/lab/ui` page while the middleware (which compares exact case) treats it as public. The 404 closes that.
- **Manual probe** (production build, test secrets only): the render function's handler and the local server were given casing, percent-encoding (`/%6Cab/ui`), double-slash, dot-segment, `;` and NUL variants.
  - Every variant was a 404, or the gated 302 to `/lab/login?next=%2Flab%2F…`.
  - None rendered lab content.
- **Accepted risk:** `LabFrame` uses `sandbox="allow-scripts allow-forms allow-same-origin"`, which lets a framed build reach its parent page. That is acceptable only because builds are owner-written files in this repo (`lab-builds/`), never third-party uploads (ADR-037). A build from anyone else needs its own origin.
**Why:** Phase 09 T9 (Brief §12): the lab must stay private on the live site.
**Alternatives considered:**
- Making `isLabPath` case-insensitive and gating variants like real lab paths. Variants would then redirect to login, and an owner session would bounce, because scopes compare exact case. A 404 is simpler and reveals nothing.
- Lower-casing the URL in middleware and rewriting. That changes public URLs too.
**Consequences / porting notes:**
- Any port must keep three properties: lab pages are rendered per request (never static), the gate runs before every lab route, and the gate compares paths the same way the router does (or 404s the difference).
- Re-run the probe matrix (`lab-gate.spec` "security review") after an adapter or host change.

### ADR-042: Automated accessibility gate with `@axe-core/playwright` (2026-12-05, phase-10)
**Decision:**
- Add `@axe-core/playwright` (dev dependency, 4.14.x). `tests/e2e/a11y.spec.ts` runs axe with the WCAG 2.0/2.1 A + AA rule tags over every public route (incl. an unlisted-style second project page, `/lab/login` and the 404) and over the states a visitor can reach: mobile menu open at 360px, contact form showing errors, the `/projects` empty state, the skills constellation open, `/` with the 3D scene on, the lab modal and the AI terminal with `aiChat` previewed.
- **Serious and critical** violations fail the test, with the rule, help text and selectors in the message. Minor and moderate ones become test annotations (visible in reports, not blocking).
- A self-check test plants an unlabelled image and expects `image-alt`, so a silently broken gate (wrong tags, empty scan) fails loudly.
- WCAG 1.4.10 reflow (400% zoom at 1280 px = 320×256 CSS px) joins `responsive.spec`'s size matrix.
**Why:** Phase 10 T2 / Brief §15: WCAG 2.1 AA needs a repeatable check, not one-off Lighthouse runs (Lighthouse's a11y audit is a subset of axe and does not cover interactive states).
**Alternatives considered:**
- Lighthouse accessibility only: same engine, fewer rules, page-load state only.
- `axe-core` injected by hand (`page.addScriptTag`): works, but re-implements the builder (tags, include/exclude, result typing) that the official wrapper already ships.
- `pa11y`: another browser driver and config next to Playwright for the same engine.
**Consequences / porting notes:**
- Any new route or interactive state should get a line in `a11y.spec.ts`.
- axe cannot judge text over the WebGL canvas (it reports those as "incomplete"); the measured-contrast specs (`*-contrast`, ADR-024) remain the check for text over the scene.

### ADR-043: Lighthouse CI budgets; the world builds in chunks; `off` visitors never fetch three.js (2026-12-06, phase-10)
**Decision:**
- Add `@lhci/cli` (dev dependency, 0.16.x). `lighthouserc.cjs` (mobile: Lighthouse defaults, Moto G emulation, slow 4G, 4× CPU, simulated throttling) and `lighthouserc.desktop.cjs` (desktop preset) score `/`, `/projects`, `/projects/six-layer-ecu` and `/contact`, 3 runs each, on the production build served by `scripts/serve-build.ts`. `npm run lhci` builds and runs both; reports go to `.lighthouseci/` (git-ignored).
- **Assertions (Brief §15), median run, errors:** performance ≥ 0.85, accessibility ≥ 0.95, best practices ≥ 0.95, SEO = 1, LCP ≤ 2500 ms, CLS ≤ 0.05, no console errors. **Warning:** TBT ≤ 300 ms, the lab proxy for INP (INP needs real input; Lighthouse navigation runs cannot measure it).
- **Chrome:** `CHROME_PATH` if set, else Playwright's `chrome-headless-shell` (already installed for e2e). chrome-launcher cannot spawn Playwright's full Chromium in this Windows sandbox ("spawn UNKNOWN"); the headless shell works everywhere, so local and CI scores use the same engine.
- **Fix 1, chunked world build:** `createWorld` now builds its 20 parts through `runChunked` (`src/core/utils/chunked.ts`: run steps in order, `scheduler.yield()` or a 0 ms task once 40 ms are spent, stop if disposed). `World.built` resolves when every part exists; the runtime awaits it before `loader.settled()` (parts register assets as they are built). Frames stay paused until compile, as before. Measured on `/` (mobile, 4× CPU): one 370–430 ms mount task → ~185 ms (three.js module evaluation) + 50–110 ms chunks; LHCI mobile TBT 657 → 342 ms, performance 81 → 90.
- **Fix 2, tier before import:** the UI adapter resolves the tier with the same three-free functions as the runtime (`resolveTier`, `readBrowserOverride`, `readSignals`) before `import('@core/scene/api')`. `off` (no WebGL2, `?quality=off`, saved preference) goes straight to the fallback and never downloads the 861 KB (233 KB gzip) engine chunk. The runtime still resolves on its own, so `auto` keeps its FPS probe. e2e (`scene-canvas.spec`) asserts no engine fetch on `off` and without WebGL.
**Why:** Phase 10 T3 / Brief §15: budgets must be enforced, not measured by hand. The landing page missed performance ≥ 85 on mobile (81) because the scene's mount ran as one long task.
**Alternatives considered:**
- Deferring the scene mount further (idle callback, after `load`). Lighthouse counts long tasks until the page goes quiet, so a later single task still counts; it would only move the jank onto the visitor's first interactions. Splitting the work helps both.
- Treating software WebGL (SwiftShader, the renderer every CI runner and this sandbox use) as `off`. It would lift lab scores by measuring no scene at all, and it changes what GPU-less visitors get (today: `low`, then the FPS probe decides). Kept `low`: the scores above are *with* the scene, on a software renderer, i.e. pessimistic.
- `@lhci/cli` server/upload targets: not needed; filesystem reports are enough until CI exists (phase 11 wires CI).
**Consequences / porting notes:**
- The remaining mobile TBT (~320–350 ms, warning only) is: shell boot (~220–260 ms of 4×-throttled long tasks: GSAP + ScrollTrigger + Lenis + behaviors), three.js module evaluation (~185 ms) and the first frame / shader compile on SwiftShader (~310 ms, native). On a real GPU the last one mostly leaves the main thread.
- New world parts are added as one step each in `world/index.ts`; a part that depends on another goes after it.
- Lighthouse scores in this repo are from the headless shell on a developer laptop; CI runners will differ, which is why only §15 floors (not exact scores) are asserted.

### ADR-044: Clicks during a View Transition are replayed onto the persisted shell; transition timeouts are not errors (2026-12-06, phase-10)
**Decision:**
- `src/core/motion/viewTransitionInput.ts` (`createViewTransitionInput`), wired in `ui/lib/shell.ts`: `arm()` on `astro:after-preparation` (the router calls `startViewTransition` right after), `hold(e.viewTransition)` on `astro:before-swap`. A click whose target is `<html>` while armed/held is remembered; when the transition finishes, `elementFromPoint` at that spot is resolved and, **only if it is a link or button inside a `transition:persist` element** (`[data-astro-transition-persist]`: header/nav, toasts, …), it is clicked. Armed without a hold for 1 s (no View Transition support, cancelled navigation) drops the click.
- The same hook attaches `.catch` to the transition's `ready` and `finished` promises. Chrome rejects them with `TimeoutError: … DOM update timed out` when the swap runs long on a busy main thread; the DOM swap still completes, so this is not an error and must not surface as an uncaught rejection.
- `tests/e2e/stress.spec.ts` + `tests/e2e/helpers/integrity.ts` (`expectIntact`): the phase 10 T4 abuse cases, each ending in "right page, one of everything, nothing transparent / transformed / shifted / stuck hidden (after scrolling through every reveal), no busy flag or scroll lock, no console errors".
**Why:** Phase 10 T4 found both under load. (1) While a View Transition is active Chrome hit-tests every pointer event to the document element, so a nav click in that window (~50 ms per navigation, much longer on a slow CPU) was silently lost: a 10-click storm sometimes ended on the second-to-last route. Reproduced deterministically by clicking during the transition (6/6 lost before, 0 after). CLAUDE.md §4: animations must never block input. (2) The timeout rejection appeared as a page error during resize storms.
**Alternatives considered:**
- `::view-transition { pointer-events: none }`: tested; Chrome still routes the click to `<html>`.
- Replaying onto whatever is under the point: the new page may have different content there; only persisted elements are guaranteed to be what the visitor saw. A click on old page content mid-swap stays dropped (its target no longer exists).
- Dropping native View Transitions (Astro has no switch to force its simulation): we use none of their animations (GSAP drives the visuals, `transition:animate="none"` on `<html>`), but the router offers no way to opt out short of forking it.
**Consequences / porting notes:**
- A port with any router that uses `document.startViewTransition` needs the same arm/hold calls around its swap.
- Tests that need "10 clicks in 3 s" use raw `page.mouse.click` at precomputed nav coordinates: locator round-trips under full-suite load made the harness, not the site, miss the window.

### ADR-045: Five browser projects; Safari fixes for lost clicks, short anchor glides and stripped prefixes (2026-12-06, phase-10)
**Decision:**
- **Projects** (`playwright.config.ts`, Brief §15 browsers): `chromium` (Chrome, Edge), `firefox`, `webkit` (Safari macOS), `iphone-14` (iOS Safari emulation, WebKit) and `pixel-7` (Chrome Android emulation). `npm run test:e2e` runs all five. A spec that cannot run somewhere skips itself with a stated reason, never silently:
  - CDP-only (network and CPU throttling): Chromium only.
  - Lab owner session: WebKit drops `Secure` cookies on `http://localhost`, so lab specs skip on WebKit (`tests/e2e/lab.ts` `dropsSecureCookies`); the gate's stranger-side tests still run.
  - Keyboard order: Playwright's Windows WebKit build never moves Tab focus to links, with or without Option (`tabSkipsLinks` in `fixtures.ts`). On macOS the fixture maps Tab to ⌥Tab, Safari's link-inclusive Tab.
  - Pointer hover on scene objects: skipped where `hasTouch` (touch has no hover; the SceneA11yMirror list is the touch path).
  - Desktop widths above 1280 px: skipped on phone profiles.
- **Device-neutral helpers** (`tests/e2e/helpers/input.ts`): `scrollAsUser` (the wheel, or a document scroll where mobile WebKit has no wheel) and `clickNav` (through the menu at phone widths). Phone specs tap rather than click where a parked mouse pointer would change what is measured.
- **Fix 1, scramble lost clicks in Safari:** the `scramble` behavior replaced its Text node on every frame (`textContent =`). WebKit dispatches no click when the mousedown node has left the DOM by mouseup, so hovering a scramble button (e.g. "Constellation view") and clicking within its ~0.5 s run did nothing: about 13 of 24 hover-then-click runs failed in WebKit, none in Chromium. The behavior now rewrites one Text node's `data`, and its unit test asserts the node stays the same.
- **Fix 2, anchor glide stopped short:** `targetTop` (`core/motion/hashScroll.ts`) measured the target with `getBoundingClientRect`, which includes the transform of a scroll reveal still in its "before" state (`translateY(24px)`). The glide aimed there, the reveal played, and the target ended 24 px under the nav (seen at phone width, `/experience#bms`). It now subtracts the in-flight translation of the target and its ancestors (`matrixShiftY`, unit-tested).
- **Fix 3, vendor prefixes:** Astro builds CSS for `esnext`, and with no targets the minifier (lightningcss) *drops* vendor prefixes: `-webkit-backdrop-filter` (Safari/iOS before 18), `-webkit-user-select`, `-webkit-text-decoration-color`. `astro.config` now sets `vite.build.cssTarget` to Vite 8's Baseline "widely available" list (Chrome/Edge 111, Firefox 114, Safari/iOS 16.4); the minifier then adds the prefixes itself. Source CSS stays unprefixed.
- `SceneA11yMirror` caps its height with `100dvh` (`100vh` kept as the fallback), so on iOS the list is not cut off under the toolbar.
- `transitions.spec` removes `startViewTransition` and checks that the router's fallback swap still settles and keeps the persisted shell (Brief §8.2.6). Chromium and WebKit both pass.
**Why:** Phase 10 T5 / Brief §15 browser matrix; CLAUDE.md §4: mobile is first-class, and animation must never block input.
**Alternatives considered:**
- Adding `-webkit-` declarations by hand: the minifier removed them again. A build target fixes every prefix at once.
- Giving the scramble copy `pointer-events: none`: it would hide the symptom for this one element; keeping the hit-tested node stable is the actual contract.
- Running Firefox here with the sandbox disabled: the sandbox cannot spawn `firefox.exe` ("spawn UNKNOWN"), as with full Chrome in T3. Firefox is configured but **not run in this session**. Run it with `npx playwright install firefox` and then `npx playwright test --project=firefox`; CI (phase 11) runs every project.
**Consequences / porting notes:**
- Results, 2026-12-06 (Windows, 25 % workers):
  - chromium: 211/211. webkit: 152 run, 59 skipped; 2 load flakes under the combined run, each passes alone.
  - iphone-14 + pixel-7: 352 passed, 69 skipped, 1 load flake (the detail journey on the emulated iPhone at 1280 × 800 and DPR 3, i.e. a 3840 × 2400 software-WebGL frame) that passes alone.
- Under full parallel load, the emulated iPhone (DPR 3, software WebGL) can stretch transition timing past single-test timeouts. CI's `retries: 2` is the intended cushion; on a developer machine, re-run the failed test alone before suspecting the site.
- Any text effect must mutate nodes in place, never replace the node under the pointer.
- Any scroll-to-element code must measure layout position, not the transformed box.

### ADR-046: HVS monogram icons and web manifest from the tokens; noindex pages name no canonical; pages can declare their waypoint (2026-12-06, phase-10)
**Decision:**
- **Icons:** `src/core/seo/brandIcon.ts` defines an original HVS monogram as a Satori element tree, like the OG card (ADR-032). It shows the initials in Chakra Petch 700, `--color-primary` on `--color-bg`, with a `--color-accent` underscore. The tree comes in three variants:
  - `tile`: rounded, bordered, transparent corners.
  - `full`: opaque square, which iOS rounds.
  - `maskable`: the mark inside the 80 % safe zone.
- **Build routes** (prerendered, through `ui/lib/og.ts` with Satori and sharp, no new dependency):
  - `/favicon.svg`: text as paths, so no font is needed.
  - `/favicon.ico`: 16/32/48 PNG-in-ICO, packed by the pure `pngToIco`.
  - `/apple-touch-icon.png`: 180 px.
  - `/icons/{icon-192,icon-512,maskable-512}.png`.
  - `/manifest.webmanifest`: `webManifest()`, with the name from `homeTitle(profile)`, `short_name` "HVS", the profile tagline, `display: standalone`, and theme/background `#07080B`.
- **Head (`BaseLayout`):** `favicon.ico` with `sizes="32x32"`, then the SVG icon, `apple-touch-icon`, `manifest`, and `theme-color` from `THEME_COLOR` (= `tokens.color.bg`).
- **Removed `public/favicon.svg` and `public/favicon.ico`:** they were Astro's starter logo, a third-party mark (CLAUDE.md §2) and not the brief's HVS monogram.
- **`SEO.astro`:** pages with `noindex` (404, lab) emit no `<link rel=canonical>` and no `og:url`. The prerendered 404 HTML is served for every unknown path, and its canonical pointed at `/404`, a URL that itself returns 404.
- **`robots.txt`** finalised: `Disallow: /lab` and `/api/`, plus the sitemap.
- **Declared waypoint:** `BaseLayout` takes `waypoint?: WaypointName`, rendered as `<main data-page-waypoint>`, and `404.astro` sets `notFound`. `ui/lib/scene.ts` still starts the flight from the URL on `astro:before-preparation`, then corrects it on `astro:page-load` from the page's declaration (`declaredWaypoint` in `core/scene/routes.ts`). It does the same at mount, with no dimming. Before this, `/projects/typo` showed "Signal lost" over the dimmed *projects* waypoint.
**Why:** Phase 10 T6 / Brief §15 (favicons, manifest, theme-color `#07080B`), Brief §3 (themed 404 on `notFound`). Every icon and colour derives from tokens and content, so a theme or name change cannot leave a stale icon behind.
**Alternatives considered:**
- Hand-drawn static icon files in `public/`: they would duplicate the palette and font outside the token system and need regenerating by hand.
- A favicon or PWA plugin: it adds a dependency for what ~150 lines on the existing OG pipeline do.
- A service worker or offline support: not in the brief. The manifest only gives a proper name, colour and icon on install or home-screen add.
**Consequences / porting notes:**
- A port keeps `brandIcon.ts` as is and needs a "tree → SVG/PNG" renderer: Satori and sharp, or any SVG rasteriser fed the same tree.
- Any page that is not what its URL prefix suggests sets `waypoint`.
- e2e: `tests/e2e/seo-assets.spec.ts`.

### ADR-047: Promise and console lint, Prettier in `verify`, `verify:full` (2026-12-06, phase-10)
**Decision:**
- **Type-aware lint** for `src/**/*.ts` and `scripts/**/*.ts` (`parserOptions.projectService`):
  - `@typescript-eslint/no-floating-promises`: an intentional fire-and-forget is written `void promise`.
  - `no-misused-promises`, with `checksVoidReturn.arguments` off, because async event listeners are an accepted pattern here; their own bodies handle errors.
  - `.astro` files are not type-checked by ESLint; their scripts are thin calls into these modules.
- **`no-console`** in `src` allows only `warn` and `error`. The two deliberate `console.info` calls (the dev "console" contact provider, the lab harness log) carry a reasoned disable. Scripts are CLIs and print freely.
- **`verify`** now runs `prettier --check .`. `.gitattributes` (`eol=lf`) plus Prettier's `endOfLine: lf` keep Windows checkouts from drifting.
- **`npm run verify:full`** = `verify` + `test:e2e` (all Playwright projects) + `lhci`: the phase-exit gate. `E2E_PROJECTS=chromium,webkit,…` narrows the projects (`playwright.config.ts`) on a machine that cannot launch one of them. This sandbox cannot launch Firefox (ADR-045). Its e2e step runs with `--retries=1`. With every project sharing one machine, 2–4 different timing specs failed on each full run, and each passed alone and on repeat. A retry reports them as **flaky** (still listed) instead of failing the gate, while a spec that fails twice still fails. CI keeps its 2 retries. Plain `npm run test:e2e` keeps 0, so debugging stays strict. Alternative: fewer workers, but that roughly doubles a 8-minute run and still doesn't remove the variance.
**Why:** Phase 10 T7 / CLAUDE.md §5. Unhandled rejections were caught only by review, and formatting drifted on Windows (~87 files) because nothing enforced it.
**Alternatives considered:**
- Type-aware lint for the whole repo, including `.astro`: much slower, and the Astro parser's type info for frontmatter is partial.
- A dead-code tool such as knip: a new dependency. A one-off export scan found three dead functions; ESLint already catches unused locals and imports.
**Consequences / porting notes:**
- Lint takes ~13 s instead of ~5 s.
- New code that starts a promise without awaiting it must say `void` on purpose, or handle it.

### ADR-048: Local stacking tokens (`--z-local-*`); mask stops from a colour token (2026-12-06, phase-10)
- **Context:** CLAUDE.md §4 bans hard-coded z-indexes. The T1 audit found `z-index: 1` in `nav.css`. Seven components also layered pseudo-elements with literal `-1`/`-2` inside their own stacking context. Separately, `Section.astro` used `#000` as gradient mask stops.
- **Decision:** add three semantic z tokens for ordering *inside* one component's stacking context: `--z-local-bottom` (−2), `--z-local-below` (−1), `--z-local-above` (1). Primitives are `z.layer.minus-2`, `z.layer.minus-1` and `z.layer.1`. These tokens never compete with the global layers (canvas … cursor). Mask stops use `var(--color-bg)`: a mask reads only alpha, and the page ground is opaque. This is additive, so no existing token or public API changes.
- **Alternatives:** exempting local values from the rule would leave a grep-based audit with standing exceptions. Reworking each component to rely on DOM order alone would be fragile (the menu panel relies on `.nav` forming a stacking context).

### ADR-049: Pause the scene while an opaque element covers the canvas (`data-scene-cover`) (2026-12-06, phase-10)
- **Context:** Brief §7.5 says "the loop pauses when the tab is hidden or the canvas is fully covered". Only the tab-hidden pause existed. On phones the mobile menu and the AI terminal sheet cover the whole canvas, yet the scene kept rendering underneath, wasting battery.
- **Decision:** `core/scene/coverWatch.ts`, created by the engine, pauses with the existing `offscreen` reason. Elements that may cover the scene opt in with `data-scene-cover`. One counts as covering only while its box contains the **canvas's** box and it is visible, with opacity 1 and an opaque background. So a fading menu, the desktop-size terminal panel or a translucent sheet never freezes a visible scene. Re-checks are batched to one per frame. They run on state attribute changes (`hidden`, `inert`, `open`, `data-open`, `data-menu-open`), child-list changes, transition/animation ends and resize. `style`/`class` are not watched, because GSAP writes them every frame.
- **Measured against the canvas, not the viewport:** with `scrollbar-gutter: stable`, Chromium's fixed menu stops 10px short of `clientWidth`, as does the canvas.
- **Side change:** the AI terminal's full-screen phone sheet is now opaque (`--color-bg` instead of 94%). Nothing behind it was legible anyway, and the opaque sheet lets the scene pause.
- **Alternatives:**
  - Components announce their state to the scene. This couples every overlay to the scene API.
  - IntersectionObserver. It reports viewport intersection, not occlusion.

### ADR-050: View-transition click recovery also covers split presses, and listens on the window (2026-12-06, phase-10)
- **Context:** T8d's full run found `transitions.spec.ts:33` (5 nav clicks fired without waiting) losing the last click on iphone-14 (2–5 in 15, also before T8d). Page-side event logs lined up with Playwright trace timings found three WebKit cases that ADR-044 missed:
  1. **Split press.** The press began on the link just before the snapshot took over hit-testing, and the release went to `<html>`. WebKit then fired **no click at all**, so the `<html>` click ADR-044 waits for never came.
  2. **Swap window.** Within ~20 ms after Astro's DOM swap, WebKit dispatched `pointerdown`/`pointerup`/`click` on `<html>` to **window** capture listeners but skipped every **document** listener. That includes the ADR-044 recovery and the router's own link handler. Each event's `composedPath()` still listed the document, and nothing cancelled it.
  3. **Release after the end.** Found under full-suite load. The press hit `<html>` while the transition was still active, the transition finished in the same millisecond, and the release hit the live link. The browser clicked `<html>`, the common ancestor of the two targets, after the transition had ended, so nothing was recorded.
  Playwright's "stable" check waits for animation frames, which resumed exactly when the transition started. So the test clicked at that instant every time, while a person would hit the window only by chance.
- **Decision:** `viewTransitionInput.ts` tracks the press as well as the click.
  - A `pointerup` on `<html>` during an armed or held transition is remembered with where the press began. That is either `'snapshot'` (on `<html>`) or the control it began on.
  - On finish, the point is replayed only onto a persisted control, as before. A press that began on a control replays only onto that same control. A press on plain content (a text selection) replays nothing.
  - The listeners moved from `document` to `window` (capture).
  - A press that began on the snapshot but is released after the transition ended is resolved at the release point. A press on `<html>` outside a transition counts as plain content.
  - Unit tests cover the split press, the single replay when the browser also clicks `<html>`, and the press-elsewhere and plain-content cases.
- **Alternatives:**
  - Relax the test to accept either of the last two routes. That would hide a real lost click.
  - Slow the test's clicks down. Same problem.
  - `::view-transition { pointer-events: none }`. Already ruled out for Chrome in ADR-044, and it does not address WebKit's skipped document dispatch.


### ADR-051: The contrast probe freezes transitions; the hero scrim tracks the copy column (2026-12-06, phase-10)
- **Context:** The owner's Firefox run (T8f) failed two landing contrast checks at 1440px:
  - "Details →" in Experience read 4.3:1. It reads 9:1 or more in Chromium and WebKit.
  - The hero award label "Formula Bharat 2026" read 4.1:1. Its Chromium minimum was 5.5:1.
  - **"Details →" was a measuring artifact.** The probe makes text transparent with `color: transparent !important`. `Link` has a colour transition, so the change animated, and Firefox took its screenshot mid-fade. Half-faded glyph pixels then counted as "background".
  - **The hero label was a real thin margin.** The landscape scrim was solid only to 45% of the viewport. At 1440px the stats row runs to 728px, so the label's tail sat in the fade, where a bright scene shows through. Muted text on even the full 72% scrim also drops to about 3.3:1 over a white scene pixel.
- **Decision:**
  - The probe style also sets `transition: none !important`, so text is transparent in the frame that is screenshotted.
  - The landscape hero scrim stays solid to `max(45%, copy end + space-8)`, where copy end is the container inset plus `--hero-copy-max` (38rem). It fades out by `max(78%, copy end + space-24)`.
  - `Stat` gains `--stat-label-c` (default `--color-text-muted`). This is additive: no prop or existing token changes. The hero sets it to `--color-text`, which holds AA over any scene pixel behind the 72% scrim.
  - Measured after the change in Chromium, WebKit and the phone projects: hero worst margin 1.62 at 1440px and 1.38 at 390px (was 1.22 and 1.08). Firefox is confirmed by the owner's run.
- **Alternatives:**
  - A denser hero scrim (above 72%). This dims the scene across the whole left half to fix one small label.
  - A box behind the stats. The design rule is "a gradient from the text side, never a box".
  - Lowering the test threshold, or skipping Firefox. Either would hide a real miss.

### ADR-052: The answered AI terminal is audited in two scoped axe passes (Firefox page crash) (2026-12-06, phase-10)
- **Context:** In the owner's Firefox runs, `a11y.spec`'s AI terminal test crashed the page inside `AxeBuilder.analyze`. Four diagnostic rounds (temporary `zz-debug-firefox.spec.ts`, owner-run) narrowed it down:
  - Splitting by rule: colour contrast alone passes. The other rules crash, starting at the first one that runs (`aria-allowed-attr`), on a fresh page. So it is not one rule, and not build-up over several runs.
  - Splitting by state: these all pass:
    - `/lab` with the terminal closed, with the full rule set or `aria-allowed-attr` alone.
    - The terminal open but not yet answered.
    - The answered terminal's panel on its own.
  - What crashes: the whole page, or the page minus the panel, **after an answer**.
  - In Chromium, the DOM outside the panel is identical before and after an answer, apart from a leftover click ripple.
  - The terminal's own Firefox specs (open, ask, stop, links) pass, so nothing shows visitors are affected.
- **Decision:** the test audits `/lab` with the terminal closed (whole page), then the answered terminal scoped to `#ai-term-panel`. It also asserts that the answer's links rendered, so the scoped pass sees them. Coverage is the same: the outside of the panel is unchanged by an answer, and both passes ran clean in Firefox in round 3.
- **Not found:** the exact trigger inside Firefox. The owner chose this workaround over a fifth round that would undo one effect of the answer per case (scroll position, scroll container, links, messages, focus, input value). That round is in git history (6ae453e) if the crash ever shows up outside axe.
- **Alternatives:**
  - Skip the test on Firefox. That would lose Firefox coverage of this state.
  - Keep the one whole-page audit and accept a red Firefox run.
  - Keep bisecting. Declined by the owner.
- **Update (2026-12-08, phase 11):** with a newer Firefox, the crash moved earlier. Typing into the terminal's input after the whole-page pass crashes the page, before any answer (bisected locally: no audit passes; audit then click passes; audit then type crashes). The test now reloads `/lab` between the closed audit and the terminal, so the terminal runs in a document axe never walked. Coverage is unchanged.

### ADR-053: CI: verify, a split Playwright matrix, and Lighthouse on the Vercel preview (2026-12-07, phase-11)
- **Context:** Phase 11 T1 needs GitHub Actions. The full e2e suite takes long, and Firefox could not run in the dev sandbox (phase 10 exit deferred it to CI). `act` is not installed, so the workflow can't be run locally.
- **Decision:** `.github/workflows/ci.yml` has three jobs.
  - `verify` runs `npm run verify` on every push to main and on every PR.
  - `e2e` runs one job per Playwright project: chromium only on PRs (fast feedback), all five on main. The Playwright report and traces are uploaded when a job fails (the CI reporter now writes HTML too).
  - `lhci` runs on the Vercel `deployment_status` event for successful **preview** deployments. `lighthouserc.cjs` gained a remote mode (`LHCI_BASE_URL`). It skips `is-crawlable`, because previews send `noindex` on purpose, and sends `x-vercel-protection-bypass` when the optional `VERCEL_AUTOMATION_BYPASS_SECRET` repo secret is set. A local LHCI run is unchanged (`npm run lhci`, part of `verify:full`).
- **Validation:** `tests/unit/scripts/ciWorkflow.test.ts` parses the workflow and checks the matrix JSON. It also checks that main covers every Playwright project with the right engine and that actions are pinned. That is the syntax check; the first real run is in T3.
- **Alternatives:**
  - All browsers on every PR. Slower, for little gain on a single-owner repo.
  - LHCI against a CI-local build. That's already `verify:full`. The preview measures the real CDN and HTTP/2.
  - Downloading `actionlint`. Declined: not a project dependency, and we'd need to download a binary.
- **Update (2026-12-08, CI runs 1-3):**
  - **Firefox WebGL:** on `ubuntu-latest`, Firefox had no WebGL2, so the scene fell back to the poster (28 failures, over an hour per run). The `webgl.force-enabled` pref alone did not help. Installing Mesa (`libgl1-mesa-dri`, `libegl-mesa0`) did. A one-off probe in run 3 found WebGL2 in every launch setup, headless included. The Firefox job runs headed under `xvfb-run` with `LIBGL_ALWAYS_SOFTWARE=1`, the setup that ran the suite (about 10 minutes).
  - **Runner speed:** public-repo runners have 4 vCPUs; private ones had 2 and timed out. A few timing budgets are larger when `CI` is set.

### ADR-054: Security headers live in vercel.json and are copied into the Build Output after the build (2026-12-07, phase-11)
- **Context:** T2 needs a CSP, HSTS, nosniff, Permissions-Policy and cache headers. The Astro Vercel adapter writes the Build Output API (`.vercel/output/config.json`) itself. It isn't documented whether Vercel also applies `vercel.json` `headers` on top of a framework's Build Output, and `scripts/serve-build.ts` (e2e, LHCI) only reads `config.json`. Astro's built-in `security.csp` hashes scripts and styles, but it doesn't support `<ClientRouter />`, and it would break the `style="--i: n"` attributes.
- **Decision:** `vercel.json` is the single source. `scripts/security-headers.ts` runs after `astro build` (in `build` and `verify`). It prepends the rules to `config.json` as `continue` routes, so the headers reach production either way and every local run enforces the same CSP. It also fails the build when a built page has an inline script whose sha256 isn't in `script-src`. `script-src` is `'self'`, the two `BaseLayout` inline-script hashes and `'wasm-unsafe-eval'` (asset decoders): no `unsafe-eval`, no `unsafe-inline`. `style-src` keeps `'unsafe-inline'`. Every allowance is explained in `docs/DEPLOY.md`. `tests/e2e/security-headers.spec.ts` checks the headers and that pages, client navigation and the lab iframe raise no CSP violation.
- **What enforcing the CSP locally caught (fixed in the same task):**
  - Zod 4 probes `new Function` for its JIT, which counts as `script-src eval`. `src/core/zod.ts` sets `z.config({ jitless: true })`, and ESLint stops core from importing `'zod'` directly.
  - Astro inlines processed scripts under 4 KB. Hashes can't cover them on on-demand lab pages, so `vite.build.assetsInlineLimit` returns `false` for `.js`.
  - `LabOverlays.astro` had `onsubmit="return false"`. It's now a bundled listener.
  - `serve-build.ts` merges route and function headers by lower-case name, so the function wins, as an override should. Before, it sent `nosniff, nosniff`.
- **If Vercel applies both:** the same header twice with the same value. Two identical CSPs enforce the same thing. T3 checks with `curl -I`.
- **Alternatives:**
  - `security.csp` in Astro. It doesn't support ClientRouter (see above).
  - Nonces through middleware. That would make every page on-demand and lose static hosting.
  - `'unsafe-inline'` for scripts. Weaker, and unnecessary with only two stable inline scripts.
  - Headers in `vercel.json` only. They'd be untested locally, and might not apply.

### ADR-055: The porting proof builds with Vite, declared as a devDependency (2026-12-08, phase-11)
- **Context:** T4 needs `examples/vanilla-port/` to prove that `src/core` runs without Astro, and it must build. Astro already installs Vite 8, but only as its own transitive dependency.
- **Decision:** add `vite` (`^8.4.1`, the version Astro already resolves) to `devDependencies`. No new package is downloaded. The example's `vite.config.ts` only sets the `@core` and `@design` aliases. `npm run example:build` runs at the end of `npm run verify`, so a change that ties core to Astro breaks the build. The example's own `dist/` is git-ignored.
- **Alternatives:**
  - Rely on the hoisted transitive Vite. That breaks silently if Astro changes how it bundles Vite.
  - A framework example (React). It would need React as a dependency just for the proof.
  - Typecheck only. It wouldn't prove the bundle resolves or that the scene runs.

### ADR-056: The public site is the neon-deck city; React draws its interface (2026-12-15, neon-deck-ui)
- **Context:** the owner asked to replace the site's UI with their neon-deck project (Vite + React 19 + three.js) and chose the whole public site. Design: `docs/superpowers/specs/2026-12-15-neon-deck-ui-design.md`.
- **Decision:** port neon-deck into the existing layers. Its three.js engine and drawing code is `src/core/city/` (framework-free); its React interface is `src/ui/city/`. Astro still makes a real page for every address, with SEO, a plain HTML copy for readers without JavaScript, and the content as JSON. Inside the app, moving between pages uses the History API, so the city is built once. `/experience` and `/skills` open those parts of the About page. The old scene (`src/core/scene`), the landing and detail sections and the behaviors only they used are gone.
- **Dependencies added:**
  - `react`, `react-dom` (and their types, dev): neon-deck's interface is about 4,000 lines of React. Rewriting it in Astro would risk the look the owner asked to keep. `@astrojs/react` isn't needed: one script mounts the app.
  - `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`: neon-deck's fonts, self-hosted. `@fontsource-variable/inter` and `@fontsource/jetbrains-mono` were removed with the old look. Geist (the project cards) is in `public/fonts` with its OFL licence.
- **Weight:** about 126 KB of script (gzip) before the 3D, which loads after it: three.js 146 KB, engine 81 KB, and 2.6 MB of photo textures except on the low tier.
- **Alternatives:** serve neon-deck's build as it is (a second copy of every fact, no page per project, no tiers); an Astro rewrite (slow, and likely to drift from the original).

### ADR-057: Two exceptions to CLAUDE.md for the ported city (2026-12-15, neon-deck-ui)
- **Approval:** both exceptions (this one, and adding React) were proposed in chat with the design; the owner's reply was "Whole public site", without naming them.
- **Decision:** in `src/core/city/**` and `src/ui/city/**`, (1) files may be longer than 250 lines, and (2) 3D and canvas code and neon-deck's own CSS keep their built-in colours, sizes and timings instead of design tokens. Everything else still follows the rules, the layering included. New code there should still prefer small files.
- **Why:** splitting and re-colouring about 20,000 ported lines would change a look the owner asked to keep, for no visible gain.

### ADR-058: Content feeds the city through one adapter (2026-12-15, neon-deck-ui)
- **Decision:** `core/content/cityContent.ts` maps the content collections to the city's shapes and the build fails if a public project has no card. Schema changes: project `sceneProp` is replaced by `card` (name, kind, tagline, tags, visual, accent); roles gain `summary`; achievements gain `short`; new `site/city.json` (headings and copy) and `site/activity.json` (the activity grid, refreshed with `npm run github`). All call sites were updated in the same change.
- **Location:** only "Mumbai, India" is public. neon-deck's map also marked the owner's neighbourhood; that layer and its data were left out. (Navi Mumbai came back, as a city: ADR-064.)

### ADR-059: Quality tiers, stills and the contact form carry over (2026-12-15, neon-deck-ui)
- **Decision:** neon-deck drew one quality level. The old scene's tier detection, `?quality=` override and FPS step-down (`quality.ts`, `deviceSignals.ts`) now drive it; `off`, missing WebGL2 and a lost context show the same sections over a still. Both contact forms use the site's `/api/contact` (validation, honeypot, rate limit, mailto fallback) in place of neon-deck's mailto form.
- **Flags:** `sceneThemeSwitcher`, `webgpu` and `gyro` stay in `flags.json` (the schema requires all flags) but nothing reads them now.

### ADR-060: The lab and the 404 page keep the classic shell, in the city's palette (2026-12-15, neon-deck-ui)
- **Decision:** `BaseLayout` and the Astro components now serve only `/lab/**` and 404. The colour, glow and font tokens take neon-deck's values, and all 35 pairs in `npm run contrast` pass AA. `/lab/scene` went with the old scene.
- **Contrast in the city** is measured from painted pixels (`tests/e2e/contrast.spec.ts`), night and day, on the still version. axe can't see the picture behind the text, so its contrast rule is off on city pages only.
- **CSP:** one more inline-script hash (`CityLayout`: drops `no-js`, applies the remembered day theme). Vite no longer inlines small fonts as `data:` URLs, which `font-src 'self'` refuses.
- **Budget:** the shipped textures are 2.6 MB, within the 3 MB high-tier budget; the unit test now checks that number. The medium tier loads them too, above its former 1 MB.
- **Software rendering is slow to start (measured 2026-12-16):** without a graphics card the low tier takes about 37 s to be ready on 32 CPU threads, 90 to 102 s on two, and 98 s on GitHub's runner. The time goes to shader compiles and about 9,000 draws for the reflections; halving the reflection and shadow maps made no difference, so that was not kept. The 3D e2e tests allow 180 s to start (`CITY_START`). **Owner's decision (2026-12-16):** visitors without a graphics card get the still picture (`off`) at once, replacing the earlier choice of `low` for them, which was made for the old, lighter scene. `?quality=low` still opens the 3D city. Lighthouse runs in such a browser, so its scores now measure the still version.

### ADR-061: neon-deck's day/night brush and modelled city come in (2026-12-17, neon-deck-sync)
- **Context:** neon-deck moved on after it was ported (ADR-056). The owner asked for the new work before their fix list. It was merged three ways: neon-deck's backup of 2026-12-16 as the base, the site, and neon-deck today.
- **Decision:**
  - **Brush:** the mouse leaves a liquid that shows the other time of day, over the scene (`engine/brush.ts`, `brushPass.ts`) and over the interface (`ui/overlayTwin.ts`, a copy of the overlay in a closed shadow root, hidden from screen readers and the pointer). New interface pieces join through `PIECES` there. Off for touch, on the low tier, in the flat view, over form fields, with the menu open, and on pages over the city.
  - **Models:** the buildings, studio tower, sofa and flying car load from `public/models` (2.7 MB, meshopt). `engine/assets.ts` has the meshopt decoder only. The low tier skips them, and if they fail to load the city builds its own shapes, as before.
  - **API:** `createEngine`'s handle gains `brush`; `Orbit.setPalette` takes both palettes; `applyPalette.ts` is split into `facePalette` and `hudPalette`.
- **Budget:** the 3D asset budget goes from 3 MB to 6 MB (5.2 MB used: 2.6 MB of textures, 2.7 MB of models). This replaces the Brief's §15 number for the high and medium tiers.
- **Measured (2026-12-17, RTX 5060 laptop, headless Chromium, 1440 by 900):** 60 FPS in every section, 56 to 61 while brushing. First start with an empty cache: 26 s before, 32 to 36 s after.
- **Model licences:** the models derive from downloaded files. The owner confirmed on 2026-12-17 that their licences allow a copy in this public repo, so they are committed; sources are in `public/models/LICENSES.md`.
- **No new dependency:** the loader and decoder ship with three.

### ADR-062: One menu over every page of the city (2026-12-17, fix list 9 and 7a)
- **Decision:** `SiteMenu` is drawn once, above the pages, and is never inert. It lights the open page's station (`aria-current="page"`). Escape closes the menu before the page under it. About, Projects, Contact and the project pages stay `role="dialog"` but are no longer `aria-modal`, since the menu beside them has to be reachable by screen readers. `--scroller` (`ui/scroller.ts`) keeps the button clear of a page's own scrollbar; phones show the button's icon alone on pages.
- **Contact:** the menu and About's button open `/contact`. `/#contact` still opens the section in the city, which keeps its form.
- **Schema change:** `copy.flightLines` left `city.json` with the text between sections (item 4).
- **Not covered:** the lab and the 404 page keep the classic shell and its own menu (ADR-060).

### ADR-063: Wording that does not narrow to one field (2026-12-17, fix list 15)
- **Decision:** the tagline, the city's section lines, About, Projects and the search descriptions lead with abilities; the racing work is the evidence. They name no sector and do not say "open to any". The owner approved every line. Job titles, dates, awards, skills, project pages and the résumé keep their facts.
- **Schema change:** the contact form's subjects lose `formula-student`. A request that still sends it (a page left open across the deploy) gets the "choose what this is about" error.
- **Contrast:** the new line breaks moved the role line onto a bright part of the still night picture on phones (4.36:1), so the still's lower scrim went from 0.7 to 0.8. This shows only without 3D. The contrast test also counted text passing under a narrow fixed button; it now looks for one every 24 px along the line.

### ADR-064: Navi Mumbai is back on About's map (2026-12-17, owner's request)
- **Decision:** the map shows Mumbai and Navi Mumbai again, as neon-deck drew them: the second city's block, its borders and its place in the flight. This replaces the **Location** line of ADR-058 for the map only.
- **How precise:** the pins name the two cities, not the neighbourhoods neon-deck named, and Navi Mumbai's stands at the city's centre. `profile.json` still says "Mumbai, India".
- **Checked at the same time:** every file of neon-deck and its four backups against this repo. Nothing else was missing: the menu is the newest version there is, and the other differences are the fix list's own (items 4, 14 and 15).

### ADR-065: One button for the site, a departure board (2026-12-17, fix list 1)
- **Decision:** every button that goes somewhere, and the contact form's, is a flap board (`ui/Flaps.tsx`, `core/city/action/flap.ts`): a flap for each letter, which turn to the place it leads to when pointed at. The owner chose it from three mockups. The links stay links, and the name a screen reader gives is always the label.
- **Replaces:** the electric and liquid buttons and their shared WebGL painter, removed with their two contexts. `Action` loses `look`; `done` is now optional on any button.
- **Small screens:** the letters shrink to 14px at least, then the board takes a second line.

### ADR-066: The home card: a figure under a beam, on round glass (2026-12-17, fix list 3)
- **Decision:** the sections' cards are darker frosted glass with round corners and a beam in the section's colour. Experience shows one key figure at a time in lamps, changed with a capsule switch (native radio buttons). Roles, awards, education and the button are as they were.
- **Drawn with SVG and CSS, not a canvas:** the day/night brush copies a canvas as it is, so a figure drawn by night would stay night-coloured in the day stroke.
- **Schema change:** each figure in `city.json` gains `short`, its name on the switch. `overlayTwin.ts` can cut round corners as well as cut ones.
- **Accents:** Projects is amber and Contact magenta, as in the menu.

### ADR-067: Section cards can be dragged aside (2026-12-17, fix list 8)
- **Decision:** `core/city/card/drag.ts` moves a card up to 160px sideways and 90px up or down, less where the window ends; past that it stretches a little and springs back. It stays where it is left until its section goes.
- **What takes hold of it:** for a mouse, any empty part of the card; for a finger, only the grip in its corner, so the card still scrolls. Links, fields and text keep their own behaviour.
- **Off** with reduced motion and in the flat view. It is an extra for looking at the city, not needed for anything, so it has no keyboard equivalent.

### ADR-068: The menu hangs on the window's right edge (2026-12-17, fix list 2)
- **Decision:** one piece of glass holds the whole menu: a strip down the edge, a tab on it, and the panel the tab opens into. `core/city/menu/spine.ts` makes its outline from five numbers, so GSAP only moves numbers. The tab runs along the edge, then opens; two light trails follow the outline.
- **Kept as they were:** the LED board, the track and its train, the four drawings and their animation, the sub-links, the outside links, focus, Escape and what the menu does on each page.
- **`--tab`** is the room the tab takes of the right edge (58px, 40px on phones). Page text keeps clear of it.
- **Day/night brush:** the spine is one piece with a blur of its own; the cut corners in `overlayTwin.ts` are gone, as nothing uses them now.

### ADR-069: The roles ride a lift, not the helix (2026-12-17, fix list 11)
- **Decision:** beside the roles on About stands a tower in SVG, one floor for each role, and the lift goes to the one being read. It replaces the strand copied from the skills helix. The helix itself stays with Skills.
- **New roles:** the tower grows a floor by itself. `about/Rooms.tsx` has a drawing for each role's anchor, and a plain office for one without.

### ADR-070: A radio mast goes up with the contact form (2026-12-17, fix list 7b)
- **Decision:** on the contact page a Three.js mast stands between the words and the form (`core/city/contact/mast.ts`, its own canvas, loaded only there). Each of the four fields that is right turns one section true and lights it; a refused field flashes its section red; a sent message goes out as beams and rings.
- **How they talk:** `ContactForm` takes an optional `signals` object and knows nothing of the mast. The form in the city's last section has none.
- **Without 3D** the page is laid out as before, with no gap. With reduced motion the mast holds still and changes at once. It frees its graphics context when the page closes, as a browser allows few.

### ADR-071: The projects page is a curved wall of screens (2026-12-17, fix list 13)
- **Decision:** `/projects` shows the projects as screens round the inside of a round room, with the one in the middle live, filters by field, and a switch to a grid. An open project has its screen and story on the left and its facts pinned on the right. The owner approved a mockup first. Only the layout, positioning and interactivity follow the reference; the pictures are the cards' own drawings.
- **One 2D canvas, not WebGL:** `core/city/projects/room.ts` works out where each column of the canvas looks on the wall, and `drawWall.ts` draws column by column. It costs no graphics context and is the same without 3D. It draws only while something moves, and once with reduced motion.
- **The wheel** moves along the wall but never round it: past the last project, or before the first, the page scrolls. Buttons, arrow keys and dragging do go round when there are five or more.
- **For the keyboard and screen readers** the canvas is hidden; beside it stand a link to each project by name, and reaching one brings its screen round.
- **Into a project:** the chosen screen grows into the project's own (`memory.ts` hands over its place); from the city the page still opens out of the card. The page remembers its view, field and project for the visit.
- **Schema change:** `CardProject` gains `fields`, from the content's `category` and the existing `PROJECT_FILTERS`. `drawVisual` takes the colour to draw in.
- **Colours:** both pages use a project's own `accent`, not the sign colour the scene gives its card, and a deeper one by day. Without 3D the project page now follows day and night too.
- **Replaces:** the grain drawings (`GrainVisual`) and the flat card on the project page.

### ADR-072: One private file, read in one place (2026-12-17, fix list 6)
- **Decision:** every secret and private value lives in `.env.local`, which Git ignores; `.env.example` is its template. `core/private/settings.ts` holds the names and types them, and `ui/lib/private.ts` is the only file that may read them (ESLint). The Astro config, the scripts and the tests use the same list. No new dependency.
- **On Vercel** the same names are set in the project's settings, as a deployed site can't read a file on the owner's computer.
- **`npm run private`** says which names are set, missing or too short, without printing a value.
- **Content change:** `profile.json` loses `phone` and `showPhone`; nothing showed them. The number is in the owner's `.env.local` as `OWNER_PHONE`, which the site never reads. The copy of the resume in `docs/source/` had it too and is now the public one, the same text without the number. A unit test refuses a `+91` number or a `.env` file in tracked text files.
- **Not done:** the number is still in the git history and the older branches. Taking it out means rewriting published history, which needs the owner's explicit yes, and copies made by others would stay.


### ADR-073: A short first visit: few shader programs, built side by side (2026-12-17, perf/first-visit-speed)
- **Context:** with an empty browser cache the city took 30 to 36 s to start on the owner's laptop (RTX 5060, D3D11, headed Edge and headless Chromium). The step shown was "Catching reflections", but the captures are cheap. The time went to building shader programs: 249 of them, mostly one after another as they were first drawn.
- **Causes:**
  - **The moon:** one program held all six moon looks, chosen by a uniform, and only two are used. It took about 6 s alone.
  - **Three to four programs for each material:** the sun-shadow bake, the captures and the view each had another number of lights, or no reflection map.
  - **63 programs that were never drawn with:** `compileAsync` ran for drawing to the screen, but the lens draws to textures. Their cost came back on later visits too.
- **Decision:**
  - **Moon:** its look is fixed when compiled (`MOON_STYLE` in `sky.ts`): 0.6 s for each of the two.
  - **One program for each way of drawing:** in the bake and the captures the lights stay, dark if their object is hidden (`takeOut` in `engine/warmup.ts`), and a black reflection map of the real size stands in (`world/env.ts`, which replaces a neon room that no picture ever used).
  - **All asked for at once:** `compileFor` builds them in parallel before the first drawing, for the target they will really draw to.
  - **Low tier:** it draws straight to the screen, so it needs a second set. When the frame rate steps the city down to low, that set is built in the background first.
  - **Rays:** finding the walls for signs took 1.3 s of processor time on every visit. `world/rayMesh.ts` skips triangles the ray cannot touch; a test holds its distances equal to three's, to the last digit.
- **Measured** (three alternating runs, production build served locally, so no download time; a fresh profile for each cold run, the browser restarted for each warm one):

  | | before | after |
  |---|---|---|
  | Cold, headed Edge | 30.7 to 35.7 s | 3.7 s |
  | Cold, headless Chromium (`--use-angle=d3d11`) | 30.3 to 34.0 s | 3.3 to 3.5 s |
  | Warm, headed Edge | 12.5 to 17.8 s | 2.5 to 2.7 s |
  | Warm, headless Chromium | 10.2 to 11.6 s | 2.7 to 2.8 s |
  | Programs built | 249 | 95 |

- **The picture is the same:** with a fixed clock and fixed random numbers, the five sections by day and night on high, medium and low differ by at most 1 level of 255, and only in some views of the projects section; the rest are equal to the last pixel.
- **When adding to the scene:** do not change the number of lights or hide them (set the intensity to 0), and do not choose between looks with a uniform in a large shader. Either brings the wait back.
- **Measuring:** plain headless Chromium draws in software and shows the still picture; `--use-angle=d3d11` gives it the real card.
- **Not chosen:** fewer or smaller captures, or showing the city before the day captures. Both change the picture or add a stutter, to save about half a second.

### ADR-074: The lab login takes a user ID and a password hash, and Google (2026-12-18, fix list 5a)
- **Decision:** `/lab/login` asks for a user ID and a password, checked against `LAB_PASSWORD_HASH`, a PBKDF2-SHA-256 hash (600 000 rounds, 16-byte salt) that `npm run lab-password` makes. "Sign in with Google" lets in only `LAB_GOOGLE_EMAIL`, when Google marks it verified. Both give the same 7-day session as before. The owner is the only account (spec `docs/superpowers/specs/2026-12-18-lab-login-design.md`, approved by the owner).
- **No database, no library:** five settings hold it all (ADR-072). Hashing is Web Crypto, and Google's OAuth is plain `fetch`: authorization code with PKCE and a nonce. The state travels in a 10-minute cookie signed with `LAB_SECRET`, cleared on first use. The ID token comes straight from Google's token endpoint over TLS, so its claims (issuer, audience, expiry, nonce, verified email) are checked but its signature isn't (OpenID Connect Core 3.1.3.7).
- **Changeover:** `LAB_PASSWORD` works only until `LAB_USER` and `LAB_PASSWORD_HASH` are both set, so the owner can't be locked out. A hash that doesn't parse closes the login (503) rather than falling back to it.
- **Unchanged:** one message for every failure, 5 tries per 15 minutes per client (the Google callback counts too), invites, scopes, the gate and sign-out.
- **Alternatives considered:** accounts in a database (only needed for several users); Auth.js or Lucia (new dependencies, and sessions of their own beside the existing ones); Argon2 (not in Web Crypto).

### ADR-075: Lab analytics: own collector, Neon Postgres, weekly and monthly summaries (2026-12-18, fix list 5b)
- **Decision:** the site counts its own visits. Browsers post small batches to `/api/collect` (own code, `src/core/analytics/`); events go to a Neon Postgres database; the lab shows them at `/lab/analytics`. Design: `docs/superpowers/specs/2026-12-18-lab-analytics-design.md`.
- **Change from the brief:** Brief §18 (out of scope) listed analytics beyond simple page counts as a non-goal. The owner asked for it in fix list 5b (visits, pages, time, return visits, clicks, device, country, projects, emails, load speed by region), so the non-goal is lifted for the lab only.
- **Retention:** raw events are summarized every ISO week and deleted in the same statement that writes the weekly summary; when a month is over, its weekly summaries are merged into one monthly summary and deleted. A daily 03:00 UTC Vercel schedule runs it (Bearer `CRON_SECRET`), and opening the lab page runs the same catch-up.
- **Privacy:** never stored: IP addresses, names, emails, form contents, full referrers or query strings. Return visits only after Accept on the notice (a random ID in the browser; the collector hashes it with SHA-256 before storing, and a hash is forgotten a year after it was last seen); Decline deletes the browser's ID. A week closes 15 minutes after it ends, so a request dated inside it has committed first. Nothing is sent with Do Not Track or Global Privacy Control, inside `/lab`, in the heat-map frame, or from the owner's browser (set by signed-in lab pages; a switch undoes it). `/privacy` states all of this.
- **Abuse limits:** 50 events and 16 KB a batch, 60 batches a minute per address, 20,000 stored events a day (the rest counted as dropped), and events must belong to a recorded page view.
- **Alternatives:** Redis counters (no click grid or per-week detail, and no tables for 5c and 10); Umami or Plausible self-hosted (another service to run, and their own cookies or scripts on the page); Vercel Web Analytics (no clicks, return visits or emails, and limits on the free plan).
- **Dependency:** `@neondatabase/serverless` (Neon's HTTP driver), for the analytics store. Why: Neon's free Postgres through the Vercel Marketplace, and an HTTP driver suits short-lived functions. Alternatives: `pg` with a pooler (needs connection management on serverless); Upstash Redis (no tables for 5c and 10). No ORM.

### ADR-076: Lab profiles as database rows; GitHub and LeetCode read daily (2026-12-18, fix list 5c)
- **Decision:** `/lab/profiles` tracks the owner's coding and social numbers over time. A profile is a row in the analytics database (ADR-075): name, link, kind, username, metric names. A kind is code: `github` (official REST API plus the public contribution calendar, no token), `leetcode` (unofficial GraphQL at `leetcode.com/graphql`), or `manual` (the owner names up to 8 numbers and enters them). Adding a site is a form, not a deploy. Design: `docs/superpowers/specs/2026-12-18-lab-profiles-design.md`.
- **Private only:** nothing here reaches the public site; the About page's GitHub chart and `activity.json` are unchanged.
- **Snapshots:** one per profile per UTC day (a later one that day replaces it), kept forever: a few rows a day. The daily 03:00 UTC schedule (`/api/analytics/rollup`) refreshes every automatic profile before the analytics summary, and a profile failure never stops the summary. Cards show the latest values, the change against the latest snapshot at least 7 days older, and a 90-day line.
- **Failures:** a reader that fails stores a short reason on its profile ("leetcode.com answered 403"); the card shows it and offers by-hand entry. Unexpected errors show only "Update failed". A missing number is shown as "–", never 0.
- **Risk:** LeetCode can change or block its endpoint at any time. GitHub's unauthenticated API allows 60 requests an hour per address, and on Vercel that address is shared with other sites, so an optional `GITHUB_TOKEN` (no permissions) gives the readers GitHub's own 5,000-an-hour limit; it is sent only to `api.github.com`.
- **Seeds:** once ever (a marker row in `profile_meta`, in the same statement, so two simultaneous first visits add one set and removing every profile doesn't bring them back), the first lab visit adds GitHub `hrsin`, LeetCode `hrsin` and LinkedIn by hand (`db:setup` only creates tables, because the seed list imports zod, which plain Node in the script can't resolve).
- **Alternatives:** profiles as content JSON in the repo (every new profile a commit and deploy); a generic "fetch this URL, pick a field" kind (fragile and hard to explain). No new dependency.

### ADR-077: Daily hours entered in the lab, shown live on the About chart (2026-12-18, fix list 10)
- **Decision:** the owner records hours per kind per day at `/lab/hours` (behind the gate). The About page's activity chart shows them live, merged with the GitHub column from `activity.json`. Design: `docs/superpowers/specs/2026-12-18-daily-hours-design.md`.
- **Storage:** the analytics database (ADR-075): `hour_kinds` (id, name, order added), `hour_entries` (one row per day per kind, `numeric(4,2)`, removed with its kind by cascade), `hour_meta` (the seed marker). Kept forever: a handful of rows a day. Days are read back as text (`to_char`), so no time zone can shift them.
- **Rules:** quarter hours from 0 to 24; a blank box means not recorded and removes the entry; a day's total is at most 24; days from 2020-01-01 to the owner's today in `Asia/Kolkata`. Five kinds are added once ever (Coding, Gaming, YouTube, Socials, Relaxing, the ones the chart already knew); the owner can add up to 12 in all or remove one with its hours. A kind's id is a slug of its name and can never be `github`, `all` or `date`, the chart's own columns (one list, `RESERVED_IDS`, used by the form, the payload check and the chart). A refused form goes back to the page with the reason; a box the form didn't send (a page opened before that kind was added) is left as it was.
- **Public read:** `GET /api/activity` serves the last 366 days and only the kinds that have hours, cached at the edge for 10 minutes (`s-maxage=600, stale-while-revalidate=3600`). Without a database, or on an error, it answers `{ kinds: [], days: [] }`. Only recorded numbers are ever served (CLAUDE.md §2).
- **Chart:** `buildActivity(rows, payload)` in `src/core/city/about/pulse/activity.ts` replaces the module-level helpers; `content.ts` and `data.ts` keep their exports, built from `activity.json` alone. The page renders the build data at once and swaps in the merged data when a valid payload arrives; anything else (500, HTML, bad JSON, no network) leaves the GitHub chart as it was. The window ends on the later of the GitHub data and the latest hours entry. Kinds, "All hours" (two or more kinds), the heading and "Updated" follow the merged data.
- **Setup:** `npm run db:setup` creates the tables; `npm run db:sql` prints every table statement for Neon's SQL Editor, for a computer that can't reach the database.
- **Alternatives:** publishing hours into `activity.json` by command and redeploying (the owner chose live); a timer or import from a tracker (not wanted). No new dependency; CSP unchanged (same-origin fetch).

### ADR-078: INP and CLS collected per page view (2026-12-18, lab redesign)
- **Decision:** the leave event carries optional `inp` (ms) and `cls`, so the lab can split Core Web Vitals by page and region. Emails are also counted per UTC day (`emailDays`) for the daily chart.
- **Simplified measurement:** the browser records, per page view and reset on every change of address, INP as the largest `duration` of event entries that have an `interactionId` (threshold 40 ms), and CLS as the sum of `layout-shift` values without recent input. This is not the full session-window CLS or the 98th-percentile INP of Google's tools, so figures are close but not identical to PageSpeed's. The browser's `first-input` entry (observed buffered, reported whatever its duration, with or without an `interactionId`) also counts, so a view with any interaction reports an INP even when every interaction was under 40 ms; a view with no interaction, or a browser without the observer, sends none. `first-input` fires once per full page load, so a later view reached through the router whose interactions all stayed under 40 ms still sends none: good INP is under-counted only for those views. CLS is the per-view sum, not session windows, and is reported as 0 when the browser supports it and nothing shifted. An unsupported vital is not recorded, never 0. The accumulation lives in `src/core/analytics/vitalsTracker.ts`.
- **Privacy:** two numbers per page view, no new identifier; the privacy page says "how quickly they respond". No new dependency, no third-party request, CSP unchanged. Alternative considered: `@vercel/speed-insights` (third-party collector, see ADR-075).

#### ADR-078, Lab redesign overview (fix list 5a, 5b, 5c)
- **Scope:** the private lab gets a left menu, a dot-chart kit and a rebuilt analytics page; the fix list's 5a/5b/5c gaps close: sign-in method shown, analytics gains least-visited pages, retention, time per page and speed scores, and profiles gain more sites. Design: `docs/superpowers/specs/2026-12-18-lab-redesign-design.md`; plan: `docs/superpowers/plans/2026-12-18-lab-redesign.md`.
- **Reference only:** the layout follows a description of a paid dashboard template the owner pointed at (a left menu, figure cards, dot charts). No markup, styles, images or text from it are used, and none of its source or prompts is in this repo. The look is the lab's own tokens (Chakra Petch, IBM Plex, cyan `#19F0FF`).
- **Summary v2:** each weekly summary also holds `days` (per UTC day views, visits, emails), `pageTime`, `vitals` and `noLcp`. Old rows lack them; `readSummary` (`src/core/analytics/readSummary.ts`) fills empty values, so nothing is migrated and no table changes. Daily figures start on the deploy date; before it the charts fall back to weeks and say so (`since`, `totalsFrom`).
- **Retention ("Come back"):** visitors who accepted the notice, grouped by the week they were first seen inside the range, counted as back when seen in a later week. Only cohorts with at least one whole week after their own count: the current UTC week is left out (every load of `/lab/analytics` adds this week's visitors with `first_week = last_seen` = this week, so it would always read 0%), and so is the newest closed week (its visitors have had only this partial week). "All" stops at 52 weeks. `last_seen` moves whenever a returning visitor's events are summarised: at the weekly rollup and on every load of `/lab/analytics` (`returningVisitors` for the current week), so a cohort's figure is current, not a week behind. `first_week` and `week_start` are both `timestamptz` and read through the same `ms()`, so the closed-week comparison matches. No new identifier: it uses the existing `analytics_visitors` hash (ADR-075).
- **Sign-in method:** the session claims carry optional `via` (`password` or `google`), checked after the signature. The menu shows "Signed in with …" and whether Google sign-in is on. Invite sessions have no `via`; invited guests see no menu and no sign-in details (e2e in `tests/e2e/lab-gate.spec.ts`).
- **New profile readers:** Stack Overflow (official API, numeric user id), Codeforces (official API; rank is text, so it is left out) and dev.to (public API). Each stores numbers only, shows "–" for a missing one, and fails with a short reason like the others (ADR-076).
- **Speed Insights declined:** `@vercel/speed-insights` would send every visitor's readings to a third party and add a script and CSP entry. The site's own collector already measures LCP, so INP and CLS were added to it (above). The owner chose this.

#### ADR-078, Dashboard shape (lab redesign task 4)
- **Changed API:** `buildDashboard` (`src/core/analytics/dashboard.ts`) also takes `cohorts`, `lastClosedWeek` and `pages` (every public page, from `src/core/content/publicPages.ts`). All call sites are updated in the same task.
- **Removed fields:** `top.pages` (replaced by `pages`), `totals.returningVisits` (replaced by retention), `totals.avgTimeMs` (replaced by `avgPageMs`).
- **Added fields:** `change` (fraction against the previous window, null unless days cover both), `since`, `totalsFrom`, series points with `key` and `visits`, `pages` (every public page with `avgMs`, null when no leave was recorded), `retention`, `vitals` (by region and page), `noLcp`, and `totals.avgVisitMs` / `totals.avgPageMs` (null when the divisor is 0). `speed` (load-speed bands by continent) and `SPEED_LABELS` were removed in task 8, once the page showed the vitals instead; nothing else used them. The stored summaries keep their `speed` buckets (no schema change), which no view reads now. The old "load speed by continent" history is not resurfaced: the stored weeks table is empty in production, and LCP by region replaces it from here on. Speed and the Pages card's average time say "Counted from <since>" when the range starts before the daily totals (and with them per-view vitals and page time) began.
- **Ranges:** `7d`, `30d`, `90d` (new) and `all` (364 days, so 52 weeks for retention). A range of N days is the N UTC days ending today.
- **Figure totals:** once daily totals cover the window, views, visits and emails count the window's exact days, so a figure equals the sum of its daily series. Pages, countries, devices, refs, projects, time and vitals exist only per week, so they use whole weeks and months. `totalsFrom` names the first day those cover when it is earlier than the window. Under `all`, totals include the older months, because "all" means everything.
- **Ruling (controller):** the series is all days or all weeks, never mixed, because a mixed series would be spaced unevenly. `since` tells the owner where daily totals begin.

#### ADR-078, Lab shell (lab redesign tasks 6-7)
- **Decision:** the lab gets the approved mockup's bare shell: a left menu and the page, with no site header and no footer. `BaseLayout` gains `chrome?: boolean` (default `true`). With `chrome={false}` it leaves out `<Nav>` and `<Footer>`, and wraps an `aside` slot and `<main id="main">` in `.site-frame`. It keeps the head, `ClientRouter`, `bootShell`, `OwnerMark`, the loader, toasts and the skip link. `LabLayout` is the only caller.
- **Skip link:** the menu goes in the `aside` slot, outside `<main>`. So "Skip to content" (`#main`) lands on the page, not the menu, without a second target.
- **Unchanged pages:** with the default, BaseLayout's markup is byte-identical. The frame CSS (`.site-frame`, `.site-main--bare`, which zeroes `--nav-h` and its padding) lives in `src/ui/lab/kit/lab.css`, not `shell.css`. So no other page's CSS changes.
- **Way back:** the lab brand at the top of the menu links to `/` ("Lab — back to the site"). Invited guests have no menu, so they get a slim top bar with the same link.
- **Scripts in `src/ui`, not behaviors:** the DotLine tooltip (`src/ui/lab/kit/dotline.ts`) and the menu toggle (in `LabNav.astro`) are page wiring for one component's own markup. They read the data the component wrote (`data-points`, `aria-controls`) and exist only on lab pages. They are not reusable enhancements attachable to any element by `data-behavior` (CLAUDE.md §3). Each one sets up per page and cleans up on Astro's swap events, like the heatmap (`src/ui/lib/heatmap.ts`). The chart geometry they depend on is framework-free and unit-tested in `src/core/lab/kit.ts`.
- **Alternatives:** keep the site header above the lab (it does not match the approved shell, and it would put two menus on screen); a `skipTarget` prop pointing into the page (the menu would still sit inside `<main>`).
- **Every lab page on the shell (Task 7):** all lab pages but analytics (rebuilt in Task 8) use `LabLayout`; forms keep their fields, names, actions and methods. Additive kit props, no call site changes: `LabCard` gains `level?: 2 | 3` and `href?` (the title becomes a link stretched over the card, for overview tiles); `DotField` gains `max?` so the 14 hour columns share one scale.
- **Overview links:** the overview no longer repeats Analytics, Profiles and Hours as tiles, because the menu (always present on `/lab`, which only the owner can open) gives them. UI lab, Embed template, Agents and ML stay as tiles because their text says more than the menu does.
- **Login:** `/lab/login` is outside the gate, so it is not on `LabLayout`. It keeps the site's header and footer, which the shell specs pin, with a kit card and pill buttons inside. It imports `lab.css` for the roles.
- **Guest bar:** the guest's top bar row is held by child selectors in `lab.css` (`.site-frame > .lab-topbar`), which outrank single-class and scoped rules. So the stacking does not depend on stylesheet order.
- **DotLine tooltip:** the tip is `aria-hidden`. A persistent visually hidden live region announces the value, because text written into a region that was hidden a moment before may not be announced.
- **Analytics on the shell (Task 8):** `/lab/analytics` uses `LabLayout` (wide), with the range pills in its `actions` slot. The view is split into `src/ui/lab/analytics/*.astro` parts (figures, views, pages, retention, ranked lists, speed) under ~250 lines each. No kit props were added. `?pages=least` (anything else is the default, most visited) reverses the Pages card; `range` and `pages` travel together in every link (`src/ui/lab/analytics/query.ts`). Number wording (durations in human units, whole percents, "–" when not recorded, region and country names) is framework-free in `src/core/analytics/display.ts`, unit-tested.
- **Heat map pills:** the heat map's page `<select>` became a group of radio pills, like its device choice, as the mockup shows. Behaviour is unchanged: choosing a page or a device reframes the page and redraws the cells (`src/ui/lib/heatmap.ts` reads the checked radio instead of the select). Radios, not links, because the choice is client-side and needs no reload.
- **Week-based note:** when `totalsFrom` is set, one line above the figures says which cards count from that day (with the year under "All"); the daily chart's own note says "Daily from <since>". The headline totals (views, visits, emails) are week-based too whenever the series is not daily or the range is "All" (buildDashboard uses daily totals only when they cover the window). Then the note names them as well, and the totals read "since <date>" instead of "in 30 days" (`totalsSince` in `src/ui/lab/analytics/query.ts`). Continents stay as a fifth ranked list (the owner's rule: no unrelated component removed). Speed band percents use largest-remainder rounding (`splitPercents`), so each row sums to 100. The Most / Least links end in `#pages`.

### ADR-079: Lab analytics, round two: conversions, channels, engagement, scroll, errors and a glass dashboard (2026-12-20)
- **Why:** the owner found `/lab/analytics` vague and hard to read, and gave a prioritised list of what a portfolio should track. This round adds what the site could not see yet and lays the page out around the questions that matter: is the site bringing contact, from where, and is it working.
- **New counts (Tier 1 and 2 of the owner's list):** conversion and outbound clicks by kind (`act` events: `resume`, `email`, `linkedin`, `github`, `demo`, `repo`, `out`); UTM tags (`utm_source`, `utm_medium`, `utm_campaign`) on a visit's first view; one channel per visit (`core/analytics/channels.ts`: a UTM tag wins, then the referrer, else direct); landing pages; engaged page views (on screen 10 s or more, GA4's threshold, counted per page view because the site has no session ID); pages per visit; scroll depth per page (`scroll` on the leave event, kept as counts past 25/50/75/90%); missing pages (404.astro marks itself) and script errors per page (`error` events, one per kind per view, never the message).
- **Not done, on purpose:** Search Console, uptime, exit pages, navigation paths, browser/OS, session recordings, rage clicks (need a third party or a session ID, or are low value for a portfolio).
- **Link kinds:** `core/analytics/links.ts` classifies a clicked link; an external link on a project page counts as that project's demo unless it is a GitHub repository; an element can name its kind with `data-track="…"`. Only the kind is sent.
- **Storage:** no schema change: the new events are rows in `analytics_events` like the others; summaries gain `acts`, `channels`, `campaigns`, `landings`, `engaged`, `scroll`, `errors` (v3). `readSummary` reads older summaries with those empty, so old weeks show "–" or empty lines, never errors. All new figures are week-based, like pages and countries, so a rate never mixes daily and weekly counts.
- **Dashboard:** glass cards on a dot grid with two slow orbs (`analytics/glass/`). Two sides behind one switch: **Audience** (page views with visits, come-back, pages per visit; conversion rings, full at 5 per 100 visits with a second lap past that; sources; engagement; devices; landing pages; countries; plain-language notes) and **Site health** (a 24-segment Web Vitals gauge, problems, scroll depth, projects, pages, come-back weeks, referrers, speed detail, heat map). The health side turns the lab's accent roles amber (cyan for audience), all from tokens. Both sides are server-rendered; the other is `hidden`. Without JS the switch links load `?view=health`; with JS, `modeSwap` swaps in place, cards leaving and arriving through a blur in order of distance from the switch, and the address and range links keep the side. `glassLight` lights the grid and each card's rim under the pointer and tilts the card (fine pointers; no tilt under reduced motion). Big figures use the existing `counter` behavior. The old Figures and Views parts are gone (their wording moved into Traffic).
- **Notes ("What stands out"):** fixed rules in `core/analytics/insights.ts`, not a model; a note appears only when its figures exist and, for shares, after at least 10 visits.
- **Columns:** container queries on the stage (12 / 6 / 1 columns), because the lab menu takes part of the viewport.
- **Public API changes:** `pageQuery(range, order, view?)` (new optional `view`); `RangePills` and `Pages` take an optional `view`; `LabCard` has a new optional `icon` slot; `Sender.pageView` takes optional UTM tags and `leave` an optional scroll share; `Sender.act` and `Sender.error` are new. All additive; every call site updated.
- **Dev sample:** `/lab/analytics?sample=1` in `astro dev` only renders made-up visits (`core/analytics/sample.ts`, seeded, through `summarize`), labelled as sample data, to see the layout before real visits exist.
- **Privacy:** `/privacy` now lists scroll depth, campaign tags, link kinds and missing-page or script-error counts. Still no IP, user agent, full link or message is kept. No new dependency, no third-party request, CSP unchanged.

### ADR-080: Lab analytics: movable cards, a hideable sidebar, refresh and CSV export (2026-12-20)
- **Why:** owner review of ADR-079. Conversions and Sources left blank space stacked under each other; the owner wanted to put the cards that matter most first, hide the lab menu like Claude's sidebar, refresh the figures and download them.
- **Layout:** Conversions and Sources share a row (6 + 6 of 12 columns, 3 + 3 of 6). They are still two separate cards, made compact: smaller rings (2 × 2 when the card is narrow) and shorter notes. Page views sits beside the notes (8 + 4), and Engagement, Devices, Landings and Countries share a row (3 each). The default order is the cards' `data-default-order`. The cells moved to `analytics/glass/cells.ts` and are rendered by `glass/Panel.astro`.
- **Moving cards:** a new behavior, `reorder` (`core/behaviors/reorder.ts`, pure helpers in `reorderOrder.ts`). Each card has a grip at its top edge (shown on hover or focus, always on touch screens). Dragging the grip over another card puts the dragged card in that card's place, and the others shift along with a FLIP slide, as icons do on a phone home screen. Arrow keys on the grip move a card one place; Escape while dragging puts it back. A polite live region says where a card went. The grid uses `grid-auto-flow: dense`, so mixed widths leave no holes. Pointer events, not HTML5 drag and drop, because HTML5 drag and drop has no touch support and no control over the dragged image. Reduced motion: same result, no slide.
- **Saved where:** a cookie per side (`lab_layout_audience`, `lab_layout_health`, path `/lab`, one year, SameSite=Lax), not localStorage. The server reads it and renders the cards in the owner's order, so nothing jumps after load. The order holds ids only. Unknown ids are dropped, and a card added later goes after the card it follows by default (`applyOrder`). "Reset layout" clears both sides.
- **Hideable sidebar:** a button at the top of the lab menu ("Hide sidebar") slides the menu off to the left (a negative margin, so the page widens; then `visibility: hidden`, so nothing inside it takes focus). A "Show sidebar" button appears at the start of the page header and gets the focus. Kept in the `lab_nav` cookie and rendered by the server (LabNav's new optional `collapsed` prop), so there is no flash and no inline script (the CSP hashes inline scripts). On phones (under 760px) the existing Menu button applies and the hide button is not shown.
- **Refresh and CSV:** two buttons beside the range pills (`analytics/Tools.astro`). Refresh is a link to the same address (the icon spins until the next page). The side switch keeps it on the current side. CSV links to the new gated route `/lab/analytics.csv?range=…`. The middleware covers it like every `/lab/**` path, with no-store and noindex. It returns `section,item,metric,value` rows (`core/analytics/csv.ts`): summary, the daily or weekly series, conversions, channels, campaigns, landings, pages, ranked lists, scroll depth, errors, Web Vitals by region and page, and come-back weeks. A figure that was not recorded is an empty cell. A cell that starts with `= + - @` is prefixed with `'`, so a spreadsheet does not run it as a formula. The page and the export load through one helper (`ui/lib/analyticsDashboard.ts`), so they always agree. Opening either one runs the same catch-up rollup as before.
- **Public API changes:** `AnalyticsDashboard` gains optional `layout`; `LabNav` gains optional `collapsed`; new behavior name `reorder`. All additive. The old inline loading code in `pages/lab/analytics.astro` moved into the helper. No new dependency.

### ADR-081: The whole lab on the glass stage; the mock Agents and ML pages removed (2026-12-20)
- **Why:** the owner asked for the rest of the lab to follow the analytics redesign (ADR-079, ADR-080), and for anything the lab doesn't actually do to go, naming Agents and ML.
- **Removed:** `/lab/agents` (a mock agent run as a timeline) and `/lab/ml` (a mock lap-time predictor), their menu links and icons, the overview's "AI and agents" tiles, `AgentTimeline`, `LapPredictor`, `lapPredictor.ts`, `core/ai/agentRun.ts`, `core/ai/inference.ts`, `src/lab/agents/sample-run.json` and their tests (`lab-ai-demos.spec.ts`, `agentRun.test.ts`, `inference.test.ts`). The AI terminal stays: it is real behind the `aiChat` flag, and its row in the overview's flag panel shows and toggles it. `docs/FUTURE_AI.md` keeps the plan for both, with a note.
- **Kept:** UI lab and Embed template, both working tools (the component playground and the sub-project mounting template). The `lab-sample` project stays too: it is placeholder content, but the lab's project page and gate tests depend on a `visibility: lab` project.
- **Glass stage, lab-wide:** the dot grid, the two drifting orbs, frosted cards and the pointer's rim light and tilt moved from the analytics dashboard into `kit/stage.css`, applied by LabLayout to every lab page (`.lab-page` carries `glassLight`, with `.lab-card, .profile, .lab-figure` as its cards). The old single radial `.lab-light` is gone. The analytics Site health side still turns the accent amber, now for the whole page (`.lab-page:has(.gstage[data-mode='health'])`), orbs included. `glass.css` keeps only the dashboard's own layout.
- **Shared parts:** `GlassIcon` moved to `kit/`. New `kit/Grip.astro` and `kit/ResetLayout.astro` (with `kit/sortable.css`) carry the `reorder` grip, the lifted-card look and the Reset layout button, for any page. Analytics uses them unchanged in behaviour.
- **Per page:** the overview's tool tiles, Hours' three cards, the Add profile card and Embed's two cards gain header icons (`LabTiles` items take an optional `icon`). Hours puts the day's form and the kinds side by side under the 14 days once its container is 52rem wide. Profiles' cards can be dragged into any order like the analytics cards, kept in the `lab_layout_profiles` cookie and rendered by the server, with Reset layout in the header when there are two or more.
- **Public API changes:** `NavIcon` loses `agents` and `ml`; `LabTiles` items gain optional `icon`; `GlassIcon`'s import path is now `@ui/lab/kit/GlassIcon.astro` (all call sites updated). No new dependency.

### ADR-082: The site's button is a matrix key (2026-12-21, replaces ADR-065)
- **Decision:** every button that goes somewhere (`Action`) and the contact form's send button is a matrix key in the "Ferro" look: a raised dark pill whose label is a dot grid, with white digital rain round the pointer. A press floods it with rain, a dark band slides in, and a word decodes letter by letter. The owner supplied it as a build prompt (a standalone Vite canvas demo). It is ported, not copied: the drawing is sized from the button (every measure scales by height / 96), and the label shrinks to fit the pill.
- **Where:** `src/core/city/action/matrix/` (framework-free: `timeline.ts` is pure and unit-tested, `key.ts` draws, `run.ts` runs one key live and draws only while something moves) and `src/ui/city/ui/MatrixKey.tsx` + `.css`. The canvas overhangs its button by 24 px for the glow and takes no pointer events. Links stay links, the button's `aria-label` stays its name, and the canvas is `aria-hidden`.
- **Words:** `Action` decodes `done`, or the place it leads to ("To About"), its press played 2.5× as fast (`RATE`), then follows the link once the word has locked (`settled() / RATE` + 0.12 s, about 0.5–0.75 s; at once under reduced motion). The owner asked for a faster click (2026-12-21). The contact form decodes "Sending" on submit; its dot label follows the phase (Transmit / Sending… / Message sent / Try again). The two-word re-scramble from the prompt is kept in `slots()` but no button uses it yet.
- **Deviations from the prompt:** Chakra Petch 700 (already shipped) instead of downloading Inter, so no new asset or request; no `?demo` / `?rec` modes; `hsh` multiplies with `Math.imul` so it is exact. Reduced motion: the rain stands still, and a press shows the decoded word for 1.6 s.
- **Legibility (owner review, 2026-12-21):** the first port set the sentence-case label as large as the key allowed, which left small letters two or three dots tall: unreadable. Now the label is set in capitals (like the original's DEPLOY) at a capital of about five dots, as in the original's 6 px pitch for 46 px letters. A label that would fall below 23 px goes on two even lines. A dot lights when the label covers most of a small cross round it, so strokes stay unbroken. Letter dots are a little fuller (2.1 / 6 of the pitch) and the field fainter (alpha 0.08). Keys are 72 px tall (64 px on small screens). Label fitting lives in `build.ts`.
- **Bigger and bolder (owner review, 2026-12-21):** letters go up to 52 / 96 of the key's height (39 px on a 72 px key), with 0.35 × height clear at each end. Two-line labels go up to 0.38 × height, and a label takes two lines below 24 px. A dot lights when the label covers 40% of its cell, measured over the whole cell, so thin bars that fall between rows don't vanish and the letters don't fatten. The label has 0.065 em letter spacing (the hidden sizer text matches). Letter dots are 2.4 / 6 of the pitch at full alpha with a faint glow.
- **Exact copy (owner, 2026-12-21: "copy the reference component design exactly, this is deformed"):** the legibility and bigger/bolder rounds above are superseded. The key is now drawn exactly as the reference: a 96 px tall pill (360 px wide, wider only when a label needs it: label + 64 px a side), its label in Inter 600 at 46 px as given (no capitals, no fitting, one line). The 6 px dot grid starts 5 px in, and a dot lights where the mask's alpha at its centre exceeds 100. Dots are 1.8 / 1.4 px at 0.9 / 0.12, with no glow. The reference's seeded column speeds (two draws per dot), row hashing, original `hsh` and letter pulse are all kept. Where the container is narrower, the button and its drawing scale down uniformly (`run.ts`), as the reference scales its stage. The deformation came from Chakra Petch's stylised K and W on the grid, and from the fitting and spacing changes.
- **Capitals (owner, 2026-12-21):** the dot label is drawn and measured in capitals (`run.ts`), as the reference's DEPLOY. With the exact centre sampling, small letters break up ("Get to know me" read as "Gct to know mr"). The button's accessible name keeps the label as written.
- **Smaller, shorter (owner, 2026-12-21):** on the site the whole key is the reference scaled by `KEY_SCALE` = 0.6 (about 58 px tall, 216 px wide at least), less where a container is narrower; its proportions and dot pattern are unchanged. Labels are one or two words: About me, Experience, Projects, Skills, Contact (`city.json`), and the form's Send / Sending / Sent / Retry. The e2e tests find the buttons by those names.
- **Home page only (owner, 2026-12-21):** the matrix key is used only for the home page's buttons (`MatrixAction` in `ui/Sections.tsx`). Everywhere else the site keeps the departure board of ADR-065: About's contact button, Projects' button and the contact form, restored from main with their original words. `Action` (flaps) exports `PLACES` for `MatrixAction`; nothing else in its API changed.
- **Ferrofluid on the pages (owner, 2026-12-21):** the buttons on the pages over the city (About's contact button, Projects' button) are the Ferrofluid button again, as before ADR-065: `core/city/action/liquid.ts` and `painter.ts` restored unchanged from 3046cef^, and `Action` draws it (one WebGL context per button, violet liquid by night, black by day, plain pill without WebGL). The electric button stays removed. `Action` keeps `done?` (default: the place it leads to). The contact form's Send is a Ferrofluid button too (owner, 2026-12-21): its words are the phase's (Transmit / Sending… / Message sent / Try again), and it surges into "To my inbox" on a press. With that, the flap board (`Flaps.tsx`, `Flaps.css`, `flap.ts` and its test) is unused and removed again. The contrast test skips `.action--liquid[data-drawn]` and `.keyed` again, because their words are drawn on a canvas.
- **Rain at the reference's size (owner, 2026-12-21):** at 0.6 scale the hover rain was 7 px on screen and unreadable. Its glyphs, columns, rows, fall, trail and glow, and the click's band and decoded letters, now use a unit `g` = 1 / scale (`Key.g`). They show at the reference's on-screen size (12 px rain, 28 px letters at most) while the pill, dot label and hover circle keep the scaled size.
- **Dot font (owner, 2026-12-21):** sampling Inter on the 6 px grid drew the same letter differently by where it fell (doubled strokes in B, T, R, I; a stray dot on X; O like D; letters running together). The label is now set in an original 5 × 7 dot font (`matrix/dotfont.ts`): one grid dot per font dot, centred on the grid, one empty column between letters, 3 for a space. Every letter has one shape everywhere. Inter is still used for the rain and the decoded word.
- **Smaller, centred, rim light (owner, 2026-12-21):** the pill is drawn 72 px tall (from 96), 240 px wide at least, with 36 px clear at each end of the label, and shown at 0.55: about 40 px tall. The dot grid is laid from the label, so the label's middle is the pill's middle exactly (before, a 5 px grid origin put it 5 px low and 2 px right). A short strand of light runs round the rim: two CSS layers over the canvas (`.keyed::before/::after`), a conic gradient turned through a registered `--keyed-a`, masked to the ring; one lap is 4 × `--dur-cinematic`, and it stands still under reduced motion.
- **Finer grid, labels as written (owner, 2026-12-21):** the dot grid is 4 px, not 6, on a pill drawn 60 px tall (200 px wide at least, 30 px clear at each end) and shown at 0.66, still about 40 px tall; the dots shrink with the pitch, so the letters are two-thirds the size. The dot font has its own small letters, with g, j, p, q and y reaching 2 rows below the line, and labels are no longer put in capitals; a space is 4 columns. The rain and the decode are sized by `g`, so neither changed (checked: hover rain and the "TO ABOUT" decode). The decoded words stay in capitals.
- **Inverted (owner, 2026-12-21):** the home page's key is a white pill with black dots (`INK` palette in `matrix/key.ts`; the reference's `FERRO` is kept). The rain, its heads and the decoded word are dark, the decode band is white, the rim's highlight is dark, and the rim strand uses `--well`. Every colour the key draws now comes from its palette (`shade`, `sheen` and `lit` were added; before, several whites were written into the drawing).
- **Dependency:** `@fontsource-variable/inter` 5.3.2 (OFL 1.1), imported in `CityLayout.astro` as `wght.css`. **Why:** the reference is specified in Inter SemiBold, and the site had no Inter. **Alternatives:** the prompt's own font URL (an outside download, not pinned by npm); Chakra Petch (deforms on the grid, which the owner rejected).
- **Removed, then restored:** the flap board (`ui/Flaps.tsx`, `Flaps.css`, `core/city/action/flap.ts` and its test); see "Home page only" above. The design-system `Button.astro` (lab, 404, privacy) is unchanged.

### ADR-083: The home Experience card shows the roles only (2026-12-21)
- **Decision (owner, 2026-12-21: "the experience card doesn't need to show the graphics, only the roles"):** the home page's Experience glass drops the key-figures board (`Figures`: the lamp digits and their capsule) and the Awards and Education lists. It shows every role at once, newest first, on a cyan-to-magenta rail with a node per role: dates (mono), title, team (amber), the one-line summary, and skill tags. It draws from the owner's two references (a dated list with tags; a terminal-style rail with coloured nodes). The old click-to-open accordion is gone: three roles fit, and the full detail stays on /experience. Awards and Education stay on /about and /experience.
- **Schema:** the city's `Role` gains `tags: string[]`, built in `core/content/cityContent.ts` from the role's existing `skills`, each without its bracketed detail (`tag()`, unit-tested). Nothing is invented; no other call site reads `Role` fields that changed.
- **Files:** `Beam` moved to `ui/Beam.tsx` + `.css` (the card light, still used by every glass). `Figures.tsx` / `.css` are deleted; `core/city/card/lamps.ts` is now unused by the UI but kept, with its tests, in case the figures return. `stats` stays in the content (validated against the roles) but nothing draws it now.
- **Billboard (owner, 2026-12-21: "roles only there too"):** the 3D Experience billboard (`world/landmarks.ts`) drops its three figures and lists the roles on a rail like the card: dates, title (wrapped to two lines), team and tags.
- **e2e:** the accordion and key-figure tests are replaced by one that checks the three roles, their dates and tags, and that no figures board is left.

### ADR-084: The home Experience section is a card per role; the timeline card stays behind a setting (2026-12-22)
- **Decision (owner, 2026-12-22: "individual horizontal cards just like the references images", then "Build A"):** the roles are separate wide cards on the lit rail: title left and dates right over a dashed rule, then team, summary and skill tags. The owner picked it from a side-by-side mockup of the current card and two variants. It is up to 710 px wide, which ends just short of the billboard.
- **Setting:** `experienceCard` in `src/content/site/city.json`: `"cards"` (now) or `"timeline"` (ADR-083's single card, unchanged). It is a new required field of the city's content schema, passed through `toCityContent`. No e2e test covers `"timeline"`; `city-nav.spec.ts` checks the cards.
- **Where:** `ui/RoleCards.tsx` + `.css`; `AboutPanel` in `ui/Sections.tsx` chooses.
- **Phones:** the cards are a sideways snap scroller, one card a swipe with the next one's edge in sight, so it does not compete with the up/down swipe between sections. Dates go over the title and the rail is hidden.
- **Short windows:** where three cards don't fit (about 850 px of height or less), the list scrolls and its foot fades until the end is reached (`data-more`, set from the scroll position; a CSS scroll timeline never ends, which hangs the axe and contrast specs that wait for animations).
- **Left out:** the cards can't be dragged aside like the other sections' glass.

### ADR-085: A phone tier, and a page that does not wait for the city (2026-12-22)
- **Why:** the owner found the site slow to load, laggy and pixelated on a phone. Measured on an emulated Pixel 7 (4× slower processor, 10 Mbps): the loading screen stayed for 14.5 s; 7.3 MB came down (2.7 MB of photos, 2.8 MB of models); the picture was drawn at 1.25× or 1× for a 2.6× screen with no edge smoothing. A rewrite in another language was considered and rejected: none of these come from the language.
- **Tier `phone`** (`engine/quality.ts`): every touch device, whatever its power (`detectTier`). Like `low` it has no models, photos, mirror street or lens passes, so it draws straight to the screen; that lets the screen's own multisampling smooth the edges. It draws at 2×. `TierSpec` gains `assets`, `antialias` and `minDpr`; checks for `tier === 'low'` in the engine became checks of what the tier does. `?quality=phone` forces it.
- **Resolution follows the frame rate** (`createSharpness`, `core/city/quality.ts`): below 45 fps it drops by a fifth at a time, to 1.25× at least, and rises again when frames are quick. If two steps in a row bring under 15% more frames each, the pixels were not the trouble (a 30 Hz power saver, a busy processor) and it returns to 2× for good. The first version never came back up, and measuring caught it leaving the picture at 1×.
- **Early page** (`App`'s `early`, touch devices only): no loading screen. The page is there over a still of the same first view (`stills/city-phone-{night,day}.webp`, about 60 KB, also behind the server's loading screen), its sections follow the scroll (`readSections`), and the city fades in when it is built, at the section the visitor has reached. Desktop keeps the loading screen.
- **Day's reflections later:** without `assets`, a visit that starts by night makes them in four pieces once the page has rested, or at once if day is asked for first. The baked sun shadow is 2048² there instead of 4096² (32 MB of graphics memory instead of 128).
- **Alternatives:** changing `low` (weak desktops use it, and could not afford 2×); smaller textures and models for phones (still megabytes, and the full-screen passes would remain); no 3D on phones (the owner wants it).
- **Trade-offs:** phones show the generated towers, with no glow, wet-street mirror or grain. `scripts/capture-stills.ts` makes the phone stills too and takes an optional browser channel; re-run it when the first view changes.

### ADR-086: The site's address is code-hvs.vercel.app, set in one place (2026-12-22)
- **Decision (owner, 2026-12-22):** `code-hvs.com` is not being bought for now; the site stays on `code-hvs.vercel.app`. Until this change its canonical links, sitemap, robots.txt and share images all named the unregistered domain.
- **One source:** `domain` in `src/content/site/profile.json`. `astro.config.mjs` (`site`), the invite script and the SEO e2e test read it, and robots.txt is now a prerendered route (`src/pages/robots.txt.ts`) instead of a file in `public/`. The contact emails say "your portfolio" instead of an address.
- **To move later:** set up the domain (DEPLOY.md §3), change that field and its unit test, deploy.
- **Alternatives:** Vercel's `VERCEL_PROJECT_PRODUCTION_URL` (follows the domain by itself, but ties the build to the host and is missing locally).

### ADR-087: Mid-range graphics cards: quality that follows the frame rate all visit long (2026-12-22)
- **Why:** on a friend's RTX 3050 the site was slow to open, then choppy and pixelated; on the owner's RTX 5060 it was fine.
- **Causes, measured** (production build, real GPU, frame rate uncapped):
  - The card's time goes on pixels. In the projects section `high` took 6.0 ms at 1×, 17.2 ms at 1.75× (RTX 5060 laptop).
  - `medium` cost the same as `high` at equal resolution (8.9 ms each), so on a 1080p screen stepping down did nothing. The next step, `low`, was 1× with no edge smoothing: the pixelated picture.
  - The frame rate was judged once, on the first view. Projects and contact cost about twice that, and nothing reacted there.
  - An RTX 3050 was given `high`, like every discrete card. So was Intel UHD 620.
  - The models were asked for only after the sky was painted, and the loading screen covered the page until all was built.
- **Decision:**
  - **`governor.ts`** replaces the one-off FPS probe: fewer pixels first, then a lighter tier at full sharpness. It aims for 54 fps on a device that has reached 57, 48 otherwise (50 Hz screens), 45 on phones as before. If a lighter tier brings nothing (a 30 Hz power saver), it goes back to full sharpness and stops.
  - **Contact shadows** (a third of the frame at street level and in the studio): half resolution on `high`, none on `medium`.
  - **Edges:** FXAA after tone mapping below 1.5×; multisampling on `low`.
  - **Detection:** entry-level and integrated cards (`MID_GPU`) start at `medium`; all Intel HD/UHD at `low`. Firefox's "or similar" names are ignored. The detection context asks for the fast chip, as the engine does.
  - **Opening:** photos and models are asked for first, together. Every tier but `high` has the early page of ADR-085, over the desktop still.
- **Result:** projects at 1×: `high` 6.0 to 4.5 ms, `medium` 5.7 to 3.5 ms; contact: 6.1 to 5.1 and 6.3 to 4.0. A stand-in for a 3050 (its name, 2.7 times the pixels of 1080p on the 5060, 60 Hz) went from 42 fps in projects to 60. On a cold visit with a 3 times slower processor and 20 Mbps, that card's page can be used after 0.9 s instead of 9.8 s; the city itself still takes about 10 s. Not tried on a real RTX 3050.
- **Stills:** `city-{night,day}.webp` were re-made from `medium`, the tier that fades in over them.
- **API change:** `createFpsProbe` is gone; `TierSpec.minDpr` is required and `TierSpec.ao` is new.
- **Alternatives:** KTX2 textures and smaller models (graphics memory and triangles are not what is slow here); upscaling libraries (a dependency); always starting at `medium` (strong cards would lose the look).

### ADR-088: A page that opens leaves the focus with a visitor already in it (2026-12-22)
- **Problem:** `CityPage` moves the focus to its Back button in an effect, which React runs after the page is on screen: about 60 ms later in WebKit here. Whoever had reached a field by then lost the focus, and what they typed next was dropped. It showed as `contact.spec.ts` failing now and then on WebKit (9 of 48 traced loads), always on the first field used. It is not a Safari bug: the new tests failed in Chromium too.
- **Decision:** the page takes the focus only if it is not already inside the page. The project wall had the same gap: a project focused by name before the wall existed was ignored, so `WallView` now makes the wall in a layout effect, before the page shows.
- **Alternatives:** focusing in a layout effect too (it would change the order against the menu, which hands the focus back as it closes); making the tests wait longer (it would hide the bug).

### ADR-089: What kept the WebKit e2e jobs red (2026-12-22)
- **Analytics was never broken in Safari.** WebKit sends the beacon and the server gets its whole body (checked against a plain server, nothing intercepted). Only the tests were blind: Playwright's WebKit gives `postData()` as null when a beacon's body is a `Blob`, so `analytics.spec.ts` counted no events. `send()` now passes the string itself, which Playwright can read. A string goes out as `text/plain;charset=UTF-8`, and `/api/collect` reads the body as text whatever its type. **Alternative:** reading the Blob inside the page from the test; more test code for the same bytes.
- **Cards briefly too short (`responsive.spec.ts`, flaky):** the matrix key's canvas had no size in CSS, so until its script ran it was a bare 300 × 150 canvas sticking out of the Projects and Skills cards. It now starts at the size of its key plus the margin.
- **The project wall ran slow on slow machines (`projects.spec.ts`):** each frame counted as 50 ms at most. CI's WebKit draws one about every 290 ms, so a slide took some six times as long and a click on the middle screen found it still moving and did not open it. The cap is gone: the easing is exponential and cannot overshoot. A new test runs the wall at 2.5 frames a second.
- **Windows only:** Playwright's Windows WebKit build crashes at desktop width in the native view transition from the 404 page to /privacy, so that one test skips itself there. It runs on Linux (CI) and on the iPhone profile.

### ADR-090: The city is built in two stages, the opening view first (2026-12-22)
- **Why:** the first picture waited for everything, though more than half of the materials (studio, race car, project cards) and about 2.9 MB of files (street photos, sofa) are not in it.
- **Decision:** `createEngine` calls `ready` once the opening view is drawn. The rest follows a piece a frame while the page rests, or at once when the visitor heads for it: programs, street and metal photos, sofa, night reflections, sun shadows, day reflections.
  - Late objects stay in the scene with their lights counted, and the photos start as one-pixel textures, so no material changes its program later (ADR-073).
  - Until the studio, car and cards can be drawn, the camera goes no further than the experience section. Day and the day/night brush wait for the day reflections.
  - One stage as before when the page opens on a section, is already scrolled, or opens by day (by day: two since ADR-091).
  - The governor doesn't count frames in which the second stage worked.
- **Result:** cold visit, 3 times slower processor, 20 Mbps, RTX 5060 laptop, 2 runs each: city shown after 7.2 to 7.5 s instead of 9.5 to 9.7 (`medium`), 6.2 to 6.6 s instead of 8.4 to 9.0 (`high`). The total work and download are the same.
- **Cost:** on that slowed processor some frames of the first 2 to 3 s take 0.1 to 0.25 s; at full speed the longest was 67 ms.
- **Alternatives:** shipping the reflections as files (a bigger download, to be re-made with every scene change); unloading sections behind the camera (memory is not the limit).

### ADR-091: The city opens by day, and its scroll bar follows the time of day (2026-12-22)
- **Decision (owner):** a first visit is by day. Night is one switch away, and a choice made with the switch is still remembered. Only `night` in `neon-deck:theme` means night; nothing stored, or storage blocked, means day. This replaces the "dark theme everywhere" rule in CLAUDE.md for the city; the lab, privacy and 404 pages stay dark.
- **Shared constants:** the storage key and the browser-bar colours are in `src/core/city/theme.ts`, for the server's first paint and the switch alike. The inline script changed, so its hash in `vercel.json` did too.
- **Both times of day load in two stages now** (ADR-090 did it for night only). The visit's own time of day is lit and shown first, the other one is made last. By day the first stage also bakes the sun shadows, without the studio and the car, which are specks in the opening view; the second stage bakes them again with both. City shown by day, before and after (RTX 5060 laptop, slowed processor, 2 runs each): `high` 7.2 s, now 5.7; `medium` 7.3 to 8.4 s, now 5.7 to 6.6; `phone` 6.3 to 7.7 s, now 5.6 to 6.8. That is as fast as by night.
- **API change:** `EngineOptions.day` is a function, asked when the city is lit: a switch turned while the city loads still counts. After that, the other time of day waits for the end of the second stage.
- **Scroll bar (`scrollbar.css`):** a slim handle in the accent colour, magenta when pointed at, for the city's page and the pages over it. Firefox gets a thin bar in the same colours. Touch screens and forced colours keep the system's bar. The pages' veil stops at the bar; it was drawn over it.
- **Tests:** the axe checks run by day, with four pages by night. The 3D tests start by day too: drawn in software that takes 3 s here, as by night (16 s before the two stages).
- **Alternatives:** following the visitor's system setting or clock (the owner asked for day).

### ADR-092: The home page names the roles, the About page tells them (2026-12-22)
- **Decision (owner):** a role's card in the city has only its title, team and dates. `/experience` has the full sentences of the resume (`bullets`) and the skills, where it used to repeat the cards' summary. On phones the work is folded behind a "What I did" button, open when the link names that role.
- **Content API:** `Role` gains `work: string[]`. `text` and `tags` stay, for the billboard and the timeline variant.
- **Phones:** the short cards all fit, so they are stacked there too; the sideways swipe is gone.
- **Bugs fixed with it:**
  - The cards had no gap and their button let clicks through to the skills tower: ffb9a50 renamed the classes in the markup but not all of them in the CSS. Two e2e tests now click the button and measure the gap.
  - The day/night brush turned the cards over whole, as they were not among the pieces it cuts (`overlayTwin.ts`). `.role-cards` is one piece, because each card's rail is drawn outside its own box.
  - The brush cut the last letter of the name in half on wide windows: the word is wider than its column, and a mask ends at its element's box. The box is now at least as wide as its longest word.
  - A landmark's "click to travel" label stayed on screen when the pointer moved onto the overlay: `Picker` dropped the target without reporting it.
- **The skills tower** can't be hovered or clicked while the experience section shows: it stands right behind the cards.

### ADR-093: Beside the project gallery, what the front project does (2026-12-22)
- **Problem (owner):** the Projects section listed the same five cards the 3D gallery shows. On a laptop two of them were out of sight, and on a phone the list left the gallery little room.
- **Decision (owner's pick of three layouts):** the list gives way to one small moving drawing of the project at the front: boards becoming one, a LiDAR sweep fused with the cameras, a noisy recording made clean, a job posting read and tracked, a page fitting each screen. The gallery is unchanged. Turning it changes the drawing, and the card's five numbers turn it.
- **`src/core/city/demo/`:** `scenes.ts` has a pure function of 0…1 for each `card.visual`; `run.ts` plays it on a canvas only while the section shows. Under reduced motion it shows the result. The drawings illustrate and claim nothing the resume doesn't.
- **Screen colours:** dark by day too (`--monitor`), like the gallery's own drawings, so the projects' colours and the day/night brush work without a second version.
- **Phones:** no numbers, as the gallery's buttons are right below; the screen is lower and the heading smaller.
- **Without 3D** there is no gallery to repeat, so the full list of cards stays.
- **Content:** `card.demo` is a new optional sentence (up to 80 characters) under the drawing; the tagline stands in for it.
- **Alternatives:** a large index of names (little that is new); a race track with a stop for each project (says little about them).

### ADR-094: Small scrolls add up to a section, and larger dots on the matrix key (2026-12-22)
- **Changed by ADR-139:** at Experience the same push moves one role at a time; between sections it is as it was.
- **Problem (owner):** small turns of the wheel and small swipes changed nothing in the scene. Measured: 19 notches from one section to the next, of which the first 7 to 9 showed nothing, and stopping part-way left no section on screen. On a phone, three 40 px flicks in a row all sprang back, and a swipe on a card never moved the page.
- **Decision:** `engine/push.ts` adds pushes up. Three notches of a wheel, or two swipes on a touchpad or a phone, less than 1.2 s apart, call the same `scrollToSection` as the rail. They are counted, not measured: at first 150 px was enough, and the owner found one swipe to a section far too fast. One push alone moves the page inside its section and never out of it.
- **During a flight** the wheel is held, so a coasting touchpad or a long spin is one move and not three. Pushing the other way turns back.
- **Slow scrolling** is not stuck: at a section's edge the count no longer lapses. A page left between two sections goes to the nearer one.
- **What scrolls by itself keeps its scrolling:** a gesture that begins on a card with more to show that way belongs to the card until a pause. A card with no more to show passes it on, on phones too.
- **Not touched:** the scroll bar, the keys, pinch zoom, the page without 3D, and the pages over the city.
- **Matrix key:** the letters' dots grow from 1.8 to 2.75 (on the reference's 6 px pitch), so they nearly touch, at full strength; the grid's shrink to 1.2. The background stays, as the owner asked if this was enough.
- **Alternatives:** a shorter page (a notch would still show nothing, and the flights would be rushed); CSS scroll snap on desktop as well (a notch springs back, as it did on phones).

### ADR-095: About opens with one screen, its map stays put, and the pages end with a strip (2026-12-23)
- **First screen (owner):** the line "I make slow things fast and messy data useful." is gone. The introduction is the heading, the story stands under it and lights up word by word by itself (`Statement` no longer follows the scrolling), and the activity chart ("Where my time goes", or GitHub's until hours are recorded) is beside them. The chart says what the words can't, how the time is really spent, so the page then goes from the place to the work without a stop. On phones it comes after the words.
- **Map:** `HomeMap` has one pinned screen. The words of the three places swap in one spot, and the camera flies all the way at each change, however little was scrolled. A place takes `--turn` of scrolling (at most 320 px, about three notches, as in the city), and the next one leaves the map. Without WebGL the three texts stand one under another.
- **Strip (`PageFoot`):** ends About (with Experience and Skills, which are parts of it) and Projects: an invitation, email, GitHub, LinkedIn, résumé, privacy, copyright. Contact has only the last two, as it is the way to get in touch. The city, the header and the menu have none.
- **Content:** `about.intro.title` is removed and `copy.footer` added. The page without JavaScript is headed "About" and the name.
- **Alternatives:** CSS snap points for the map (a small turn of the wheel springs back, ADR-094); keeping the chart lower with only its total on top (the same thing twice).

### ADR-096: The owner sets whether the site opens by day or by night (2026-12-23)
- **Decision:** `/lab/ui` has a Day / Night dropdown that saves the default for every visitor (table `site_settings`, `POST /lab/theme`, only a session for the whole lab). A visitor's own choice (localStorage) always wins, and the default is never written there. Without the database or the table, the site opens by day. Amends ADR-091, where a first visit was always by day.
- **How a prerendered page learns it:** an inline script (`bootTheme`, `core/city/theme.ts`, allowed by its CSP hash) asks `GET /api/theme` only when nothing was chosen, and holds the paint (`data-theme-wait`) until the answer, for 800 ms at most, then day. A late answer is ignored. The app starts after it, so the city is built once, for the right time of day. The answer is cached at the edge for 60 s, and served while being refreshed for 120 s more.
- **Alternatives:** building the default into the pages with a redeploy on change (needs a deploy hook and Vercel settings, and takes minutes); routing middleware or server rendering to write it into the HTML (no wait at all, but a function or database read in front of every public page); painting day at once and switching when the answer comes (a visible flip); remembering the last default in the browser (stale after a change, then flips).
- **Cost:** a visitor who has not chosen sees a blank page until the answer arrives, even while the default is day. They are asked on every page load.

### ADR-097: Halcyon takes the place of the neon-deck city (2026-12-25)
- **Changed by ADR-139 and ADR-145:** the billboard is a thread of roles on a tower of black glass, and the city is built of glass and metal.
- **Decision (owner):** try the owner's second city, Halcyon (a retro-futurist Art Deco one, its own repository), in this site. `src/core/city/halcyon/` holds it, `public/halcyon/` its files. `src/core/city/engine/` keeps the four names the rest of the site imports and passes them on, so the panels, routes, pages, menu and forms are as they were.
- **What went with the old engine:** the day and night brush and its copy of the overlay, the gallery of glass cards (`orbit.ts`, its palette and its HUD), the frame rate governor and `push.ts`: the city has its own of each, or no use for them. Their unit tests went too, and the browser test that kept the name clear of the brush.
- **What the page changed:** `ProjectLayer` (once `OrbitShowcase`) only holds the project page; a click on the city's front panel opens it. `ProjectDemo` and the panels follow each other through `engine.projects`. While the city runs on a wide screen, Experience and Skills are strips (`live.css`): the city's billboard and tree show the words, which stay in the page for screen readers. On phones the cards stay, because the signs run off the sides there. The city takes the wheel and swipes itself, so the phone's snap stops are gone.
- **Dependencies:** `three` and `@types/three` 0.187 to 0.188, which the city is written for (WebGPU renderer, with WebGL 2 where there is none). New: `ktx-parse` (reads the city's compressed textures; the alternative, three's `KTX2Loader`, brings a WebAssembly transcoder that the files do not need) and `@fontsource/federo` (the lettering on its signs; without it they fall back to a serif).
- **Costs:** about 35 MB of files in the repository; measured on the built site, a visitor on a computer downloads about 8 MB before the city is live and 19 MB in all, one with a phone's screen about 6 MB. Browsers without WebGPU wait some 15 s on a first visit, reading the page meanwhile.
- **Open for the owner:** The overlay is still cyan and magenta over a city of brass. The old files in `public/models/` and `public/textures/` are still there, so that going back is one revert.

### ADR-098: The rest of Halcyon's own page (2026-12-25)
- **Changed by ADR-141:** the keys, the mouse, the views and the speeds of free flight are new. F, P and Escape stay. The way in through the clouds was replaced by ADR-105, and that by ADR-138.
- **Decision (owner):** what Halcyon's own page offers and ADR-097 had left out comes over too: free flight (F), photo mode (P), dusk, the way in through the clouds, the skills' categories, controls that step back after 5 s, the section in the address, the message and memory of the hidden sensors, a still for every section, and sections said aloud to screen readers.
- **How:** the city could do all of it already; `halcyon/port/live.ts` now passes on `play`, `found`, `sectionChange` and `skills.listen`. The panels are `src/ui/city/ui/play/`, in this site's own style. Their words and numbers are `src/core/city/{flight,lens,sensors,arrival}.ts`, with unit tests.
- **Dusk:** the switch has three places and is a slider for assistive technology (it was an on/off switch); a click goes day, dusk, night. The page wears its night colours at dusk (`data-theme="night" data-mood="dusk"`), with more shade behind the title. The site's default (ADR-096) stays day or night.
- **The way in:** once per tab, only at `/` without a section in the address, never with reduced motion; any key, wheel or touch hurries it. The page's words are there from the start. `bootArrival` decides before the first paint, because the first still depends on it; it is inlined with `bootTheme`, so the CSP hash in `vercel.json` changed.
- **Kept in the browser, never sent:** `hvs:sensors` (localStorage) and `hvs:arrived` (sessionStorage).
- **Not taken over:** Halcyon's project dialog (this site has project pages), its header and hero text, the path editor and the review bench.

### ADR-099: The home page wears Halcyon's own style (2026-12-25)
- **Decision (owner):** what the page puts over the city is made like the city's signs (smoked glass, thin double lines, cut corners, Federo in gold and cream), says nothing the city already shows, and stands clear of what each view is about. Design: `docs/superpowers/specs/2026-12-25-halcyon-page-design.md`.
- **How:** `src/ui/city/ui/sign/` has the plate and the button. The `--sign-*` properties are mapped onto the site's own inside `.ui` only, so the detail pages and the menu are as they were; they come next.
- **Gone from the home page (owner's yes):** the dot-matrix buttons (ADR-082 and ADR-094 no longer apply there), dragging a card aside (`core/city/card/drag.ts`), and the moving project drawing while the city runs, whose panels have their own.
- **Alternatives:** restyling only (the repeats and overlaps stay); everything inside the 3D scene (a form and long text there are hard to read, reach and use on phones).

### ADR-100: All content is in one file, `src/content/content.yaml` (2026-12-25)
- **Problem (owner):** changing the site's words meant finding the right one of 18 content files, and some copy (search descriptions, the privacy and 404 pages, the last line of the Projects page) was in code.
- **Decision:** one YAML file with a part per subject and comments that say where each part shows. The old files are gone, so there is no second copy to keep in step. The schemas and what the pages receive are unchanged, except for the copy that moved out of code: `pages` (`pageTypes.ts`) and `city.copy.projectsPage.more`.
- **Why YAML:** it allows comments, and long text and whole Markdown write-ups go in without quotes or escapes. The projects' front matter was YAML already, and its parser (`yaml`) was already installed, so nothing was added.
- **Reading it:** `import x from '@content/content.yaml?part=<name>'` (a Vite plugin in `scripts/content.ts`) puts only that part in a bundle. Importing the whole file is an error: the flags are read in the browser, and lab projects must not travel with them. Only the projects are still an Astro collection, for their Markdown (`projectsLoader.ts`).
- **Mistakes:** the whole file is checked when a build or the dev server starts and at every save (`validateContent.ts`); each problem has its line number. In dev the last good version stays on screen; a build stops.
- **Left out:** `site/activity.json` and `diagrams/` (generated), and interface labels in components. The home page's labels and the menu are being redesigned on `feat/halcyon-city`, so they were not touched here.
- **Alternatives:** JSON (no comments, no multi-line text); TOML (awkward for nested lists); TypeScript (quotes and commas, and `src/content` holds no code); one Markdown file (no structure for lists of settings); a CMS (a dependency and a login to edit one file); generating the old files from the new one (two copies, and the wrong one gets edited).
- **Cost:** the file is about 800 lines, and two branches that change content now meet in the same file.

### ADR-101: Contact opens on its room, with the form behind a button (2026-12-25)
- **Decision (owner, from mockups):** the last stop shows a small plate with the address and "Write a message", on phones too. The form opens in the window at the left, so that the Herald, the monitors and the desk stay in view. Amends ADR-099, where the form hung in the middle window.
- **How:** one form, shut away or open (`ContactPanel.tsx`), so nothing typed is lost; typing in it while the city is being built opens it. It shuts by Close, Escape, or by leaving the section with nothing typed. Without 3D it stands open in the page.
- **Alternatives:** the open form in the left window (in view at once, but covers the skyline all the time); a low strip along the floor (does not fit short windows).

### ADR-102: Flying and photographing only on a computer, for now (2026-12-25)
- **Decision (owner):** phones offer neither, by button or by key. The code and its touch controls stay, to be worked on later: `src/ui/city/ui/play/useOffered.ts` is the one switch. It leaves out every touch device, and any window narrow enough for the phone's layout.

### ADR-103: Local browser tests draw the city on the graphics card (2026-12-25)
- **Decision:** on the owner's Windows computer Chromium and the Pixel 7 profile use the graphics card (`playwright.config.ts`). CI has none and draws in software as before; `E2E_SOFTWARE=1` does the same locally.
- **Why:** nearly all the time went on drawing the city in software, at up to 5 s a frame. No test was removed. Fixed waits of 15 and 20 s became "six more frames, and at least three seconds" (`drawn`).
- **On CI:** the 3D tests took over 74 minutes there and some never got a picture in time (6 s each at 1280 px). Now four jobs share them, and the city is drawn at a quarter of the page's resolution (`fixtures.ts`), except in the tests of the picture itself and of the wheel (`everyPixel`). A failed test is tried once more, not twice.
- **Alternatives:** one loaded city shared by several tests (quicker still, but a fault in one test spoils the next).

### ADR-104: The pages over the city and the menu wear its style too (2026-12-25)
- **Number:** ADR-100 on its branch, and in the commits made there.
- **Decision (owner):** the lettering, colours, plates and buttons of ADR-099 on About, Experience, Skills, Projects, the project pages, Contact and the menu; layouts, words and features as they were. Design: `docs/superpowers/specs/2026-12-25-halcyon-pages-design.md`.
- **How:** `.about` and `.metro` map the site's older names (`--display`, `--cyan`, …) to the signs', and the drawings read their colours from `about/shared/theme.css`. Plates are dark at every time of day, so nothing on them has a day version; text outside them follows the time of day.
- **The owner's four calls:** the Ferrofluid buttons go (ADR-082; the code stays), the violet drawings become the Herald's teal, plates are dark by day too, and the menu's four station colours become gold.
- **Alternatives:** colours and lettering only (white cards and soft buttons still look foreign); rebuilding the pages round the city's scenes (they were redone days ago and work well).

### ADR-105: The city clears through the name, and headlines in Archivo (2026-12-25, on the branch `feat/through-the-name`, not merged)
- **Changed by ADR-138:** gates of smoked glass and brass take the place of the flight through the name (the letters in the mist and on the canvas, `sheet.ts`). The mist, the headlines in Archivo, the accent, the plates and `setBack` stay.
- **Decision (owner, from mockups):** a first visit begins as mist in the colours of the city's own view. The name stands in it, fills as the city loads, turns to clear glass, and the visitor flies through it. The home page's headlines are large, in Archivo, on the city's own dark glass. Brass is the accent; teal is a switch (`<html data-brand="teal">`). Plan and mockup: `docs/superpowers/plans/2026-12-25-through-the-name.md`, `docs/superpowers/specs/2026-12-25-through-the-name/`.
- **What it changes:** the name replaces the way in through the clouds (ADR-098), whose code stays, unused by the page. On the home page Archivo and Instrument Sans replace Federo and IBM Plex (ADR-099). The city's signs, the pages over it and the menu keep theirs (ADR-104).
- **Dependencies:** `@fontsource-variable/archivo` (92 KB for Latin: one file has every width, which the headlines move through) and `@fontsource-variable/instrument-sans` (29 KB). The alternative, static files, has no width to animate.
- **The opening:** `src/core/city/opening/` has its timing and the place of the letters, `src/ui/city/ui/Opening.tsx` draws them on a canvas. It opens when the city is there, or after 6.5 s onto the picture of it, and the city fades in later. Any key, wheel, touch or the Skip button ends it. Once in a tab, only at `/` without a section, never with less motion asked for. The engine has one new call for it, `setBack(metres)`.
- **The mist:** `src/ui/city/mist.css`, generated by `npm run mist` from the stills: about 1 KB for each time of day and shape of screen. It is the server's first paint and lies under the still pictures, in place of the loading screen, which is gone. The page can be read over the picture on every device now, also the strongest.
- **The sections:** one plate in the lower left, the headline on it. Projects no longer hangs under the front panel (`platePlace` is gone); Skills is a strip along the foot. On phones the roles and the skills are no longer listed beside the city's signs (ADR-099 did): the plates lead to their pages, and the lists stay for screen readers.
- **In the background** a tab neither builds the city nor plays the opening until it is looked at.
- **Names:** the accent is `--brand`; `--accent` already means the tone of a sign.
- **Alternatives:** a flat sheet of colour for the opening (stood against the scene instead of leading into it); lime, cream and soft lime accents; the headlines on blocks of colour (foreign to the city's signs).

### ADR-106: The first screen comes with the HTML (2026-12-26, on the branch `feat/through-the-name`, not merged)
- **Changed by ADR-138:** the server sends the gates (`Gates.astro`) in place of the name in the mist (`Nameplate.astro`). `npm run nameplate` now measures only how wide the name is. The pages' first screens are as described here.
- **Why:** on a phone nothing could be read until the whole app was there: 4.1 to 4.3 s in Lighthouse, where 2.5 s is allowed. The mist alone came at 1.1 s.
- **Decision:** the server sends what is seen first. A page over the city is made from the app's own components (`src/ui/city/firstScreen.tsx`, `renderToString` while the site is built), so it stands where the app will put it. Home has the owner's name in the mist (`src/ui/layout/Nameplate.astro`), where the opening will draw it. Now: 1.1 to 1.2 s.
- **Handing over:** the app (`main.tsx`) starts once that has been painted, and takes it away when its own page stands. What was being read does not come in again (`served`, `type/effects.ts`): no fade, no letters that rise. The scroll position is kept. So are the keyboard's place and a button pressed too early, which does its work then (an inline script in `CityLayout.astro`, allowed by its hash in `vercel.json`). The contact form waits for the app (`inert`), or what is typed would be lost.
- **Rules it brings:** what a page's components read while they load must work without a browser: `media()` for `matchMedia`, `globalThis.siteContent` for the content. `/experience` and `/skills` start further down About, so they have no first screen and still wait for the app.
- **The name:** its letters are measured beforehand by `npm run nameplate`, to be run when the name changes. A unit test says so; without it the opening alone draws the name.
- **Never see-through at first:** Chrome does not count text as shown if it was first painted at opacity 0. The wait for the site's default time of day uses `visibility`.
- **With reduced motion nothing transitions** (`transition: none`, styles.css). It was 0.001 ms on every element before, and Safari's engine now and then stayed at the first moment of one: the page stayed blank until the app came (4 to 8 loads of 90, with the app held back; none of 240 since).
- **Contact** has one layout with the mast and without it: the server cannot know whether there is 3D, and the words must not move.
- **Lighthouse here:** `scripts/serve-build.ts` now compresses text as Vercel does. Before, it sent the main script at 330 KB instead of about 100, and the phone figures (6.5 s) were too high.
- **Alternatives:** a smaller app only (the budget cannot be met that way: the text would still wait for it); React's hydration of the whole city (every part would have to work on the server).

### ADR-107: Each address shows only its own page (2026-12-26, branch `fix/page-structure`)
- **Why:** once the app had started, every page over the city also held the whole home page: its h1 and five sections came first, inert, and the page itself stood outside `<main>`. Google indexes the page as it is after its scripts have run, so all addresses looked alike. `/experience` and `/skills` were both all of About, scrolled down.
- **Decision (owner):** a page opened by its address does not make the home page until it is left (`unseen`, `App.tsx`). The open page is the main landmark. `/experience` and `/skills` show only their part of About, under their own h1; `/about` still has everything.
- **How:** the sections, made late, take their places from the last frame before they are painted. `follow` renders at once (`flushSync`) when it goes home, so the section it flies to is there. Going from the home page to a page keeps the home page, inert, as before: only a direct visit is what a crawler makes.
- **Heading levels:** in a part shown alone they move up one through `aria-level`; tags and looks stay.
- **Alternatives:** canonical links from both to `/about` (gives up two addresses that answer real searches); server-side rendering of the whole app (ADR-106 says why not).

### ADR-108: Titles, descriptions and profile data for search (2026-12-26, branch `feat/search-metadata`)
- **Decision (owner):** each title says what its page holds ("Skills: Python, C/C++, STM32 and CAN"), and each description fits a search result. The words are in `pages.search` in the content file; a unit test holds titles to 65 characters, name included, and descriptions to 165. Technologies are named, sectors are not (fix list, item 15).
- **Home page:** its title gains the city, from the profile. Its description is now its own (`pages.search.home`): the tagline does not say who "I" is.
- **Profile data:** About is a `ProfilePage` (Google lists such pages as a valid use) about the `Person`, who now has a college, an award and skills. `jobTitle` is the first part of the title, and the city and country are apart. A `WebSite` on the home page, and `og:site_name`, name the site after its owner instead of its address.
- **Only what is so:** `award: true` marks a prize among the achievements, so finishing an event is not passed off as one. `affiliation`, not `alumniOf`: the degree is not finished. No `image`: there is no photo, and Google asks for no stand-in.
- **Projects:** `searchDescription` (optional) stands in for a summary that is too long. Only Verse has one.
- **Not done:** `llms.txt`, which Google says it ignores.

### ADR-109: A lighter city for phones (2026-12-26)
- **Changed by ADR-142, 143 and 145:** a phone's river mirrors only the sky, its grand station is a pair of lit doors, and `plain` means one skin to a design, not one stone.
- **Why:** the owner found phones still slow. On an emulated Pixel 7 (4 times slower processor, 10 Mbps, WebGL 2 drawn through OpenGL) the city took about 29 s to show, 70% of it shaders and building in script, and then ran at 7.5 fps with some 1,750 draws a frame. The `phone` tier thinned the traffic and the picture, but built the same city as a computer: 8,400 meshes of near detail in 444 sectors, though a phone never leaves the camera's route (ADR-102).
- **Decision (owner: cut buildings, signs and shaders on phones; computers as they were):** new fields of `Quality` (`engine/quality.ts`). Every tier but `phone` has the values it always had (`WHOLE`).
  - `route`: near detail stands only where the route comes close to it, and crowds only where they can be seen from it. The two cars, the gates and the limit that only free flight shows are not built or not warmed up.
  - `near`: detail from 170 m instead of 320. The tower that frames the opening view keeps 340 (`FRAME` in `skyline.ts`).
  - `band`: all silhouettes in one band, one draw to a design. `plain`: each design in one stone, 44 shapes instead of 60; every building keeps its place and height.
  - `signs`: the 16 neon signs nearest the route, of 51, with coarser tubes. `models` and `cars`: four models of vehicle instead of ten, half the cars.
  - One shadow cascade of 120 m, drawn every second frame; the city's sun map does the rest. A light grid of half the size. Loading frames take at least five materials each: a slow phone used to be given the smallest ones, so it had the most frames.
- **For every tier, with the same result:** a vertex's values are pushed one by one, buildings no longer work out a matrix each frame, and the route's clearance compares squares.
- **Result** (same phone, two runs): the city shows after 17.7 to 17.8 s instead of 26.7 to 29.2, and runs at 15 fps instead of 7.5, with 480 to 690 draws instead of 1,090 to 1,755. Not tried on a real phone.
- **Computers unchanged:** the static geometry (every vertex and every building's place), the inventory and the draws of `high` and `low` are the same as before, compared by hash.
- **Trade-offs:** on phones a few domes are green instead of gold, and buildings between 170 and 320 m have painted windows. `?quality=phone` on a computer still flies, over a city that is plain away from the route.
- **Alternatives:** fewer buildings (the gaps show, and they are cheap once drawn together); no 3D on phones (the owner wants it); one merged mesh for each sector (fewer draws yet, but more memory and longer building).

### ADR-110: On touch devices the opening does not wait for the city (2026-12-26)
- **Changed by ADR-146:** nobody waits for the city any more. The gates open at the first picture, on every device.
- **Changed by ADR-138:** the rule stays: a phone does not wait for the city. What opens are the gates, in 0.72 s; the times are in `opening/tempo.ts` (`sheet.ts` is gone).
- **Decision (owner):** shorten the opening of ADR-105 on phones. There the name stood for 6.5 s and opened for 2.7 s, always the longest it may, because a phone needs far longer than that for the city. The page behind it was ready all along.
- **Now, on touch devices:** the name fills in 0.2 s, whatever the city is doing, and the same way through it takes 0.9 s (`TEMPO_TOUCH`, `opening/sheet.ts`). It opens onto the still picture, and the city fades in when it is built. The server's first paint has shown the name before that. No Skip button: it would be gone before a finger reached it. A swipe still ends it.
- **Computers** keep the opening as it was.
- **Alternatives:** no opening on phones (the owner likes it, and it costs a second); waiting for the still picture (a slow connection would be back to seconds; the mist lies under the page until then).

### ADR-111: Fewer shaders on phones: one paint for every vehicle (2026-12-26)
- **Why:** after ADR-109 the phone tier still spent about 5 of its 18 s on shaders, nearly all of it three.js writing them in script, not the graphics card compiling them. The most went to vehicles: every model, distance, train and airship had a material of its own, though they differ only in six panel seams, the wear and a flashing light.
- **Decision (owner: cut more shaders):** on the `phone` tier (`Quality.route`) only:
  - **One coat** (`life/fleet/coat.ts`): those differences come as data with each copy, and `Herd` places the copies from plain attributes, because three.js's `InstancedMesh` describes its shader afresh for every mesh. The lead car wears it too, in one piece, without clear coat, riders and number plate. Distant traffic has one material for its four models.
  - Clear two-sided sheets are drawn once (`forceSinglePass`); three.js draws them back and front, with a shader for each.
  - No picture of the surfaces' directions, which only the contact shadows of the stronger tiers read. One cloth for near and far walkers.
- **Limits to keep:** eight vertex buffers to a mesh (WebGPU) and sixteen attributes. `Herd` uses all eight; `coat.test.ts` counts them.
- **Result** (emulated Pixel 7 as in ADR-109, two runs): 85 shaders written instead of 137; that stage takes 2.6 to 2.8 s instead of 4.7 to 5.0, and the city shows after 14.0 to 14.4 s instead of 17.7 to 18.7 (part of it because the lead car is a simpler model). 30 fps instead of 15. Through WebGPU, one run in Edge: 15.2 s and 55 fps. Not tried on a real phone.
- **Computers unchanged:** the text of every shader of `high` (212) and `low` (208), the geometry and the draws are the same as before.
- **Alternatives:** the coat on every tier (it would load faster there too, but the owner wants computers as they are); building the shaders of the later sections after the city shows (ADR-090 did that; about another half second for the risk of a stutter in flight).

### ADR-112: The city opens by night (2026-12-26)
- **Decision (owner):** a visitor who has chosen nothing gets night, on every device. The order stays: the visitor's own choice, then the default saved in the lab, then night. Amends ADR-091 and ADR-096, where the last step was day.
- **How:** the HTML itself is night (`DEFAULT_THEME`, `core/city/theme.ts`), so a slow or failed answer, no database and no JavaScript all give night. `bootTheme` puts a saved day on over it.
- **While the answer is awaited** the page shows night's ground instead of the browser's white. A site whose saved default is day therefore starts from a dark ground, for 800 ms at most.
- **Alternatives:** leaving the wait unpainted (a white flash before every night).

### ADR-113: The visits graph has its own periods (2026-12-26)
- **Decision (owner):** the "Page views" card is "Visits": one line of visits, with a dropdown inside the card (7 days, 5 weeks, 6 months). It moves only the line. The range buttons at the top keep every other figure, also those beside the line, which say which period they cover.
- **Buckets** (`core/analytics/visitSeries.ts`) come from the stored daily totals, in UTC: days, ISO weeks, calendar months, each view ending with the current one, which is drawn dashed and called "so far". A period from before daily counting began is a gap, and the total says since when it counts.
- **All three views come with the page** and share one grid cell, so nothing moves on a change. The new behavior `viewSelect` shows one and keeps the choice in the address (`?visits=5w`). Without JS the dropdown is a form that asks for the same address.
- **Sample data** (`?sample=1`, `astro dev` only) is now 130 days in weeks, as the store would hold them, instead of one 30-day lump.
- **Alternatives:** the graph following the range buttons (the owner wanted it apart); fetching each view (a wait, for a few numbers).

### ADR-114: Visits by kind of device, with laptops estimated (2026-12-26)
- **Decision (owner):** the Devices card is a bar chart of visits: phone, tablet, laptop, large screen, and computer for those with no screen size recorded. It follows the range buttons.
- **The estimate:** browsers do not say laptop or PC. A page view now carries `screen.width` (optional, so pages already open still count); the server keeps only the class. From 1920 CSS px a computer is a large screen: laptops report 1280 to 1728 after their usual scaling, a full-HD monitor 1920. Wrong for a laptop used on a monitor, an unscaled full-HD laptop, a small or upright monitor, and an iPad that calls itself a Mac. The card says it is an estimate.
- **Storage:** a new field in the summary's JSON, `visitDevices`, by day like the daily totals, so a range counts its exact days and the card can say from which day it counts. Older weeks read as empty: their `devices` figure counts page views and is never shown as visits. No table changes.
- **`Device` is unchanged:** the heat map keys its clicks by it.
- **Alternatives:** the window's width (says how the window is sized, not the screen); touch or battery signals (unreliable, and closer to fingerprinting).

### ADR-120: Where the loading time goes, for real visitors (2026-12-26, branch `claude/loving-hopper-26fnac`)
- **Since ADR-146** nearly everybody gets the film, whose start is not reported. So these times now come only from visits with the live city: `?film=off`, or a build without films.
- **Why:** the owner wants the loading stages that ADR-109 to ADR-111 were measured by as a graph in the lab, from real visits only, phones beside computers. The emulated results are not in it.
- **What is measured:** eight stages, the time until the city is on screen, and the frame rate. Their exact starts and ends are the table in `core/analytics/cityEvent.ts`. In the engine as it is, each stage begins where the one before ends: downloads are awaited before building starts. So the stages of one load do not overlap and do add up. Medians over many loads do not, and the card says so. If downloads ever run beside building, that table and the card's note must change.
- **Cost to the visitor:** clock readings between steps that were there already, and a counter in the loop. No new wait for the graphics card and no draw. The end of the last stage is the `world.settled()` the scene always had.
- **"On screen"** is when the graphics card has finished the first picture. On a computer the opening (ADR-105) may still lie over it.
- **Frame rate:** 4 s after the city shows, over 4 s, counting only ticks in which the city was drawn. A page over the city starts it again.
- **What counts as a load:** a full load of `/` with 3D. The other pages build the city out of sight. A page hidden at any time before the city appears sends nothing. Hidden or left after that, the load counts without a frame rate. No WebGL, the still picture and a failed build send nothing.
- **"Left before the city appeared"** is counted apart, from the moment the 3D engine is asked for. It is a lower limit: on phones, switching away usually hides the page first, and that counts as nothing.
- **Layers:** the scene only calls `timed` and `paced` (`EngineCallbacks`). `ui/lib/cityLoad.ts` passes them on, and `analytics.ts` sends them through the sender it has, so Do Not Track, Global Privacy Control, the owner's flag and the bot rule apply unchanged. One new event, `city`; at most one is counted for each page view.
- **Storage:** `Summary.city`, histograms per device: 24 buckets to each power of ten from 10 ms to 62 s, each 10% wide, so a median is out by at most that. The edges must never change. No database change; older summaries read as empty.
- **Card:** medians, from five loads for each device. Below that it says how many there are. Tablets are counted and exported, not drawn: too few, and between the two in strength.
- **Alternatives:** storing medians (they do not merge); every load's figures (raw events go after each week, ADR-075); user timing marks (visible to other scripts, and no simpler).

### ADR-121: The dev server writes no analytics; only real pages are counted (2026-12-26)
- **Problem:** `astro dev` loads `.env.local`, which holds the live `DATABASE_URL`, so visits to a local dev server were written to the production analytics (a temporary `/tmp-analytics-preview` got 4 views, plus 1 of `/`). And `isPublicPath` accepts any path outside `/lab`, `/api` and `/og`, so a dev-only page or a forged path reached the lab's Pages list and could become the click map's first page. Both date from ADR-075.
- **Dev guard:** `/api/collect` writes only when `collectsEvents` (`src/core/analytics/devGuard.ts`) says so: always in a build (the live site, `npm run preview`, the e2e run), and under the dev server only with `ANALYTICS_IN_DEV=1`. Otherwise it answers 204 with no store, as a site without a database does. Reading is untouched: the lab still shows the live figures in dev, and opening it still runs the catch-up rollup, which only summarises events already stored.
- **Real pages only, at both ends:** the real pages are `publicPages` with every project that has a public detail page, listed or unlisted (`src/ui/lib/sitePages.ts`). `/about/` counts as `/about` (`knownPage`).
  - **At collection:** `handleCollect` takes `pages` and quietly drops a view of any other path, with the events in the same batch that belong to it. A later batch for a dropped view is refused (400), as any orphan event is.
  - **At display:** `buildDashboard` takes `known` (defaults to `pages`). The Pages list, the click map's pages and the speed rows by page show only real pages, which hides rows already stored without touching the database.
- **Missing pages still count (ADR-079):** the 404 page marks itself and sends `error: notfound` in the same batch as its view, so the collector keeps that view. The lab's Problems card works as before, and a 404 stays in the totals, landings and scroll figures; it no longer shows in the Pages list, the click map or the speed rows. The first version of this change (2026-12-18, before ADR-079) had the 404 page send nothing; that would have emptied the Problems card. A forged `notfound` can still add a path to that card, as today.
- **Changed behaviour:** a viewed page that is no longer a page (a removed or renamed project) leaves those lists; its views stay in the totals. `handleCollect`'s deps gain the required `pages`; `buildDashboard` gains the optional `known`. No new dependency, no schema change.
- **Alternatives:** a separate dev database (more setup, and an empty lab in dev); checking the request's host for `localhost` (a header the client controls, and `npm run preview` is local too but should behave like the live site).
- **Not done:** the rows the dev server already wrote stay in the database, hidden from the lists but in that week's totals. Deleting them is the owner's call.

### ADR-122: A worker shapes the skyline while the files download (2026-12-26, branch `perf/geometry-worker`, prototype)
- **Why:** the page stands idle for up to 3 s while the city's files download, and only then works out the city. The owner asked for a prototype of a Web Worker, timed before and after.
- **Decision:** `city/skyline.worker.ts` plans the skyline (`layout`, 0.55 s of an emulated phone's time) and builds the shape of each design (0.78 s) as soon as the camera's paths are known. The arrays are handed over, not copied. Everything comes from the seed, so the city is the same: the skyline's geometry, places and walkers' ground, and the avenue, plots and outskirts, are identical to the last byte on `phone` and `high`, built by the worker or by the page (compared by hash).
- **If the worker is no help** (none, blocked, failed, or 1.5 s late once the files are there), the page does the same work itself, through the same functions.
- **No three.js in the worker:** `Kit` now ends in plain arrays (`pack`), and `kit-geometry.ts` makes them geometry (`geometries(kit)` replaces `kit.build()`). The worker is 27 KB compressed; a test fails if anything it imports pulls in three.js.
- **Result** (emulated Pixel 7, 4 times slower processor, RTX 5060 laptop, runs with the shaders already cached). Browsers cannot slow a worker, so its answer was held back by the same factor:

| | City shows, before | Now | Build stage, before | Now |
|---|---|---|---|---|
| Phone, 10 Mbps | 14.1 to 14.2 s | 12.8 s | 4.8 to 5.0 s | 3.6 s |
| Phone, 200 Mbps | 10.7 to 10.8 s | 9.7 to 9.8 s | 4.7 s | 3.8 s |
| `high`, 3 times slower, 20 Mbps | 15.9 s | 14.5 to 14.7 s | 5.1 to 5.2 s | 4.0 to 4.1 s |

- **What it does not do:** the longest single freeze is the same (about 0.4 s): it is not in this work. Time blocked in all falls by 6 to 12%. Not tried on a real phone.
- **What is left on the page:** the landmarks (1.5 s on the phone) and signs (0.6 s) are tied to three.js objects and canvases. The clouds' noise (0.27 s, `cloudNoise`) is pure arithmetic and could go next.
- **Alternatives:** shapes stored as a file (nothing to work out, but megabytes to download and a build step to keep in step); drawing the whole scene from a worker with OffscreenCanvas (would move the shaders too, but the scene reads the page throughout); Rust or WebAssembly (the same idle time does the job without a second language).

### ADR-123: A film of the city on phones, to try (2026-12-28, branch `feat/phone-city-video`, prototype)
- **Replaced by ADR-146:** the one film is now a set of clips, for every device. Kept from here: the interface of the engine, the engine's own scroll logic, `?film=off`, and `Range` in `serve-build.ts`.
- **Changed by ADR-139:** the film is 84.3 s long. It rests at each of three roles and has the two turns back through them at its end.
- **Why:** the owner wants to see on a real phone whether a recording can stand in for the 3D city there. It needs no 3D engine, shaders or textures: the emulated phone is ready in about 2 s on this computer.
- **What it is:** the camera's whole path (five stops, four flights, 71.4 s), recorded from the scene itself at the `phone` tier, once for each time of day. 1080 by 1920, 60 frames a second, H.264 at 9 Mbps, a key frame each quarter second so that the page can seek in it.
- **How it plays:** `core/city/film/engine.ts` has the interface of the 3D engine (`EngineHandle`, now with an optional `film: true`) and uses its own scroll logic (`camera/scroll.ts`). `timing.ts` maps the scroll to the film. A stop plays for 3.5 to 4.5 s, then stands. While pictures are missing, the flight waits.
- **Where:** the `phone` tier, held upright, in a build made with `PUBLIC_CITY_FILM=1` and with the files in `public/city-video/`. `?film=off` shows the live city, to compare. Any other build shows the live city and never asks for a film, so the branch is safe to deploy.
- **Not in git:** the films are 80 MB each (`public/city-video/` is ignored). They need a home (Vercel Blob, for one) and a smaller size before this could go live.
- **What a film cannot do:** light one category of skills (its buttons are hidden), turn the arc of projects (the page's words change, the picture does not), be tapped, or move on while the visitor rests. A change to the scene or to the words in it needs a new recording.
- **No loading times are reported** for it (ADR-120): it is not the 3D city.
- **`camera/locate.ts`** is split from `camera/timeline.ts`, free of three.js. **`scripts/serve-build.ts`** answers `Range` requests for video: Safari plays none without.
- **Alternatives:** a video for each flight (seams, more files); a picture sequence (several times the size); drawing the video on the canvas (costs a copy of each frame, shows the same).

### ADR-124: The skills tree fits a phone (2026-12-28, branch `feat/phone-city-video`)
- **Problem:** at Skills an upright phone cut off the inner signs and never showed the outer ones: 91 m from the trunk, in a picture about 100 m wide.
- **Decision:** on the `phone` tier the signs hang two to a row (`tips(groups, slim)`), 40 m from the trunk, in 17 rows. On tall screens of any tier the camera stands up to 60 m further back at Skills (`pulled` in `camera/rig.ts`), eased in over the end of the flight there and out in the first seconds of the next. All 34 signs and nearly all of the crown are in the picture at 412 by 915. Wide screens are unchanged.
- **Alternatives:** only moving the camera back (190 m, and letters of about 6 px); a wider lens (it is at its limit of 75 degrees, and bends the tower).

### ADR-125: On a phone one swipe is a section, and the browser no longer scrolls under it (2026-12-28, branch `feat/phone-city-video`)
- **Changed by ADR-139:** at Experience one swipe is one role.
- **Problem (owner, on a real phone):** swiping up did not scroll the site. Measured with real touch input, in the film and in the live city alike: the browser scrolled the page and let it coast (up to 1100 px), then the scroller, which wanted two swipes, put it back to the start. The coasting also ended flights, so two quick swipes could finish at the start too.
- **Decision:** `camera/swipe.ts` keeps an up or down swipe over the city from the browser and turns it into one flight, as soon as the finger has gone 40 px. A swipe during a flight does not end it; the other way turns back.
- **Changes ADR-094** for fingers only: that asked for two swipes. With the page held still, a first swipe that does nothing looks broken. The wheel (three notches) and touchpads (two swipes) are as they were. To go back to two: the `1` in `this.gesture(dir, 1)`.
- **Left to the browser:** taps, sideways swipes, pinches, a page that is zoomed in, a pull down at the very top (reload), dialogs, the menu, the time-of-day switch, and any card with more text to show that way.
- **Alternatives:** `touch-action: none` on the page (also stops the cards and the pinch); keeping the browser's scroll and ignoring its coasting (iOS does not say when it ends).

### ADR-126: Smaller films, and where they live (2026-12-28, branch `feat/phone-city-video`)
- **Changed by ADR-146 and ADR-148:** the film is 405 clips in nine sizes, in the release `city-film-4`, as one archive for each time of day and size. The sums are in `scripts/city-films.json`, no longer in the script. A size that is missing is left out; only if a time of day or a shape has none at all is the live city shown.
- **Size:** 81 MB for each time of day becomes 29 MB as HEVC (1080 by 1920, 60 frames a second, about 3.3 Mbps, a key frame each second). Phones without HEVC, or where it fails, take H.264 at 720 by 1280 (36 MB). The page offers both as `<source>` and the browser picks. Names: `public/city-video/{day,dusk,night}-{hevc,avc}.mp4`, still not in git.
- **Why HEVC:** measured against the 4K recording and looked at. H.264 at 1080p shows coloured blocks in the day and dusk sky, even at 7 Mbps; HEVC does not at 3. AV1 was no better on this encoder, and fewer phones play it. 30 frames a second would save about a third, for less smooth flights (measured, not compared by eye).
- **Hosting (owner's choice):** the six files (194 MB) are in the GitHub release `city-film-1`. The Vercel build (`buildCommand` in `vercel.json`) runs `scripts/city-films.ts`, which copies them into `public/city-video/` and checks each against its sha256. They are then served by the site itself: no new account, no other address in the security headers, no video in git's history. Only if all six are right is the build made with `PUBLIC_CITY_FILM=1`, so merging this turns the film on for phones. The free plan includes 100 GB of transfer a month, about 3,400 full viewings, shared with the rest of the site. If the copy fails the live city is shown. To turn the film off: take `buildCommand` out of `vercel.json`. New recordings go in a new release, with new sums in the script.
- **Alternatives:** Vercel Blob (10 GB a month on the free plan, about 340 full viewings, then switched off for 30 days); Cloudflare R2 (no charge for transfer, but in production it needs a domain of our own, and code-hvs.com is not registered); in git (194 MB more in each clone, for good, and as much again with each new recording).

### ADR-127: The tools that make the films are in the project (2026-12-28, branch `chore/city-film-tools`)
- **Replaced by ADR-148:** `film:record` and `film:shrink` are gone. `film:clips` and `film:pack` do their work.
- **Why:** each change to the city, or to the words in it, needs new films (ADR-123). The scripts that made the first ones were in a temporary folder.
- **What:** `npm run film:record` draws the scene frame by frame at 4K in Edge, on the dev server, and encodes it there (WebCodecs); `npm run film:shrink` makes the two sizes of ADR-126. Their parts are in `scripts/film/`. The recorder takes its timing from `film/timing.ts`, which the page plays by, and stops if a flight's length differs. The steps are in DEPLOY.md, section 10.
- **No new dependency:** Playwright was here already, the encoders are the computer's own, and the little MP4 and HEVC packing needed is ours. The code that runs in the page is `.mjs`: browsers load it as it is.
- **Repeatable, not identical:** traffic and the camera's drift follow the seconds since the recording began, so a span shows other cars than the whole film at the same second. The films differ a little each time, and so do their sums.
- **Alternatives:** ffmpeg (a large install, and it cannot draw the scene); recording the screen (drops frames, and no 4K on this display).
- **Left out:** the comparison of encoders behind ADR-126; its results are there.

### ADR-128: Skills to Contact in half the time (2026-12-29, branch `feat/faster-contact-flight`)
- **Changed by ADR-139:** Experience to Projects is faster too: `PACE` is now 1, 1.75, 1, 2. The film's own seconds changed with the roles, so new films are needed this time.
- **Changed by ADR-143:** the last flight has a new route in the same 23.6 s, between the same two places.
- **Why:** the owner asked for it, on all devices. The flight took 23.6 s; the others take 6 to 11.4 s.
- **What:** `PACE` in `camera/holds.ts` says how many times faster than its path was drawn each flight is flown: 2 for the last one, 1 for the rest. `travelTimes` gives the seconds the visitor spends. The live city and the phones' film both use it. The view and the route are the same.
- **The films stay as they are:** the page plays that part at double speed (`paceAt`), so nothing is recorded or published again. `FLIGHTS` in `film/timing.ts` is still the film's own seconds, and recording still follows it. Traffic in that part of the film goes by twice as fast too.
- **Alternatives:** halving the times in the path file (the camera's smoothing is in seconds, so its route and turns would change, and the films would no longer fit); new films (194 MB in a new release, for the same view).

### ADR-129: One prompt that builds the whole site (2026-12-29, branch `docs/one-build-prompt`)
- **Brought up to date 2027-01-01** for the city, its opening, its films and its icons (ADR-132 in short, ADR-134, ADR-135 and ADR-137 to ADR-145). Not yet for the split of the checks (ADR-130) and the HTML, brand and sitemap dates of ADR-131.
- **Why:** the owner asked for a single file in `prompts/` from which a model can build the present site alone. The old ones described the first design, needed approvals between phases, and knew nothing of Halcyon, the pages over it, or the lab as it is.
- **What:** `prompts/build-from-scratch.md`: Parts 0 to 21 (requirements, decisions, order of work, acceptance), then Appendix A with 18 files a small script unpacks: tokens, the city's colours and signs, camera paths, moods, database tables, configs, and an empty template of the content file.
- **No personal data in it (owner):** no name, roles, projects, skills, links, places or accounts. Its first step looks for the owner's data beside the prompt and goes through a checklist (0.2). If something required is missing it asks once, and only then; after that it works alone.
- **So the site had to become general:** any number of roles, projects and skills; the showpiece on the turntable, the figures, the filters, the map, the monogram and the lab's accounts come from the data or have a neutral stand-in.
- **Different from this site, on purpose:** textures, screen pictures and the phone's film are made by code; the map uses country outlines (Natural Earth) unless the owner gives finer ones. Left out: the old shared lab password, the porting guide and its example.
- **Checked:** it unpacks, the template parses, and the pinned packages install. A whole build from it has not been run.
- **Gone from `prompts/`:** the phase prompts, the resume prompt and `recreate-city-scene.md` (committed once before it was removed). All are in git history, as is this file's first version, which held the owner's content.
- **Alternatives:** prose only (a model would retype the data, and get some wrong); a prompt that copies this repository (not from scratch).

### ADR-130: Faster checks, and none skipped before a merge (2026-12-29, branch `ci/faster-checks`)
- **Why:** the owner asked for fewer and faster tests, then for `main` to be protected. A PR's checks took about 21 minutes; 29 tests of the 3D city, drawn in software, were 50 of the 62 browser-test minutes.
- **Split:** the city tests run in ten jobs instead of four, the other Chromium tests in three, and the browser tests no longer wait for `verify`. Playwright shards by count, so the two headline tests moved in front of the form test: by the measured times the slowest city job is then about 8 minutes of tests.
- **Pixel 7 leaves out 69 tests** that desktop Chromium, the same engine, runs too: contrast (50), the city's loading times (6), and 13 city tests tagged `@once`, which set their own window. It keeps the contact form, the sideways phone layouts and the opening. What is lost: a fault that shows only under phone emulation at those sizes.
- **Only Markdown changed** (`docs/`, `prompts/`, the root): a PR runs `verify` and no browser tests. Markdown under `src/` is content and counts as code. `main` always runs everything.
- **One required check:** `all checks passed` waits for the others and fails if one failed or was cancelled, so the branch rule never names a shard. On a deployment event it has another name, since GitHub counts a skipped check as passed.
- **Supersedes** the job list in ADR-053. **Alternatives:** GitHub's `paths-ignore` (a required check would then never report, and block the PR); dropping slow desktop tests (nothing else covers the wheel's flight).

### ADR-131: Each page's HTML says everything once; the brand beside the name; dates in the sitemap (2026-12-29, branch `feat/about-and-sitemap`)
- **Why (owner's task file):** the HTML of About, Projects, Contact and the project pages held two versions: the first screen (ADR-106), and the plain page for readers without JavaScript. A crawler that runs no scripts read two h1s and most facts twice. The plain one was hidden, and removed once the app started.
- **Decision (owner):** those 8 pages keep only the first screen. Without JavaScript it stays, and what only the app can work or fill gives way (the bar, the map, the chart, the wall, the form): `html.no-js #first` in `flat.css`. `PlainLinks` gives the way to the other pages; if the app fails, it shows after 12 seconds, as the plain page did. Home, Experience and Skills have no first screen, so they keep `PlainPage`.
- **Nothing lost:** About's first screen gained the full skills list (in words, for screen readers and crawlers, until the helix is drawn), a visible line with the tools the helix leaves out, and the company in each role's heading (heard, not seen: the eye has it on the next line). The projects wall's list has each project's line. An e2e test holds every page in the sitemap to one h1 and no heading twice.
- **Brand:** `profile.brand` ("code-hvs") stands over the name on the home page and before it in both footers. It is the `alternateName` of the `Person` and the `WebSite` (which had the address there).
- **Search data:** the country is its two-letter code. About's `Person` no longer has the tagline, which that page does not show. Orion Racing India is not an `affiliation` (owner): the last role there ended in September 2026.
- **Sitemap dates:** `updated` in the content file, for each page and project, becomes `lastmod`. The first dates come from the history of each page's own text. Not git at build time: all pages share one content file, and the host's clone may be shallow. Never the day of the build.
- **`/sitemap.xml`** redirects (308) to `/sitemap-index.xml`, through Astro's `redirects`; `serve-build.ts` now answers redirects.
- **Alternatives:** the plain page in `<noscript>` (still in the HTML twice); keeping it with its h1 made smaller (sections still twice).

### ADR-132: The city's loading is split on computers (2026-12-27, brought up to `main` 2026-12-30, branch `claude/relaxed-planck-mswayn`)
- **Decision (owner):** on `high`, `medium` and `low` the city is (1) recorded ahead of the camera, (2) built first only as far as the page's scroll route shows it, and (3) completed when the visitor asks to fly. `phone` keeps what ADR-109 to ADR-111 gave it.

**1. Blocks are recorded before they come into view** (`engine/ahead.ts`, `prepare.ts`, `quiet.ts`, `camera/way.ts`)
- **Problem:** a recorded block (`BundleGroup`) was recorded, and its buffers made, in the frame it first came within range: up to 250 meshes and 327 buffers in one frame.
- **What a recording belongs to** (three.js 0.188, `RenderBundles.js`, `StandardDrawingPipeline.js`): the group, the camera and the render context. The lens and each shadow cascade have a camera of their own, so a block needs one recording for each. A recording made with another camera or outside its pass is never used. The far cascades are drawn in every second and fourth frame.
- **So** a block that comes next is made visible to the ordinary frame, in which every pass records it, but its recording is not run (`Quiet`): nothing of it is seen and it casts no shadow. It counts as ready once no pass had to record it for four frames in a row.
- **What comes next:** the camera's paths are laid end to end on one line of the visitor's seconds, so the way to Contact, flown at twice its path's speed (ADR-128), counts half. A look along them, 3 ms a frame, notes from when to when each block is in the picture (with a lens a quarter wider and 20 m to spare). Blocks are taken by the seconds left until they can be seen: on in the direction of travel, after a turn (1 s more), and from each stop's landing (4 s more, 8 s in flight). A cut to a stop looks only from its landing, and may do three times as much while the page is dark.
- **Budget:** 24 meshes or 2.5 ms of recording a frame, whichever comes first; the last piece may run over.
- **Smaller blocks:** the skyline's sectors and bands of silhouettes are recorded in pieces of at most 32 meshes (`Quality.piece`; the largest had 125). All their materials are opaque, so the order in which they are drawn cannot show.
- **The sharper textures** make every recording out of date at once, just before the first flight. They are now replaced a few to a frame: what is in the picture first, the rest from the far end of the way. The old textures are kept until the last is replaced.
- **Two mistakes found on the way,** both in `refreshBundlesLightly`, which has a recording refresh one object of each material instead of all. (a) It did so only once for each recording: after the sharper textures every recording was new and stayed whole, so each frame refreshed about 1,270 objects instead of 180 (`high`, at Projects). Now a recording is trimmed again whenever it is made again. (b) One object of each *material* is too few: meshes that carry different data share a material but not a shader, and each shader has its own copy of the time and the camera. The Circuit Tree has such meshes. It looked right only because (a) kept it whole. Now one object is kept for each material and shader, about 250 a frame.
- **WebGL 2** has no such recordings in three.js, so nothing is prepared there.
- **Counted** in software WebGPU, 1440 x 900, 30 frames a second on a made-up clock, `main` at 2880b70 against this branch with all three parts. Only frames in which a recording was first drawn:

| Flights | | Frames, and those that also recorded | Meshes recorded, most in one | Buffers made, most in one |
|---|---|---|---|---|
| `high`, to 2, 3, 4 and 5 | `main` | 153, 153 | 5,858, 250 | 8,994, 327 |
| | Branch | 115, 44 | 932, 48 | 1,821, 138 |
| `high`, jumps to 4, back to 3, to 5 | `main` | 37, 37 | 3,385, 929 | 5,532, 1,915 |
| | Branch | 16, 12 | 336, 54 | 504, 87 |
| `medium`, to 2 and 3 | `main` | 61, 61 | 2,401, 250 | 3,493, 327 |
| | Branch | 43, 18 | 409, 39 | 811, 107 |
| `low`, to 2 and 3 | `main` | 41, 41 | 1,388, 97 | 3,301, 327 |
| | Branch | 41, 12 | 249, 32 | 584, 106 |

  No shaders or pipelines were made in these frames, but for four on the jump to 5, on both. What is left on the branch belongs to the first flight after the sharper textures; later flights record nothing. The work is moved, not saved: over whole flights the branch records about as many meshes as `main`, and more at rest, in small portions (at most 134 meshes and 259 buffers in any frame of a jump, 66 and 145 of a flight).
- **Timed on a graphics card** (2026-12-30: NVIDIA, Edge without a window, WebGPU, `high`, 1440 x 900, local builds of `main` at e4b7475 and this branch at 2cc1b87, three rounds each, one at a time). Frames a second over each first flight:

| Flight to | `main` | Branch |
|---|---|---|
| Experience | 56 | 101 |
| Projects | 82 | 128 |
| Skills | 87 | 131 |
| Contact | 95 | 153 |

  Until the city is ready: 5.3 to 5.7 s on `main`, 5.2 to 5.3 s on the branch. Until the first free flight begins: 0.36 s and 0.96 s, as the rest is loaded then. **The freezes are still there on both:** two over 50 ms on the way to Experience and one to Skills, the longest of each flight 176 to 243 ms. Their cause is not known. One fast computer only; not tried on a weaker card, on `medium` or `low`, or on battery.
- **Alternatives:** recording outside the frame with the same cameras (the render context and the lights belong to the pass); `compileAsync` (leaves out recorded groups and shadows); no recordings at all (every mesh is then drawn by the processor in every frame).

**2. The first load builds only what the scroll route shows** (`city/later.ts`, `skyline.ts`, `avenue.ts`, `wide.ts`, `plots.ts`, `life/people.ts`)
- **What the route is:** every path of the camera and, behind each stop, the 190 m from which the page's opening comes (`behind`). A part is shown if the camera comes within the distance at which its detail is drawn, with 40 m to spare for the visitor's own sway. Everything else is a job for later (`Block.later()`). The far shapes of the towers are always built, so no gap can show.
- **Left for later on `high`:** the detail of 344 of 444 sectors. The scene holds 4,189 meshes instead of 10,537 after the first load, and 31.4 instead of 39.7 million triangles. Shaders and pipelines hardly change (342 instead of 357), because the route needs nearly all of them.
- **Not warmed up any more:** the gates, the edge and the crowds beyond the route. **Not built any more:** the cars `razor` and `duster`, which no tier ever showed.
- **The picture is the same:** at 205 places along the route, with the opening, the camera and the set of visible meshes equal those of `main` on `high`, `medium`, `low` and `phone`.
- **Not `Quality.route`:** that also simplifies materials, vehicles and more (ADR-109). `phone` keeps it and is unchanged.

**3. The rest is loaded when the visitor asks to fly** (`beyond.ts`, `engine/unseen.ts`, `play.ts`, `LoadingPanel.tsx`)
- **Asking to fly or to take photographs** first loads the jobs of part 2, then sorts the walls, then builds the shaders of the gates, the edge and the crowds. The work is done 8 ms at a time. The page stays as it is behind a small panel with a bar and a button to call it off. Reduced motion takes the panel's transitions away.
- **The shaders:** each list of things goes through one ordinary frame, so that every pass asks for exactly the shader it needs, but nothing of it is drawn and the shaders are built in the background (`buildUnseen`). One that takes over 10 s finishes on its own; its object appears when it is ready.
- **Leaving midway** (the button, Escape, scrolling on, a page over the city) or a failure keeps the visitor in the scroll city. What is finished is kept, the next request goes on from there, and a second flight loads nothing.
- **Asking again at once** (2026-12-31): a load that is called off stops only at the end of its piece of work, 47 ms later in one trace on a graphics card. `Play` counted as busy until then and dropped a request made meanwhile without a word. Now calling off frees it at once, and `Beyond` begins a new load only when the last one has stopped, as two at once would share half-done work and both replace the renderer's functions.
- **Checked in software WebGPU, `high`:** no shaders or pipelines were made after the handover in 2,600 frames far off the route. At 160 places off the route the visible meshes and the walls' answers equal those of `main`.
- **`phone`** loads only the walls here, as before, now behind the same panel; the shaders of free flight are left to the first flight.
- **Alternative:** load the rest quietly after the page is ready. It would spend a visitor's battery and memory on something most never open.

**Changed interfaces:** `PlayInfo` has `loading?` (0 to 1) and `failed?`; `Quality` has `piece`; `Sector.near` and `Band.group` are plain groups that hold the recorded pieces. Three.js internals are replaced for a moment in `quiet.ts` and `unseen.ts`: check both when three.js is updated.

### ADR-133: The site's address is code-hvs.com (2026-12-30, branch `feat/new-domain`)
- **Decision (owner, 2026-12-30):** the domain is bought and opens over https, so the site moves to `https://code-hvs.com`, without `www`. This replaces the address in ADR-086; its one source stays, `profile.domain` in the content file.
- **What follows it:** canonical links, share links and images, JSON-LD, the sitemap, robots.txt and the invite script. By hand: README, the résumé's source and its PDF, DEPLOY.md.
- **The old address** redirects through a setting in Vercel, not in code: a rule here would also have to spare the previews. It is turned on after the deploy, so the old address never sends people to pages that still call it the right one.
- **Sitemap dates stay:** no page's text changed.
- **Lab:** cookies belong to one address, so the owner signs in once more. Google sign-in, if it is set up, needs the new callback (DEPLOY.md §8).

### ADR-134: The city opens at dusk (2026-12-30, branch `feat/dusk-default`)
- **Decision (owner):** a visitor who has chosen nothing gets dusk. The order stays: the visitor's own choice, then the default saved in the lab, then dusk. Amends ADR-112 (night) and ADR-096, where the saved default could only be day or night.
- **How:** the HTML itself is dusk (`data-theme="night" data-mood="dusk"`), so a slow or failed answer, no database and no JavaScript all give dusk. `bootTheme` puts another default or choice on over it, and now always sets `data-mood`, or a chosen night would keep the dusk of the HTML.
- **The lab's dropdown** has Dusk too. No table changes. **A default saved earlier still wins**, so a saved Night must be changed there after the deploy.
- **Changed names** (`core/city/theme.ts`): `DEFAULT_THEME` is `DEFAULT_MOOD`, `parseTheme` is `parseMood`; both, and `SettingsStore`, now use `CityMood`. The inline script changed, so its CSP hash in `vercel.json` did too.
- **The switch** goes on from dusk to night, then day.
- **Alternatives:** ignoring the saved default (the lab's setting would do nothing).

### ADR-135: The site's icon is an H in the city's sign colours (2026-12-30, branch `feat/site-icon`)
- **Added by ADR-140:** the pages also link the 192 px PNG, which Google can use.
- **Decision (owner):** two cream uprights and a gold square for the crossbar, flat on dark glass. It replaces the cyan HVS monogram of ADR-046, which was in the style the site had before the city and hard to read at 16 px. The nav's drawn "HVS" and the manifest's `short_name` stay.
- **How:** `iconSvg(size, variant)` in `core/seo/brandIcon.ts` returns the SVG itself; Satori is no longer needed for icons. The mark sits on a grid of 4 in 64, so its edges are whole pixels at 16, 32 and 48 px. The variants, routes and sizes are those of ADR-046.
- **New tokens:** `icon-ground`, `icon-mark` and `icon-accent`, for the icons only. `theme-color` is unchanged.
- **Changed names:** `iconTree` is `iconSvg`; `renderIconSvg` is gone from `ui/lib/og.ts`.
- **Alternatives shown to the owner:** towers, sun rays, wings and a hexagon round the H (too busy, "cartoonish"), and marks without a letter (a skyline, a waveform, a code prompt).

### ADR-136: A film first on weaker computers, to try (2026-12-31, branch `feat/film-first-trial`, trial)
- **Replaced by ADR-137** after the owner's test.
- **Why:** a computer with a weak graphics chip starts at `medium` or `low`, and if that is still too slow the city just runs slowly. The owner wants such computers to get the film first, with the 3D city built behind it and offered for flying only if it proves fast enough. Strong computers and phones stay as they are.
- **What this is:** only the test of whether that can work. `?film=trial` on a computer plays a wide film of dusk; once it stands still at a stop, the 3D city is built out of sight on the canvas below it and timed. A panel shows how smooth the film stayed and what the timing found, and the city is thrown away again. Nobody sees any of it without that address. A strong computer stands in at `medium`; `?quality=low` (remembered: undo with `?quality=auto`) tries the other tier.
- **The wide film:** `FILM_CUT=wide` makes `film:record` and `film:shrink` work at 16 by 9 from the `medium` city: `dusk-wide-hevc.mp4` (1080p) and `dusk-wide-avc.mp4` (720p). Same seconds as the phones' films. Not in git: they are in their own GitHub prerelease, `city-film-wide-1`, and `scripts/city-films.ts` brings them too (FF2). If that fails, the build goes on and only the trial has no film; phones keep theirs.
- **Fast enough:** the heaviest view takes 20 ms a frame or less, and 95% of all groups of frames 33 ms or less (`film/speed.ts`). Timed along the route, and to the side and back from each stop, after loading what only free flight shows (ADR-132).
- **Behind a film** (`EngineOptions.behind`): the builder waits for that promise wherever it used to give the page a turn, and `Scroller` neither moves the page nor listens to it (`leads`).
- **The recorder** declares half the frame rate and half the bitrate where Edge refuses 4K at 60: recording does not run live, and each picture keeps its bits.
- **Known limit:** dropping from `medium` while running lowers the resolution, the shading steps and the life in the streets, but does not make it the `low` city; that needs a new build.
- **Measured here** (2026-12-31, one laptop with a 16-core processor, Edge without a window, 1920 x 1080, the production build). *Radeon 610M*, a very weak integrated chip, three runs: the film kept its time, forwards and after a cut back; the longest pause while it moved with 3D work behind it was 67 to 139 ms (2 or 3 over 50 ms); 138 to 146 of 2,161 frames dropped. The 3D city needs about 95 ms a frame at `low` and 120 at `medium` (of the first view that failed; the others were not timed), and fewer pixels hardly help, so it fails, as it should. *RTX 5060*, one run: passes `medium` at 14 ms. At rest the page paused 41 to 46 times for over 50 ms (the longest 146) while the city was built.
- **Mind the noise:** with the dev server running, the same chip dropped 700 to 1,200 frames, with or without the 3D city; one such run played only 39 frames, which did not happen again. Nothing else may run while this is timed. Such a strong processor also says little about a weak laptop's.
- **Next:** the owner tries it on a computer with integrated graphics. If the film stays smooth: joining the two, and films of day and night. If not: build the 3D city only when someone asks to fly.

### ADR-137: Weaker computers get the film, and the 3D city only to fly (2026-12-31, branch `feat/film-first-trial`)
- **Changed by ADR-146 and ADR-147:** every computer gets the film, strong ones too (`?film=on` is gone). Files for flying are fetched ahead. A slow computer is warned and may fly anyway; the 30 days without the offer are gone. Anyone who saves data or wants less motion gets the still pictures, whatever the computer, unless they chose a `?quality=`.
- **Changed by ADR-138:** the page no longer asks the server whether the film is there (`filmIsThere` is gone). The build says so: `PUBLIC_CITY_FILM` and, for the wide films, `PUBLIC_CITY_FILM_WIDE`, which `astro.config.mjs` sets when it finds `night-wide-avc.mp4`. A film that fails to load still gives way to the live city.
- **Why:** the owner tried ADR-136's trial on a computer with integrated graphics: the film stutters while the 3D city is built behind it. So the film stays and nothing is built behind it. This replaces the trial (`?film=trial`, `trial.ts` and `hidden.ts` are gone).
- **Who:** the tiers `medium` and `low` in a window wider than high, in a build with the wide films. `high` keeps its 3D city and phones their film. `?film=off` shows the live city, `?film=on` gives a strong computer the film.
- **Less motion, or saving data** (`staysStill`): a weaker computer gets the still picture. A strong one, which less motion alone puts at `medium`, keeps its calm 3D city. A chosen `?quality=` is always followed.
- **Flying and photographs** (`film/joined.ts`): the click loads three.js, builds the city on a canvas under the film, times it, loads what only flying shows (ADR-132) and sets off from the same stop. The film is hidden only then. Coming back, the film shows again and the city is kept but draws nothing, so a second flight starts at once. Escape, scrolling on or opening a page calls the loading off.
- **Fast enough** (`film/speed.ts`): half of all frames within 34 ms and 95% within 51 ms, about 30 frames a second. ADR-136 asked for 20 and 33, for a button that offers itself; here the visitor has asked, and has waited. The governor may lower the resolution meanwhile (up to five tries); over 90 ms it gives up at once. A computer that is too slow is told so and is not offered flying for 30 days (`hvs:too-slow-to-fly`).
- **When the graphics card is lost** the film goes on.
- **Changed names:** `wantsFilm` and `wantsTrial` are `filmFor`; `filmIsThere` takes the cut; `EngineHandle.grounded`, `PlayInfo.slow` and `PlayInfo.stop` are new.
- **Measured here** (1920 x 1080, Edge without a window, one run each): RTX 5060 with `?film=on`: 5 s from click to flight, typical 6 ms; the second flight started in 28 ms. Radeon 610M: refused after 19 s, the film played on. While the city is built the page can stand still for up to 2.8 s on that chip: only for someone who asked.
- **Known limits:** in a film the project panels do not turn and the skills cannot be clicked, as on phones. Someone with a slow computer waits before hearing that it is too slow. Computers with no graphics chip still get the still picture.
- **Alternatives:** building in the background (tried: stutters); no flying at all on weaker computers (some are fast enough).

### ADR-138: A first visit begins before the city's gates (2027-01-01, branch `feat/living-city`)
- **Changed by ADR-146:** the gates open at the first picture, after 1.2 s at the latest, and the leaves take 0.9 s (touch: 0.6). They no longer follow the loading: the lights come on one by one, and the line under the name and the Skip button are gone. The camera no longer glides; the picture itself comes nearer. They come back after 30 days, not in every new tab.
- **Why:** the opening of ADR-105 stood for 5 to 11 s, stalled, showed the name twice and froze for 0.3 s at its end.
- **Decision (owner, from mock-ups):** two leaves of smoked glass and brass, with the name on a plate across them. Nine pairs of lights follow the real progress, and a line under the name says what the loader is doing. When the city is there the leaves part, the name leaves its plate word by word and becomes the headline, and the camera glides forward 60 m (it was 190).
- **How:** the gates are SVG and CSS in the server's HTML (`ui/layout/Gates.astro`), so they are the first paint. `core/city/opening/` has the times, the lights and the ways of the words; `Opening.tsx` only starts and stops it. The engine sends a key for each stage; the words are `copy.gates` in `content.yaml`. The moves run on the compositor.
- **Times** (`opening/tempo.ts`): the leaves part in 1.25 s, on touch devices in 0.72 s. The gates wait 7 s for the city at most, on touch devices not at all (ADR-110). After that they open onto the still picture.
- **Getting past it:** any key, wheel, click, touch or Skip. Tab opens the gates and still moves the focus. Modifier keys alone do nothing. No gates with less motion asked for, for links to a section, or a second time in a tab.
- **The film:** the page used to ask the server whether a film was there, which took up to 2.7 s. Now the build says so (see the note at ADR-137).
- **Measured by its builder** (dev server): from "city ready" to a free page 1.7 s (3.2 before), with the film 1.9 (3.5). On a phone, from the start of the app, 1.4 (1.1). Longest wait about 8.6 s (9.2).
- **Known limits:** a city that needs more than 7 s is met by the still picture. A new name needs `npm run nameplate`, new stills `npm run mist`. A pause of 100 to 150 ms is left just before the leaves move.
- **Alternatives:** letters that light up one by one; keeping the flight through the name.

### ADR-139: The roles hang on a screw thread, one in front at a time (2027-01-01, branch `feat/living-city`)
- **Changed by ADR-146:** the film has a clip for each role and each turn, forwards and back, so `filmAt` and `scrollAt` are gone. In the film Experience to Projects takes as long as in the live city.
- **Why:** three panes side by side hid the order of the roles.
- **Decision:** the panes hang on a thread that turns and climbs with the scroll. One stands in front, the next older one waits lower on the right, and a step rolls the front one away up to the left (1.7 s). Each pane begins with its dates. The rail in front carries months, years and each role's stretch in its own colour; a fixed ring marks the time in view.
- **Moving:** one push of the wheel, touchpad or finger, or one arrow key, is one role. Coming back from Projects cuts to the oldest role; the menu, the number keys and links go to the newest. With less motion the roles change by a cut. `step(by)` is new on the engine, live and film.
- **The scroll** is 17.8 screens long (15.8 before). It rests at 0; 3.0, 4.4 and 5.8 for the roles; 8.9 Projects; 12.72 Skills; 16.78 Contact. Experience to Projects takes 5.26 s (10.4 before) on nearly the same line.
- **The film** is 84.3 s long and rests at each role. The two turns backwards are at its end, because a film plays only forwards. City, film and recorder share `roleAt` (`camera/holds.ts`) and `filmAt`/`scrollAt` (`film/timing.ts`). New films are needed.
- **Known limits:** the number of roles is a constant (`ROLES`, 3). Roles of different length have different scales on the rail. A passing pane covers part of the heading for a moment, and thin neon shimmers a little in mid-turn.
- **Alternatives:** a level rail under each pane; the heading in front of the panes.

### ADR-140: An icon Google can use (2027-01-01, branch `feat/living-city`)
- **Why:** Google shows no SVG icons and advises more than 48 px. The pages linked only the SVG, the 32 px .ico and Apple's picture.
- **Decision:** `ui/layout/SiteIcons.astro`, used by both layouts, also links `/icons/icon-192.png`, which the manifest already had.
- **The .ico keeps `sizes="32x32"`:** with all three of its sizes named, Edge fetches it as well as the SVG.
- **Known limit:** Google promises nothing. After the release the owner asks for indexing in Search Console.
- **Alternatives:** a new 96 px file; a larger .ico.

### ADR-141: Flying is like driving, with the mouse as the nose (2027-01-01, branch `feat/living-city`)
- **Decision:** W and S (or up and down) go faster and brake, then back up. A and D (or left and right) turn. Shift boosts, Q sinks, E rises. The mouse steers without a button: nose up or down to 50 degrees, and turns; in the middle the car levels out. Space changes the view: Behind the car, In the seat, From above, Alongside. Escape leaves, P photographs. A gamepad works too.
- **Speeds:** 90 m/s flat out, 170 with boost (145 before).
- **How:** the car moves in fixed steps of 1/120 s and the camera on critically damped springs, so a flight is the same at 30 and at 144 frames a second. Feelers steer the car away from walls, but hardly where the way ahead is open, as in the station's portals. Files: `camera/{flight,spring,views,aim}.ts`, `helm.ts`, `play.ts`.
- **Kept in the browser, never sent:** "Mouse up points down" (`hvs:flight-flip`). The privacy page does not list such settings, so its text stays.
- **Changed interface:** the engine has `pilot` (`view()`, `flip(on)`); the advice at the upper limit says "Come down (Q)".
- **Known limits:** five quick taps of Shift open Windows' Sticky Keys. A mouse left off the middle keeps turning. The keys alone cannot point the nose.
- **Alternatives:** locking the pointer (Escape would only free the pointer); hiding the car in the seat.

### ADR-142: A river through the city (2027-01-01, branch `feat/living-city`)
- **Decision:** a ring of water round the Herald's tower, and one straight canal along z = -1500 to the western edge of the streets. Water at -2.6 m, quays at 0.22 m, twelve steel bridges, lamps, moored boats, houses along both banks.
- **How:** `city/river*.ts` builds it, `engine/{water,water-mirror,ripples}.ts` is the water. `city/corridors.ts` is the ground plan that river, metro and buildings share. The sheet of streets is cut open for it.
- **The water is one material:** sky, house fronts, lamps and the Herald's glow are worked out in its shader. Nothing is drawn twice.
- **Phones** get the ring and canal with water that mirrors only the sky, without the furniture and boats.
- **Keep in mind:** the water's mesh must stay out of recorded bundles.
- **Known limits:** bridges and boats are not mirrored. Boats lie still. Railings and the piers at the canal's mouth do not stop the car.
- **Alternatives:** drawing the city a second time for the mirror; reflections from the finished picture; water laid over the streets.

### ADR-143: A metro on one closed way (2027-01-01, branch `feat/living-city`)
- **Decision:** the trains of the avenue become a network: the avenue, a grand station inside the foot of the Herald's tower, and branches to the Works (2 stations), the Terraces (3) and Garden Heights (3). The way is 12.7 km long and never crosses itself.
- **Why one way:** nothing can collide, so no junction needs rules. 28 trains share 28 stops and one timetable: 9 s at a stop, 30 s to the next.
- **How:** `city/metro*.ts` (plan, beams, stations, arches), `city/marks/{hall*,portal}.ts` (the grand station, open to fly through), `life/aloft/{monorail,carriage,timetable}.ts`. `life/aloft/station.ts` became `city/metro-station.ts`. Buildings in the way are taken out after planning (`metro-clear.ts`), so all others keep their places.
- **Skills to Contact** now looks down on viaduct, river and portal before it finds the Herald: same 23.6 s and the same start and end.
- **Known limits:** the avenue's two straights past the junctions carry no trains. Phones get lit doors in place of the hall.
- **Alternatives:** several lines with timed slots at the junctions; lines on different levels.

### ADR-144: The land beyond the city (2027-01-01, branch `feat/living-city`)
- **Decision:** three ranges of hills, 12.6, 18.5 and 26 km away, and five works in front of them: Sunrise Arch, a sky mast, a terraced mount, a high viaduct, and a great dam in line with the canal.
- **How:** `city/backdrop*.ts` makes one mesh with one material, 11,720 triangles, drawn straight after the sky and without depth. Each face is the colour of the sky behind it, darkened, so it fits every time of day. The sheet of streets now runs 13.5 km each way.
- **Keep in mind:** without depth, order decides: add things farthest first.
- **Alternatives:** drawing it in the sky's shader; ordinary meshes in fog; a painted panorama.

### ADR-145: A city of glass and metal (2027-01-01, branch `feat/living-city`)
- **Decision:** stone and brick go. Towers wear smoked, teal, bronze, clear and black glass; steel; aluminium in satin, champagne and rose; dark bronze and titanium; with the bronze, copper, brass and gold that were there. Each district keeps its own look: the canyon black and bronze glass, the Works brushed steel, gunmetal and violet titanium, the Terraces tinted glass and champagne, Garden Heights satin aluminium, clear glass and gold.
- **How:** `city/surfaces-clad.ts` takes the place of `surfaces-stone.ts`. The walls mirror houses that are not there (`engine/mirror.ts`), worked out in the shader; on phones they mirror only the sky. No new material, pass or triangle.
- **Changed names:** the looks of the designs in `city/skins.ts` are named after what they are now: gilt, chrome, graphite, copper, onyx, umber, titanium, foundry, champagne, jade, lagoon, pearl.
- **Cost of ADR-138 to ADR-145 together** (measured by its builders; `high`, dusk, 1280 by 720, RTX 5060), a frame before and now: hero 10.6 and 12.6 ms, Experience 10.2 and 12.1, Projects 8.9 and 10.1, Skills 7.0 and 7.4, Contact 8.2 and 8.8, free flight 8.8 and 10.5. Not tried: a real phone, a weak computer, Firefox, Safari.
- **New tool:** `npm run look` takes pictures of the city from any place (`scripts/look.ts`).
- **Known limit:** what a wall mirrors is not what stands opposite it.
- **Alternatives:** a reflection probe, or reflections from the finished picture; new scans.

### ADR-146: The film in clips, for everybody (2027-01-01, branch `feat/film-first`)
- **Why (owner):** a portfolio gives its information fast and keeps it within reach; exploring the 3D city comes second. The site felt frozen after landing: the film stood still 2 s after the gates opened, strong computers waited 7 s for the 3D city, and flights took 5 to 12 s.
- **Decision:** everybody gets a film made of short clips. The live city is only for flying, for `?film=off`, and where the build has no films or the film fails to load.
- **The clips** (`film/clips.ts`, which page, recorder and build go by): a loop of 12 s for each of the seven stands, a way from each to the next, and ways back only between two roles. A flight shows the whole way without a cut, as fast as the live city flies it: 6, 5.3, 11.4 and 11.8 s. Every other jump melts straight to the goal.
- **A size for each device** (`RUNGS`, `film/size.ts`): 720p and 1080p in H.264; 1080p, 1440p and, wide only, 4K in HEVC. The browser says what it plays smoothly. The film begins with the lightest size, and the right one takes over as soon as it is fetched. If pictures are dropped or the line stalls, a smaller one follows.
- **Still pictures** for devices that save data, want less motion, are on 2G or cannot play even the lightest size. Every stop's picture is also fetched under the film, for a jump to a clip that is not there yet.
- **Playing** (`film/reel.ts`): up to three videos at once. What comes next is fetched whole and played from memory (`larder.ts`, up to 120 MB).
- **The gates** open at the first picture, still or moving, after 1.2 s at the latest (`opening/tempo.ts`). They come back after 30 days (`hvs:arrived`, now in `localStorage`). No Skip button: any key, wheel, click or touch opens them.
- **Information first:** a bar leads from everywhere on the home page to Projects, Experience, Résumé and Contact (`ui/Ways.tsx`, `copy.ways`). The words of the next section are there 1.1 s into a flight. The page says in words what the picture cannot: the role in front, the front project, the skills of a category.
- **Measured with the real clips** (local server, by the session that joined the work): RTX 5060 at 1920 x 1080: name in place and words there after 0.7 to 0.9 s, page free after 2.4 s, longest time without a new picture 73 ms in half a minute. A 4K screen shows 4K after 2.1 s and drops 5 of 183 pictures. Radeon 610M at 1080p: 19 of 566 dropped while the city was being prepared.
- **Traffic:** all clips of one time of day in one size weigh 49 MB at 720p, 62 at 1080p (HEVC), 117 at 1440p and 226 at 4K; a loop alone is about 6 MB at 1080p and 23 at 4K. Vercel's Hobby plan includes 100 GB a month: some 1,600 visits that see everything at 1080p, or 440 at 4K. DEPLOY.md, section 10, has the table.
- **Changed interface:** `Scroller.flies` is new. `filmFor` takes only the address, the window and `calm`. `PUBLIC_CITY_FILMS` lists the sizes a build found; `PUBLIC_CITY_FILM_WIDE` is gone.
- **Known limits:** panels and skills in the picture cannot be clicked; the plates do it. A loop has one key frame, so nothing seeks in it: it always starts at its beginning. 2.6 GB of clips are in each deployment.
- **The whole way (owner, 2027-01-01, on the preview):** flights were first cut to 2.4 to 3 s, departure and landing with a melt between. The owner wants the travel in the film. So that it holds nobody up, the next section's words come after a second as before, and another push on the way lands at once (`Scroller.hasten`, `cutShort`; films only): one that begins a second after the last, once 2 s of the flight have been seen.
- **A flight that is not fetched yet** is played from the line in the lightest size while the scroll waits with it, 4 s at most (`Reel.waits`, `PATIENCE`). At first such flights were left out, and the owner, on the preview, saw cuts only: at 10 Mbps every flight was missing.
- **Alternatives:** one long film with seeks (it stood still); adaptive streaming (a library, and less control at the joins); always 4K; the live city on strong computers (the long wait).

### ADR-147: The 3D city is prepared in the background, and a warning takes the place of the refusal (2027-01-01, branch `feat/film-first`)
- **Why:** with the film for everybody, whoever wants to fly waits for the whole city. And a computer that was too slow was refused for 30 days, though its owner may not mind.
- **Prepared** (`film/ahead.ts` and its worker): on computers the city's code, scans, models and lettering go into the browser's cache, about 17 MB at `high`, and a worker plans and shapes the skyline. It waits while clips are fetched or the page moves, and does nothing in a narrow or hidden window, with data saving, or on 2G and 3G. Nothing of it touches the graphics card: ADR-136 showed that this makes the film stutter.
- **Built on the click** (`film/joined.ts`, `beneath.ts`), on a canvas under the film, behind a small panel with a bar, a word for what is being done and a way out. The city is kept afterwards and draws nothing while the film shows.
- **A warning** (`film/doubt.ts`, `ui/play/AskPanel.tsx`): modest graphics, little memory or few cores are told before anything is loaded. A city that stays too slow even at its lowest settings is told after measuring (`film/speed.ts`, the limits of ADR-137). "Fly anyway" holds for the visit (`hvs:fly-anyway`, in `sessionStorage`). The old ban is removed from the browser.
- **Not offered** only without WebGL 2, or where the processor draws it.
- **Changed interface:** `PlayInfo.ask` and `stage`, `EngineHandle.anyway()` and `easiest()` are new; `PlayInfo.slow` is gone.
- **Measured** (by the same session): RTX 5060, click to flying 6.3 s the first time, 0.1 s the second. Radeon 610M: the second warning comes after 18 s.
- **Known limits:** the address of the city's code is read from the import the bundler wrote; if that ever looks different, the code is fetched at the click. Every computer that stays downloads the 17 MB, whether it flies or not.
- **Alternatives:** building in the background (stutters); fetching only at the click (a longer wait); keeping the refusal.

### ADR-148: The film is recorded in pieces, in every size at once (2027-01-01, branch `feat/film-first`)
- **Decision:** `npm run film:clips` draws each clip once in 4K and encodes it in all its sizes in the same pass (`scripts/film/clips-page.mjs`; `nv12.mjs` makes the sizes on the graphics card). `npm run film:pack` packs one archive for each time of day and size and writes `scripts/city-films.json`. They replace `film:record` and `film:shrink`.
- **Loops without a seam:** the last 0.6 s melt into the first, and the camera breathes once round in the 12 s, so that the loop has no beginning.
- **One key frame in a loop,** because a key frame looks a little different from its neighbours. Ways have four a second, for seeking.
- **The build** (`scripts/city-films.ts`) downloads the archives three at a time, checks each sum and unpacks only names like `stand-0.mp4`. `astro.config.mjs` then lists the whole sizes it finds.
- **A new recording gets a new folder** (`TAKE`, now `take-4`).
- **Numbers:** 15 clips in 9 sizes at 3 times of day are 405 clips, in 27 archives, 2.6 GB, in the release `city-film-4`. About 45 minutes on an RTX 5060.
- **Known limits:** Windows with Edge and a good graphics card. Vercel's Hobby plan built a preview with 2.2 GB of clips in about a minute.
- **Alternatives:** 405 single files in the release (many downloads); one archive for all (a size missing would be all missing); drawing each size on its own (several times as long).
