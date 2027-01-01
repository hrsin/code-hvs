# PORTING: Rewriting the site in another framework

This site was built to be ported (Brief §16, CLAUDE.md §3). Content, tokens and all logic are
framework-free. Only a thin Astro layer has to be rewritten. This guide maps that layer file by
file for three targets, and a working proof sits in [`examples/vanilla-port/`](../examples/vanilla-port/).

> **Proof.** `npm run example:build` builds the vanilla port with plain Vite (no Astro), and it
> runs in `npm run verify`. It mounts the 3D city's engine and a button with the same `data-behavior`
> attributes the lab uses.
>
> **Since 2026-12-15 (ADR-056)** the public site's interface is already React (`src/ui/city`), with
> no Astro imports. A React or Next.js port keeps that folder and replaces only what
> `CityLayout.astro` and `PlainPage.astro` do. The component tables below describe the lab and 404.

## 1. Layers: keep or rewrite

| Layer | Path | Port | Notes |
|---|---|---|---|
| Content | `src/content/**` (one YAML file, plus generated data) | **Copy as is** | Data only. Validate it with the zod schemas in `src/core/content/types.ts` and `siteTypes.ts`. |
| Design tokens | `src/design/tokens/*.json` → `src/design/generated/tokens.{css,ts}` | **Copy as is** | `node scripts/build-tokens.ts` regenerates them. Import `tokens.css` once, globally. |
| Global CSS | `src/design/styles/**` | **Copy as is** | Reset, typography and utilities. Everything is `var(--token)`. |
| Core logic | `src/core/**` + `tests/unit/core/**` | **Copy as is** | Framework-free TypeScript: the city's engine, behaviors, motion, nav, cursor, flags, lab auth/gate, contact (schema, providers, rate limit), SEO, AI client. Its unit tests come along too. It needs two path aliases (`@core`, `@design`) and a bundler that provides `import.meta.env` (or `isDev` reads `false`). |
| Component CSS | `src/ui/components/*.css` and each `.astro` `<style>` | **Copy the CSS** | The styling contract is class names + `data-*` attributes (section 4). Move the `<style>` blocks into CSS modules or global files as they are. |
| Scripts | `scripts/**` | **Copy as is** | Build-time Node scripts: tokens, OG images, diagrams, assets, security headers. `security-headers.ts` and `serve-build.ts` assume Vercel's Build Output, so drop them if you leave Vercel. |
| UI adapters | `src/ui/components/*.astro`, `src/ui/layout/*.astro`, `src/ui/lab/*.astro` | **Rewrite** | Templates only: props → markup (section 4). |
| UI glue | `src/ui/lib/*.ts` | **Rewrite the event wiring** | `shell.ts` and `bootBehaviors.ts` listen to `astro:page-load` / `astro:before-swap` and call `navigate()` from `astro:transitions/client`. Replace those with your router's hooks. `behaviorAttrs.ts`, `tokenStyle.ts` and `field.ts` are plain TS: keep them. |
| Routes | `src/pages/**` | **Rewrite** | Composition only: fetch content, render sections. |
| Content collections | `src/content.config.ts` | **Rewrite** | 30 lines: glob the folders and apply the core schemas. |
| Middleware | `src/middleware.ts` | **Rewrite** | The `/lab` gate. All decisions live in `core/lab/gate.ts` (`decide()`) and `core/lab/auth.ts`, so only the request/response plumbing changes. |
| API | `src/pages/api/contact.ts` | **Rewrite** | About 60 lines of plumbing around `core/contact` (`handleContact`, `chooseProvider`, `createRateLimiter`, `createResendProvider` / `createConsoleProvider`). |
| Lab routes | `src/pages/lab/**` | **Rewrite** | Server-rendered pages behind the gate. Every page must stay on-demand (never prerendered). |

## 2. The runtime contract (what every port must do)

