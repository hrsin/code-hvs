# Neon-deck UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> The owner asked for the work to go ahead; it runs natively in one session.

**Goal:** Replace the public UI of code-hvs.com with neon-deck, keeping content, addresses, contact, lab and SEO.

**Architecture:** neon-deck's framework-free code goes to `src/core/city/`, its React code to `src/ui/city/`. Each public
Astro page renders `CityLayout`: head, readable static HTML, a JSON block with the content, and the script that mounts the
React app. The app routes by path with the History API, so moving between pages never rebuilds the city.

**Tech Stack:** Astro 7, React 19, three r187, GSAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-neon-deck-ui-design.md`

## Global Constraints
- `D:\ui-components\neon-deck` is read-only.
- Do not change the engine's geometry, shaders, camera keys, timeline or `CITY_SEED`; the high tier looks as in neon-deck.
- `src/core/**` imports no framework. React only in `src/ui/city/**`.
- No facts outside `src/content/**`. Any place narrower than "Mumbai, India" appears nowhere in the built site.
- New dependencies get a line in `docs/DECISIONS.md`. `npm run verify` passes before each commit that claims a task done.
- CSP stays strict: no new inline-script hashes unless unavoidable.

## Review Focus
1. A shared link straight to `/projects/six-layer-ecu`: the project shows without waiting for the city, and Back leads home.
2. Browser back/forward between home, About and a project: right page, title and scroll position, no reload.
3. WebGL missing or lost mid-visit: panels readable and contact usable, never an endless loader.
4. An unknown project address: the 404 page, not an empty city.
5. A failed or rate-limited contact send: the message is kept and a filled-in email link appears.

## Tasks

### Task 1: Copy neon-deck in
**Files:** create `src/core/city/**`, `src/ui/city/**`, `public/textures/<5 sets>`; modify `package.json`,
`astro.config.mjs`, `tsconfig.json`, `eslint.config.js`, `docs/DECISIONS.md`.
**Produces:** `createEngine(canvas, callbacks, signal)` in `@core/city/engine/Engine`; `mountCity(root)` in `@ui/city/main`.
- [ ] Copy with a one-off script that only rewrites import paths. Add react, react-dom, their types, the Plex fonts.
- [ ] `astro check`, eslint and the Vite build accept the copied code.

### Task 2: Content seam
**Files:** create `src/core/content/cityContent.ts`, `src/content/site/city.json`; modify the project schema (optional
`card`), project front matter, `src/core/city/content.ts`, `src/core/city/showcase/content.ts`.
**Produces:** `toCityContent(content): CityContent`; the copied modules keep their exported names and read the page's
`<script type="application/json" id="city-content">`.
- [ ] Tests first (`tests/unit/core/content/cityContent.test.ts`): five projects in order, three roles newest first, three
      stats, a Markdown section with `TODO(owner)` is dropped, no place narrower than "Mumbai, India" in the JSON, no phone number.

### Task 3: Real addresses
**Files:** create `src/core/city/routes.ts`, `src/ui/layout/CityLayout.astro`; rewrite `src/ui/city/ui/pages.ts`,
`src/ui/city/showcase/route.ts`, `src/pages/{index,about,experience,skills,contact}.astro`, `src/pages/projects/*`.
**Produces:** `parseRoute(pathname): CityRoute` = `{page:'home'} | {page:'about', section?} | {page:'projects'} |
{page:'project', slug} | {page:'contact'}`.
- [ ] Unit tests for `parseRoute` incl. trailing slash and unknown paths.
- [ ] E2e: direct load, click-through and back/forward for every address; titles follow; `/experience#bms` lands.

### Task 4: Contact
**Files:** create `src/ui/city/contact/{ContactForm,ContactPage}.tsx`; modify the contact panel.
**Consumes:** `validateField`, `sendContact`, `mailtoHref`, `outcomeMessage`.
- [ ] E2e: invalid, sent (mocked), rate-limited keeps the text and offers the email link.

### Task 5: Quality levels and fallback
**Files:** move `quality.ts`, `deviceSignals.ts` to `src/core/city/`; modify `Engine.ts` (tier option, FPS probe,
context loss), `App.tsx`, `styles.css`.
- [ ] E2e: `?quality=off` shows five readable panels and no canvas; context loss ends in the same state.

### Task 6: Lab and 404 in the new look
**Files:** `src/design/tokens/*.json`, `fonts.css`, `BaseLayout.astro`, `shell.ts`, OG fonts.
- [ ] `npm run contrast` passes; lab e2e specs pass.

### Task 7: Remove the old UI
- [ ] Delete `src/core/scene`, old landing/detail sections and behaviours nothing imports, their tests, `/lab/scene`.
- [ ] Replace e2e specs for the old UI; update README, PORTING, SCENE, HANDBOOK, PROGRESS and DECISIONS.

### Task 8: Verify
- [ ] `npm run verify`, the full Chromium e2e run, and a visual comparison with neon-deck at 1440 and 390 px.
