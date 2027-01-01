# MOTION: every animation, its trigger, and what reduced motion does

All durations and easings come from the motion tokens (`src/design/tokens/motion.json`).
- **CSS:** under `prefers-reduced-motion: reduce`, the generated `--dur-*` values become 0ms. `global.css` adds a safety net that caps any other animation or transition at `--dur-instant`.
- **JS:** behaviors and presets read `prefersReducedMotion()` (`src/core/motion/reducedMotion.ts`). GSAP eases are built from the same `cubic-bezier()` tokens (`src/core/motion/easing.ts`, ADR-012).
- **Rules (Brief §15, CLAUDE.md §4):** no layout shift, never block input, never hide content from screen readers, glitch ≤ 3 flashes/s.

## Shell (phase 04)

| Animation | Where | Trigger | Normal | Reduced motion |
|---|---|---|---|---|
| Boot loader | `Loader.astro`, `core/motion/loaderController.ts` + `loaderSequence.ts` | First full page load | HVS stroke draw, mono lines "type" in (stepped clip), progress bar follows the progress source. At 100%, content fades and two shutters split. Minimum 1.2s, maximum 6s **from navigation start** (a script that starts late gets only what is left; after 6s it removes the loader at once), Skip button. | No intro animation; a single fade-out. Same timing gates. |
| Short boot (repeat visit) | same | Full page load once `sessionStorage['hvs:booted']` is set | No intro, minimum 400ms, quick shutter split | Fade-out |
| No JS | `Loader.astro` | — | Loader never renders (`.js` gate) | — |
| Loader failsafe | `Loader.astro` CSS | 7s after paint if the script never ran | Loader hidden by a CSS animation | Same |
| Loader late (slow network) | inline timer in `BaseLayout.astro` + `Loader.astro` CSS | 6s after navigation start, loader script not started yet | `<html class="loader-late">` hides the loader so the painted text is readable; when the script arrives the hero scramble and stat count-up do not replay (`introSkipped()`) | Same |
| Page leave | `core/motion/presets.ts` `pageLeave` | `astro:before-preparation` | `<main>` fades and slides up 24px (`--dur-base`, in-out) | Opacity only (`--dur-fast`) |
| Overlay wipe in | `overlayWipe(el,'in')` | `astro:before-preparation` (with leave) | Scanline overlay sweeps across via clip-path (`--dur-base`). On back/forward the sweep runs right→left. | Overlay fades in, no sweep |
| Overlay wipe out | `overlayWipe(el,'out')` | `astro:page-load` after a navigation | Sweep continues off the far edge, then hidden | Fade out |
| Page enter | `pageEnter` | `astro:page-load` after a navigation | Top blocks (or `[data-enter]` items) rise 24px and fade in, staggered. Inline styles are cleared at the end. | `<main>` opacity fade only |
| Focus + announce | `core/motion/transitions.ts` | `astro:page-load` after a navigation | Focus moves to the new `<h1>` (no ring, no scroll). Astro's `.astro-route-announcer` (aria-live) reads the title. | Same (not motion) |
| Rapid-navigation safety | `createTransitionController` | Any navigation while another runs | Reuses a running leave, kills a running enter, a watchdog resets after 8s | Same |
| Nav hide/show | `core/nav/scrollState.ts`, `nav.css` | Scroll down past 80px hides; scrolling up shows; focus inside the nav always shows | `translate` (`--dur-base`) | Instant (0ms) |
| Nav glass | `nav.css` | Scroll > 40px | `::before` blur layer fades in | Instant |
| Active-route indicator | `core/nav/index.ts`, `nav.css` | Route change, resize, fonts loaded | Underline slides and resizes (`--dur-slow`); the first placement jumps | Instant |
| Monogram redraw | `Monogram.astro` | Hover or focus on the logo | Stroke draw, staggered per letter | Instant (no visible draw) |
| Mobile menu | `nav.css`, `core/nav/menu.ts` | Hamburger click or Enter | Bars morph to an X, the panel fades, links stagger up | Instant |
| Smooth scroll | `core/motion/lenis.ts` | Wheel / programmatic scroll | Lenis on the GSAP ticker, feeding ScrollTrigger | **Off**: native scroll (also off on touch-only devices) |
| Back to top | `scrollTo` behavior | Click | Lenis or native smooth scroll to `#main`, then focus | Instant jump, then focus |
| Custom cursor | `core/cursor/cursor.ts`, `Cursor.astro` | Pointer move (fine pointer only) | Dot exact, ring lerps (0.2 per frame, one rAF that sleeps when settled). Grows over links, label for `cursorLabel`, diamond for `target`, hidden over text inputs. | **Off**: the system cursor is untouched |
| Skip link | `shell.css` | Keyboard focus | Slides into view (`--dur-fast`) | Instant |
| Footer motion indicator | `Footer.astro` | — | "Motion: full" | "Motion: reduced" (CSS media query) |

