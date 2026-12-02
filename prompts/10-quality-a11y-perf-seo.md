# PHASE 10: Quality pass: accessibility, performance, SEO, cross-browser, rules audit

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root. Opus is recommended.

## Context
The site is feature-complete. This phase **audits and fixes** against the quality bars in the brief. It also audits that **every instruction in CLAUDE.md and the brief was actually followed** across all earlier phases. Be skeptical: assume something was missed and look for it.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/SCENE.md` and `docs/MOTION.md`.
2. Read **all** of `docs/PROJECT_BRIEF.md`.
3. `git status`, `git log --oneline -30`; confirm `phase-09-complete`. Handle interruptions via `00-RESUME.md`.
4. Copy T1–T8 into the task board, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: Requirements traceability audit**
- Create `docs/AUDIT.md`: a table of **every** requirement in Brief §1–§16 and CLAUDE.md §2–§5 (one row each: ID, requirement, where it's implemented (file:line or route), how it's verified (test name or manual) and the status ✅/⚠️/❌).
- Every ❌/⚠️ becomes a task appended to this phase's board (T8a, T8b…), or goes to the backlog with my approval.
- ✅ No requirement is left without a row.

**T2: Accessibility (WCAG 2.1 AA)**
- Add `@axe-core/playwright` (with an ADR) and run axe on every public route and on states (menu open, modal open, form errors, AI terminal open with the flag on). Fix all serious and critical issues.
- Manually check keyboard-only flows (skip link, nav, menu, cards, filters, form, scene mirror, toasts), the focus order after page transitions, screen-reader announcements of route changes, and 200%/400% zoom reflow.
- ✅ axe reports zero serious/critical issues; the manual checklist is in AUDIT.md.

**T3: Performance**
- Lighthouse CI (`@lhci/cli`, with an ADR) on `/`, `/projects`, a project page and `/contact` for mobile and desktop profiles. Hit the §15 targets.
- Typical fixes: font subsetting/preload, image `srcset` + AVIF/WebP via `astro:assets`, deferring the scene until idle, reducing first-load behaviors, code-splitting GSAP plugins, checking the gzip size of `three` chunks and tree-shaking `three/examples` imports.
- ✅ The scores table is in AUDIT.md; budgets are enforced in the LHCI config (assertions).

**T4: Motion & view integrity**
- Stress-test: rapid navigation (10 clicks in 3 s), back/forward spam, resize during a transition, scrolling during the loader, switching reduced motion on mid-session (the media query change event), tab switching during `flyTo`, slow CPU (6x throttle).
- **No state may leave content hidden, offset or duplicated.** Add e2e tests for the worst cases.
- ✅ All stress tests pass.

**T5: Cross-browser & devices**
- Playwright projects for chromium, firefox and webkit, plus mobile emulation (iPhone 14, Pixel 7). Fix Safari specifics (View Transitions support, `backdrop-filter`, WebGL2 quirks, clipboard, `100dvh`).
- Touch: no hover-only functionality (each hover effect has a tap or focus equivalent).
- ✅ The e2e suite is green on all projects.

**T6: SEO & metadata final**
- Check every route for a unique title and description, canonical, OG image, JSON-LD validity, sitemap and robots correctness, the 404 page (the themed "signal lost" page with the `notFound` waypoint), favicons and a web manifest (HVS monogram, theme-color `#07080B`).
- ✅ The SEO checklist is in AUDIT.md.

**T7: Code health**
- Remove dead code, check for files over 250 lines, look for `any` without a reason, unhandled promises, missing disposes and stray `console.log`s. Confirm the architecture lint still guards `src/core`. Get the README up to date.
- Add `npm run verify:full` = verify + e2e + LHCI.
- ✅ verify:full passes.

**T8: Fix list from T1 (T8a, T8b, …)**
- Work through every ❌/⚠️ from the audit.
- ✅ AUDIT.md is all ✅, or each remaining item is explicitly deferred to the backlog with my OK.

## Exit checklist
- [ ] T1–T8 DONE; `npm run verify:full` passes
- [ ] AUDIT.md is complete: every requirement traced and verified
- [ ] Lighthouse and axe targets are met and enforced in config
- [ ] The stress tests pass on all browsers
- [ ] Tag `phase-10-complete`; "Next: prompts/11-deploy-and-porting-docs.md"
