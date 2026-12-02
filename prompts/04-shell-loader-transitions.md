# PHASE 04: App shell, loader, page transitions, cursor, smooth scroll

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
Build the persistent shell every page lives in: layout, nav, footer, initial loading sequence, animated page transitions, custom cursor and smooth scroll. **No view may break during or after an animation.** Content must always end up visible, correctly positioned and accessible. The 3D canvas arrives in phase 05; here, reserve a persistent `SceneCanvas` slot with a static gradient placeholder.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§3, §8 (all), §6 (Button states), §15 (a11y/perf)**.
3. `git status`, `git log --oneline -10`; confirm `phase-03-complete`. Handle interruptions via `00-RESUME.md`.
4. Copy T1–T9 into the task board, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: BaseLayout**
- `src/ui/layout/BaseLayout.astro`: `<html class="no-js">` swapped to `js` by an inline script, meta/SEO props (title, description, og), skip link, landmarks (`header`/`main`/`footer`), `<ClientRouter />`, global CSS, and `initBehaviors` on `astro:page-load` with `destroyBehaviors` on `astro:before-swap`.
- Persistent elements: `SceneCanvas` (placeholder), `Nav`, `Cursor`, `TransitionOverlay` and the toast region, all with `transition:persist`.
- ✅ Navigating between two stub pages keeps the nav DOM node identity (a Playwright test asserts it).

**T2: Route stubs**
- Pages for every route in §3 (index, projects, projects/[slug], experience, skills, contact, 404, lab/index), each with a real `<h1>` and placeholder content from the content layer.
- ✅ All routes build; e2e smoke covers all routes (200 status and an h1).

**T3: Nav**
- Desktop: monogram "HVS" (an SVG that animates its stroke on hover), links from `nav.json`, the active-route indicator (an animated underline that slides between items using a persisted element), Contact as `Button variant="hud"`, and a resume download icon.
- Mobile (< 768px): a hamburger morphs to X, opening a full-screen menu with a staggered link reveal, focus trap, Esc to close, and body scroll lock without layout shift.
- The nav hides on scroll down and shows on scroll up, with a glass blur background after 40px of scroll.
- ✅ Keyboard-only navigation works; there is no CLS when the menu opens (measured).

**T4: Footer**
- Socials, resume download, credit line, reduced-motion indicator, sound toggle (wired to the `sound` behavior's global mute) and a back-to-top magnetic button.
- ✅ All links are correct; external links have `rel="noopener noreferrer"` and the ↗ icon.

**T5: Motion presets (`src/core/motion/presets.ts`, framework-free)**
- GSAP timelines: `loaderSequence(el, progressSource)`, `pageLeave(el)`, `pageEnter(el)` and `overlayWipe(el, direction)`. They read durations and easings from `tokens.ts`. Every preset returns a promise and a `kill()`, and reduced motion swaps it for an instant or opacity-only variant.
- `lenis.ts`: create and destroy Lenis, synced to the GSAP ticker and ScrollTrigger. Disabled for reduced motion and on touch devices where it harms native scroll.
- ✅ Unit tests with GSAP mocked for the promise and reduced-motion branches.

**T6: Initial loader (§8.1)**
- `Loader.astro` + `src/core/motion/loaderController.ts`: the boot-sequence HUD (SVG monogram draw, typed mono lines, progress bar). The progress source is an interface (`subscribe(cb: (p:number)=>void)`); for now a fake source resolves on `window.load`. Phase 05 swaps in the real scene loader.
- Rules: minimum 1.2s, maximum 6s, a Skip button, a short version on a repeat visit in the same session, no loader when there's no JS, and `aria-busy` on main until done. The loader is removed from the DOM afterwards.
- The hero `<h1>` exists in HTML underneath (LCP is not blocked).
- ✅ e2e: the loader disappears within 6s and the h1 is visible; with `reducedMotion: 'reduce'` it fades only.

**T7: Page transitions (§8.2)**
- Hook `astro:before-preparation` (play `pageLeave` + overlay wipe in), `astro:after-swap` (reset or restore scroll, re-init behaviors) and `astro:page-load` (`pageEnter` + wipe out, focus moves to `<h1>` for screen readers, route announced via `aria-live`).
- Back/forward reverses the wipe direction. Rapid double navigation must not leave the overlay stuck (kill running timelines).
- ✅ An e2e test clicks through 5 routes quickly, then asserts the overlay is hidden, the main content is visible and opaque, and there are no console errors.

**T8: Custom cursor (§8.4)**
- `Cursor.astro` + `src/core/cursor/cursor.ts`: a ring + dot with lerp. States: default, link/button (grow), `cursorLabel` text, `target` (for 3D props, used in phase 06) and hidden over inputs. Only for `(pointer: fine)` without reduced motion; the system cursor is otherwise untouched.
- ✅ Disabling the cursor restores the system cursor; no perf jank (one rAF loop only).

**T9: Shell hardening**
- Test at 360, 768, 1280 and 1920 widths, plus 200% browser zoom. Fix overflow and focus-order issues. Check that `scrollbar-gutter` prevents shift when the menu opens.
- Write a short `docs/MOTION.md`: every animation, its trigger and its reduced-motion behavior.
- ✅ A Lighthouse a11y score ≥ 95 on a stub page (log the score).

## Exit checklist
- [ ] T1–T9 DONE; verify passes; e2e passes
- [ ] Rapid-navigation test passes (no stuck overlay or hidden content)
- [ ] Reduced motion works end to end
- [ ] No CLS from the loader, menu or transitions
- [ ] Tag `phase-04-complete`; "Next: prompts/05-3d-engine.md (recommend Opus for 05–06)"