1. **`<html class="no-js">`**, swapped to `js` before first paint. One of the two inline scripts
   in `BaseLayout.astro` does this, the other is the loader fallback timer. If their text changes,
   update the CSP hashes (docs/DEPLOY.md).
2. **Behaviors:** call `registerDefaultBehaviors()` once and `initBehaviors(root)` after each page
   render. Call `destroyBehaviors(root)` before the old DOM goes away. Behaviors are idempotent
   per element.
3. **City:** print `toCityContent(...)` as JSON in `<script type="application/json"
   id="city-content">` (see `CityLayout.astro`), then call `mountCity(root, plain)` from
   `src/ui/city/main.tsx`. It needs a real document for every address in `core/city/routes.ts`. For
   another UI framework, rewrite `src/ui/city` around `createEngine` (API in docs/SCENE.md).
   The gates of a first visit (`Gates.astro`) must be in the server's HTML too: the app only moves them
   (ADR-138). The bundler must set `PUBLIC_CITY_FILMS`, the sizes of the film it
   found, as `astro.config.mjs` does (ADR-146). `film/beneath.ts` reads the address of the city's code from the
   bundler's own `import()`: check that it still finds it.
4. **Page transitions:** `core/motion/transitions.ts` (`createTransitionController`) runs the
   overlay wipe. Call `leave()` before navigation and `enter()` after the new page renders, then
   move focus to the `h1` and announce the title in a live region.
5. **Reduced motion:** `core/motion/reducedMotion.ts` is the single source. Behaviors and the
   scene check it themselves.
6. **Flags:** `core/flags.ts` `createFlagReader()` reads the content file's `flags` and `PUBLIC_FLAG_*`. The
   adapter writes `data-flags` on `<html>` for CSS.

## 3. Recipes

### React / Next.js (App Router)
| Astro file | Next.js file |
|---|---|
| `src/ui/layout/BaseLayout.astro` | `app/layout.tsx`: html/body; `<City />` on public pages, `<Nav />` in the lab's layout |
| `src/pages/index.astro` (and every route) | `app/page.tsx`, `app/projects/page.tsx`, `app/projects/[slug]/page.tsx` (`generateStaticParams`) |
| `src/content.config.ts` + `src/ui/lib/content.ts` | `lib/content.ts`: `fs` + `gray-matter` (or any front-matter parser), then `projectSchema.parse()` |
| `src/middleware.ts` | `middleware.ts` with `matcher: ['/lab/:path*']` |
| `src/pages/api/contact.ts` | `app/api/contact/route.ts` (`export async function POST(req)`) |
| `src/pages/404.astro` | `app/not-found.tsx` |
| `src/ui/components/Button.astro` | `components/Button.tsx` (same markup, section 4) |

```tsx
// app/City.tsx: the whole public interface, client-side only.
'use client';
import { useEffect, useRef } from 'react';
import { mountCity } from '@ui/city/main';

export function City() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => void mountCity(root.current!, document.getElementById('plain')), []);
  return <div ref={root} id="city" />;
}
```

```tsx
// hooks/useBehaviors.ts: attach behaviors under a subtree, clean up on unmount.
import { useEffect, type RefObject } from 'react';
import { destroyBehaviors, initBehaviors, registerDefaultBehaviors } from '@core/behaviors';

let registered = false;
export function useBehaviors(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    if (!registered) (registerDefaultBehaviors(), (registered = true));
    const root = ref.current;
    if (!root) return;
    initBehaviors(root);
    return () => destroyBehaviors(root);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
// In a page: const main = useRef(null); useBehaviors(main, [pathname]); <main ref={main}>…
```

- **Transitions:** use the View Transitions API (`document.startViewTransition` around
  `router.push`) or Framer Motion `AnimatePresence`. Then call
  `createTransitionController(...)`'s `leave()` / `enter()` to keep the overlay wipe, or drop it.
