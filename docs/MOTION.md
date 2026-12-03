# MOTION: every animation, its trigger, and what reduced motion does

All durations and easings come from the motion tokens (`src/design/tokens/motion.json`).
- **CSS:** under `prefers-reduced-motion: reduce`, the generated `--dur-*` values become 0ms. `global.css` adds a safety net that caps any other animation or transition at `--dur-instant`.
- **JS:** behaviors and presets read `prefersReducedMotion()` (`src/core/motion/reducedMotion.ts`). GSAP eases are built from the same `cubic-bezier()` tokens (`src/core/motion/easing.ts`, ADR-012).
- **Rules (Brief §15, CLAUDE.md §4):** no layout shift, never block input, never hide content from screen readers, glitch ≤ 3 flashes/s.

## Shell (phase 04)

| Animation | Where | Trigger | Normal | Reduced motion |
|---|---|---|---|---|
| Boot loader | `Loader.astro`, `core/motion/loaderController.ts` + `loaderSequence.ts` | First full page load | HVS stroke draw, mono lines "type" in (stepped clip), progress bar follows the progress source. At 100%, content fades and two shutters split. Minimum 1.2s, maximum 6s, Skip button. | No intro animation; a single fade-out. Same timing gates. |
| Short boot (repeat visit) | same | Full page load once `sessionStorage['hvs:booted']` is set | No intro, minimum 400ms, quick shutter split | Fade-out |
| No JS | `Loader.astro` | — | Loader never renders (`.js` gate) | — |
| Loader failsafe | `Loader.astro` CSS | 7s after paint if the script never ran | Loader hidden by a CSS animation | Same |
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

## Landing page (phase 07)

| Animation | Where | Trigger | Normal | Reduced motion |
|---|---|---|---|---|
| Hero name scramble-in | `Hero.astro` (`scramble`, trigger `loader`) | Boot loader exits (at once on client navigation / no loader) | Display-font glyphs settle left to right over 900ms; the heading box is held so nothing re-wraps | Static text |
| Hero stats count-up | `Hero.astro` (`Stat` → `counter` `afterLoader`) | Loader exits, then in view | Count up (`--dur-cinematic` × 2); non-numeric "Best Firmware" is static | Final value at once |
| Scroll dolly | `core/motion/scrollScene.ts`, `ui/lib/landingScroll.ts` | Scroll on `/` | Camera glides hero → projects → experience → skills → contact along the spline, holding on each while its section fills the screen; damped (12/s); reversible | No scrub: the camera cuts (cross-fade) when a new section crosses the viewport centre |
| Featured strip | `hscroll` behavior, `FeaturedProjects.astro` | Scroll through `#projects` (≥ 64rem) | Section pins; vertical scroll slides the card row left (scrubbed, reversible). Keyboard focus jumps the page so the focused card is centred | Not pinned: a plain grid/stack |
| Card glitch-reveal | `reveal` + `glitch` `onReveal` | Card first enters the viewport | Fade/rise in plus one RGB-split flash (well under 3/s) | Shown at once, no flash |
| Prop highlight | `sceneHighlight` → `scene.highlight` | Hover / focus a card | The card's billboard or prop gets its hover effect and rim glow (fade 8/s) | Rim on/off instantly; prop hover effects follow the scene's own reduced-motion rules |
| Skill chip highlight | `sceneHighlight` (`related`, `toggle`), `SkillsClusters.astro` | Hover / focus a skill chip; click, tap or Enter pins it | The skill's projects light in the scene; their featured cards get a primary border and tight glow (`data-related`); a pinned chip turns solid; `:active` chip scales to 0.96 (`--dur-fast`) | Same states, no press scale |
| Timeline line draw | `drawLine` behavior, `ExperienceTimeline.astro` | Scroll through `#experience` (top 75% → bottom 60%) | SVG line (`pathLength=1`, dash offset from `--draw`) draws along the nodes, vertical on mobile, horizontal from 64rem; each node fills and pulses once (`--dur-slow`) when reached; scrubbed, so it undraws on the way up | Line complete from the start (`--draw` unset), nodes unfilled, no pulse |
| Contact CTA | `ContactCta.astro` (HudFrame link, `magnetic` 0.12), `copyText` | Hover / focus the "Open a channel" panel; click "Copy email" | Panel frame shifts to accent with a tight glow, arrow slides `--space-2` (`--dur-base`), press scales 0.98; copy: `aria-busy` while writing, then the button flashes success (`--dur-slow`, held ~1.8s) and a polite toast says "Email copied" (or the address is selected and the toast says so) | No arrow slide, no press scale, no magnetic pull; colour and toast unchanged |
| Scroll cue | `Hero.astro` | Always | Dot slides down a 1px track, loop of `--dur-cinematic` × 2; click smooth-scrolls (`scrollTo`) | No loop; instant jump |

## Testing
- Unit tests (`tests/unit/core/motion/*`) mock GSAP and assert both branches of every preset, the kill-safety and the loader gates.
- E2E: `loader.spec.ts` (6s bound, skip, short repeat, reduced motion fades only, no-JS), `transitions.spec.ts` (5 rapid clicks settle, focus, reverse wipe, reduced motion), `nav.spec.ts` (CLS = 0 on menu open) and `cursor.spec.ts`.