## Behaviors (phase 02, `src/core/behaviors/`)

| Behavior | Trigger | Normal | Reduced motion |
|---|---|---|---|
| `magnetic` | Hover (fine pointer) | Drifts toward the cursor, springs back | No-op |
| `ripple` | Press | Ink ripple from the pointer | No-op |
| `reveal` | Enters the viewport | Fade/rise in once | Content shown immediately |
| `scramble` | Hover / reveal | Characters scramble to the label | No-op |
| `glitch` | Hover | RGB-split flicker, ≤ 3 flashes/s | No-op |
| `tilt` | Hover (fine pointer) | 3D tilt toward the pointer | No-op |
| `counter` | Enters the viewport | Counts up to the value | Final value at once |
| `parallax` | Scroll | Depth offset | No-op |
| `cursorLabel` | Hover | Asks the cursor to show a label | No-op (no custom cursor) |
| `sound` / `soundToggle` | Click / hover | Short blip, off by default | Not motion; unaffected |
| `tooltip`, `modal`, `scrollTo` | Hover/focus, click | Fades (token durations) | Instant |

## The city (public site, ADR-056)

The shell and behavior tables above now apply to the lab and the 404 page only.

| Animation | Where | Trigger |
|---|---|---|
| Camera flight in the live city | `core/city/halcyon/camera/` (`scroll.ts`, `timeline.ts`, `rig.ts`) | Scroll, the rail, the menu |
| Night, dusk, day | `ui/city/ui/SkySwitch.tsx` (`engine.setMood`) | The switch in the bar |
| The opening: gates with a fan of lights, and a name that becomes the headline | `ui/layout/Gates.astro`, `ui/city/ui/Opening.tsx`, `core/city/opening/` (times, lights, ways of the words), `gates-light.css` | A first visit, and again after 30 days, at `/` without a section. They part at the first picture, after 1.2 s at the latest, in 0.9 s (touch: 0.6). Any key, wheel, click or touch opens them. Never with reduced motion |
| The film: loops, flights, melts | `core/city/film/` (`clips.ts`, `reel.ts`, `timing.ts`) | Always moving while the page rests; a flight takes 5.3 to 11.8 s, and another push ends it; a turn 1.7 s. A way and a loop melt in 0.2 s, a jump in 0.3 s. With reduced motion still pictures take its place |
| The thread of roles turns | `core/city/halcyon/city/marks/billboard.ts`, `camera/holds.ts` (`roleAt`) | Scroll, swipe or arrow key at Experience. A cut with reduced motion |
| Free flight, photo mode | `ui/city/ui/play/`, `core/city/halcyon/camera/{flight,spring,views}.ts` | The buttons, F and P; Space changes the view; Esc goes back |
| Controls step back | `ui/city/ui/useIdle.ts`, `live.css` | 5 s without input |
| Large headlines open from narrow to wide | `ui/city/type/Headline.tsx`, `core/city/type/fit.ts` | A section of the home page arrives |
| Words that act: letters that stack, a wave, 20x, 190+, 40% | `core/city/type/acts.ts` | The same; at once in their finished state with reduced motion |
| Headings and words of the pages | `ui/city/type/` | A page or a part of it comes into view |
| Project cards | `core/city/showcase/orbit.ts` | Drag, arrow keys, the pause and step buttons |
| Map, skills, activity | `core/city/about/` | Scroll on `/about` |
| Buttons | `core/city/action/` | Hover, focus, press |

Reduced motion is read from `prefers-reduced-motion` in each of these; `city-scene.spec.ts` and
`a11y.spec.ts` hold the browser checks.

## Text contrast in the city

Text sits over a picture, so token pairs alone can't prove AA. `tests/e2e/helpers/contrast.ts`
records each text run's boxes, colour and required ratio (4.5:1, or 3:1 for large text), hides the
text, screenshots what is left, and keeps the 5th percentile of the contrast against those pixels.
`tests/e2e/contrast.spec.ts` scrolls each page with it at 1440 and 390 px, night and day, on the
still version. The live 3D is not measured.

## Testing
- Unit tests (`tests/unit/core/motion/*`) mock GSAP and assert both branches of every preset, the kill-safety and the loader gates.
- E2E: see `tests/e2e/README.md`.