- **Content:** `src/content/content.yaml` holds everything. `scripts/content.ts` has a Vite plugin
  (`import x from '@content/content.yaml?part=<name>'`) and `readContent()` for Node; `lib/content.ts`
  passes the parts through the schemas. The selectors in `core/content/selectors.ts`
  (`getPublicProjects`, `getFeaturedProjects`, …) take plain arrays, so they port unchanged.
  Render the Markdown with `remark` / `rehype`, and port the two plugins in
  `src/ui/lib/markdownPlugins.ts` (TODO-owner lines, Mermaid via pre-rendered SVGs).
- **Middleware:** `const verdict = decide(pathname, search, await verifySession(cookie, secret))`.
  If `verdict.allow` is false, `NextResponse.redirect(verdict.location)`, else `next()`; then set
  `LAB_HEADERS` on the response. `src/middleware.ts` shows the whole flow, flag overrides included.
- **Env:** `RESEND_API_KEY` and friends stay server-only (no `NEXT_PUBLIC_` prefix). Flags become
  `NEXT_PUBLIC_FLAG_*`, or keep reading the content file's `flags`.

### SvelteKit
| Astro | SvelteKit |
|---|---|
| `BaseLayout.astro` | `src/routes/+layout.svelte` (nav outside `<slot />`) |
| `src/pages/<route>.astro` | `src/routes/<route>/+page.svelte` + `+page.server.ts` (`load` reads content) |
| `src/middleware.ts` | `src/hooks.server.ts` `handle` |
| `api/contact.ts` | `src/routes/api/contact/+server.ts` |
| `404.astro` | `src/routes/+error.svelte` |

```svelte
<!-- City.svelte: keeps the React interface. For a Svelte one, build on createEngine (docs/SCENE.md). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { mountCity } from '@ui/city/main';
  let root: HTMLDivElement;
  onMount(() => void mountCity(root, document.getElementById('plain')));
</script>
<div bind:this={root} id="city"></div>
```

```ts
// src/lib/behaviors.ts: a Svelte action. Use it as <main use:behaviors>.
import { destroyBehaviors, initBehaviors, registerDefaultBehaviors } from '@core/behaviors';
registerDefaultBehaviors();
export function behaviors(node: HTMLElement) {
  initBehaviors(node);
  return { destroy: () => destroyBehaviors(node) };
}
```

Use `onNavigate` with `document.startViewTransition` for page transitions.

### Plain Vite + vanilla TS
See [`examples/vanilla-port/`](../examples/vanilla-port/): `index.html` holds the markup
contract, `main.ts` mounts behaviors and the city's engine, and `vite.config.ts` sets the two aliases.
For multiple pages, either use Vite's multi-page `build.rollupOptions.input`, or add a small
client router that calls `destroyBehaviors(main)` → swap → `initBehaviors(main)`. Server routes (contact, lab) need a separate server: a Vercel/Netlify
function or Hono/Express calling the same `core/contact` and `core/lab` modules.

## 4. Component contract

A port must output **the same elements, classes and `data-*` attributes**, because the CSS and
behaviors key off them. In the third column, `B` means `data-behavior` /
`data-behavior-opts`, built by `src/ui/lib/behaviorAttrs.ts`. Every component also accepts
`behaviors` (extra names; `-name` removes a default), `behaviorOpts`, `class` and `style`, and
passes other attributes through.

