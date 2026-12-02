# PHASE 08: Detail pages (projects, experience, skills) & contact

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
Build the in-depth pages linked from the nav and landing page, plus a working, spam-resistant contact form. The scene stays behind each page at its waypoint, dimmed for readability.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§3, §10, §11, §12 (visibility only), §15 (SEO)**.
3. `git status`, `git log --oneline -10`; confirm `phase-07-complete`. Handle interruptions via `00-RESUME.md`.
4. **Ask me in the preflight:** "Do you have a Resend API key and verified sender domain ready? If not, I'll build the provider with a dev 'console' provider and you can add the key later." Continue either way.
5. Copy T1–T8 into the task board, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: `/projects` index**
- A filter bar (All + categories derived from the data) using `Button variant="ghost"` with `aria-pressed`. The URL syncs (`?c=embedded`), so filtered views are shareable. The grid animates with FLIP (GSAP Flip plugin, or a hand-rolled version in `src/core/motion/flip.ts`). Only `getPublicProjects()` appears.
- ✅ Filtering via keyboard works; the URL deep link restores the filter; there's an empty state.

**T2: `/projects/[slug]` detail**
- `getStaticPaths` for public **and** unlisted projects (unlisted get `noindex`). The layout: a hero (title, role, period, stack chips, metrics as `Stat`s) → rendered Markdown sections with styled prose (`src/ui/components/Prose.astro`: headings, code, tables, figures, callouts) → links → prev/next.
- Mermaid diagrams (if present in Markdown) render **at build time** to SVG (record the tool in an ADR; prefer one with no runtime JS).
- `TODO(owner)` markers in content render as a subtle "details coming soon" note in production and are highlighted in dev.
- ✅ All 5 projects render; `lab-sample` 404s publicly (lab routing is phase 09).

**T3: `/experience`**
- The full timeline with every bullet; per-role anchors `#lead`, `#daq`, `#bms`; `#achievements` (award cards with a subtle trophy glow) and `#education` (CGPA and honors). The timeline line draws on scroll. Arriving at a hash scrolls smoothly with an offset for the nav, including after a view transition.
- ✅ Deep links from scene props (`/experience#bms`) land correctly.

**T4: `/skills`**
- The groups with each skill's "used in" links (resolved via selectors). An optional lightweight constellation view (SVG or 2D canvas, behind a toggle, with no extra dependency): skills as nodes linked to projects. A legend, and hover to highlight a node's neighbors.
- ✅ Usable without the constellation; the constellation is keyboard accessible or hidden from AT with the list as the equivalent.

**T5: Contact core (framework-free)**
- `src/core/contact/schema.ts` (zod: name 2–80, a valid email, a subject enum, message 20–4000, honeypot empty, `elapsedMs ≥ 3000`).
- `provider.ts` interface `{ send(msg): Promise<Result> }`, `resend.ts` and `console.ts` (dev). A rate limiter `rateLimit.ts` (sliding window per IP; in-memory with a note about Vercel KV/Upstash for production; record an ADR).
- ✅ Unit tests for schema edge cases and the limiter.

**T6: `/api/contact` route + `/contact` page**
- `src/pages/api/contact.ts` with `prerender = false`: parse, validate, rate-limit, send and return typed JSON errors. **No secrets in responses or logs.** The provider is chosen by env (it falls back to `console` if `RESEND_API_KEY` is unset in dev; in production with no key it returns 503 with a mailto hint).
- The page: `FormField`s with inline validation (on blur, then on change), a submit `Button` with loading → success or error states (§6 table), `aria-live` status and a mailto fallback link prefilled with the message on failure. It also shows a copy-email button, socials and the resume download. The phone shows only if `showPhone`.
- ✅ e2e: invalid submit shows errors; a valid submit with the console provider shows success; the honeypot rejects silently.

**T7: SEO for all pages**
- A `SEO` component: title template `"%s · Harshvardhan Singh"`, description, canonical, OG and Twitter tags. OG images are **generated at build time** per project and page (Satori + resvg, or an Astro OG integration; record an ADR) in the site's HUD style.
- JSON-LD: `Person` (with sameAs GitHub and LinkedIn) on `/`, and `CreativeWork` per project. Sitemap verified (no lab).
- ✅ Validate JSON-LD (schema check in a unit test); OG images exist in `dist/`.

**T8: Detail-page QA**
- Test page transitions between all detail pages (the camera flies to each waypoint), back/forward, hash links, all widths and Lighthouse on `/projects/six-layer-ecu` and `/contact`.
- ✅ Scores are recorded; no console errors.

## Exit checklist
- [ ] T1–T8 DONE; verify and e2e pass
- [ ] The contact form works end to end with the console provider (and Resend, if the key was provided); spam guards are tested
- [ ] No secrets in the repo or responses
- [ ] Every page has a unique title, description and OG image
- [ ] Tag `phase-08-complete`; "Next: prompts/09-lab-flags-ai-future.md"