| Component | Props | Must render |
|---|---|---|
| Button | `variant` primary/ghost/hud/danger/link, `size` sm/md/lg, `href`, `type`, `disabled`, `loading`, `state` success/error, `tokens` | `<button\|a class="btn" data-variant data-size data-state? aria-disabled? aria-busy?>` › `span.btn__label` (`data-scramble-target` on hud), `span.btn__icon` (slots), `span.btn__loader>i×3` when loading. `tokens` → `style="--btn-bg: var(--color-…)"`. B default: `ripple` (+`scramble` on hud, none on link). |
| Link | `href`, `variant` default/muted/nav, `external`, `newTab` | `a.link[data-variant]`. External: `target=_blank rel="noopener noreferrer"`, `span.link__ext` ↗ + `span.visually-hidden` "(opens in a new tab)". |
| Card | `title`, `titleLevel`, `eyebrow`, `href`, `variant` default/hud, `as` | `article.card[data-variant][data-interactive?]` › `.card__media`, `.card__body` › `h3.card__title` (› `a.card__link` when `href`; the whole card is clickable via its stretched link), `.card__footer`. B default: `tilt` when `href`. |
| ProjectCard | `project`, `titleLevel`, `href` | A Card + `.pcard` › `p.pcard__summary`, `.pcard__metrics` › `span.pcard__metric-value` / `span.pcard__metric-label`, `.pcard__tags`. |
| Tag | `tone`, `variant` soft/outline/solid, `size`, `href`, `button` | `span\|a\|button.tag[data-tone][data-variant][data-size]` |
| Stat | `value`, `label`, `tone`, `count`, `countOpts` | `.stat[data-tone]` › `.stat__value` (B `counter` on it when `count`) + `.stat__label`. The final value is in the HTML (no-JS safe). |
| Section | `id`, `eyebrow`, `title`, `titleLevel`, `width`, `scrim` | `section.section[aria-labelledby][data-scrim?]` › `.ctr` › `.section__head` › `.section__eyebrow` + `h2#<id>-title`. B default: `reveal`. |
| Heading / Text | `level` / `as`, `variant`, `tone` | `h<n>\|<as> .text[data-variant][data-tone]` |
| Container | `as`, `width` default/prose/full | `.ctr[data-width]` |
| HudFrame | `label`, `tone`, `pad` | `.hud[data-tone][data-pad]` › `.hud__label`, `.hud__ticks` |
| Icon | `name`, `label`, `size` | `svg.icon[data-size]` › `<use href="#i-<name>">` (sprite from `IconSprite.astro`). With `label`: `role=img aria-label`, otherwise `aria-hidden`. |
| FormField / Input / Select / Textarea | `label`, `name`, `id`, `hint`, `error`, `required`, `disabled`, … | `.field[data-invalid?]` › `label.field__label[for]` (+ `.field__req`), the control with `aria-describedby` → `.field__hint` / `.field__error` (`aria-invalid` when error). |
| Modal | `id`, `title`, `size`, `closeLabel` | `dialog.modal#<id>[data-size][aria-labelledby]` › `.modal__panel` › `.modal__head` (+ `button.modal__close`), `.modal__body`, `.modal__foot`. Openers: any `[data-modal-open="<id>"]`. B default: `modal`. |
| Tooltip | `text`, `placement` | `span.tip[data-placement]` wrapping the trigger, + `span.tip__bubble[role=tooltip]`. B default: `tooltip`. |
| Toast | `placement` | One `.toasts[data-placement][aria-live]` region per page. `core/ui/toast.ts` fills it. |
| TimelineItem | `period`, `title`, `org`, `current`, `titleLevel` | `li.tl[data-current?]` › `.tl__node`, `.tl__period`, `.tl__body`, inside `ol.timeline`. B default: `reveal`. |
| Prose | — | `.prose` around rendered Markdown. TODO-owner blocks carry `data-todo-owner` (hidden in production). |

Component tokens (`--btn-*`, `--link-*`, `--card-*`, …) are defined in each component's CSS.
The three customization levels (global tokens → variant → instance `style`) therefore work the
same in any framework.

## 5. Checklist for a port
- [ ] `npm run test` (core unit tests) passes, unchanged.
- [ ] Every route renders one `h1` and the same landmarks; port the Playwright suite
  (`tests/e2e/**`). It drives the DOM, not Astro, so most specs run as they are.
- [ ] The CSP still holds: no new inline scripts or `on*=` handlers
  (`tests/e2e/security-headers.spec.ts`).
- [ ] With JS disabled, content shows (`no-js`), and with WebGL off the fallback image shows.
- [ ] Lighthouse budgets (`lighthouserc.cjs`) are still met.
