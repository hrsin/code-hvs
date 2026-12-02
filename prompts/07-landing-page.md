# PHASE 07: Landing page (hero → projects → timeline → skills → contact)

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
Compose the landing page from the design-system primitives, the content layer and the scene. Scrolling drives the camera along the waypoint path (Persepolis-style guided camera). Copy is **concise and accurate**, and every section links to its detail page.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/SCENE.md` and `docs/MOTION.md`.
2. Read `docs/PROJECT_BRIEF.md` **§9, §7.2 (scroll dolly), §8.3, §6, §15**.
3. `git status`, `git log --oneline -10`; confirm `phase-06-complete`. Handle interruptions via `00-RESUME.md`.
4. Copy T1–T8 into the task board, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: Hero section (`src/ui/sections/Hero.astro`)**
- Name (display font, scramble-in after the loader), title, the one-line value prop from §9, 3 `Stat`s from `getHeadlineStats()` (count-up), CTAs `[View projects]` (primary + magnetic) and `[Contact]` (hud + glitch), social icons and an animated scroll cue.
- The text sits in a readable zone (a subtle gradient scrim behind it, not a box). The `<h1>` is server-rendered (it's the LCP element).
- ✅ The h1 is visible without JS; the stats are correct per the resume.

**T2: Scroll ↔ camera binding**
- `src/core/motion/scrollScene.ts` (framework-free): a ScrollTrigger per section that maps overall page progress to `scene.scrubPath(progress)` through `hero → projects → experience → skills → contact`. Sections can also pin briefly. Run it only on `/`, and kill it on navigation.
- Reduced motion or the `off` tier: no scrub; the camera cuts per section using an IntersectionObserver.
- ✅ Scrolling down and back up is smooth and reversible; leaving `/` during a scroll causes no errors.

**T3: Featured projects section**
- A horizontal pinned scroll strip on desktop (≥ 1024px) and a vertical stack on mobile. `Card`s with tilt, a glitch-reveal on enter, one-line summaries, 1–2 metrics and tags. The whole card is a link (a single accessible link, not nested). "All projects →".
- Hovering a card highlights the matching 3D billboard/prop (an event to the scene: `scene.highlight(sceneProp)`; add this method to the API, document it in SCENE.md and record an ADR).
- ✅ Keyboard focus on a card also highlights the prop.

**T4: Experience timeline section**
- Three `TimelineItem`s (role, org, dates and the one `highlights[0]` result) along a line that draws with scroll progress (SVG stroke-dashoffset), with nodes that pulse when reached. Vertical on mobile, horizontal or zig-zag on desktop. Each item links to `/experience#anchor`. "Full experience →".
- ✅ Dates are formatted via `formatPeriod`; reduced motion shows the full line.

**T5: Skills section**
- Four group clusters of `Tag` chips. Hovering or focusing a chip highlights related project cards and props (via `getProjectsForSkill`). "All skills →".
- ✅ Works with keyboard and touch (tap toggles the highlight).

**T6: Contact CTA + footer integration**
- A large `HudFrame` "Open a channel" CTA → `/contact`, plus a copy-email button (clipboard API, toast confirmation, with a fallback that selects the text).
- ✅ Copy works in Chrome and Safari; the toast is announced.

**T7: Section rhythm & polish**
- Consistent eyebrow + title pattern (e.g., `01 / PROJECTS`), fluid spacing and reveal behaviors on all sections. Tune the overlay opacity per section so text always meets AA over the scene: **measure** it by sampling the screenshot behind the text (or enforce a minimum scrim) and document how in MOTION.md.
- ✅ A contrast check over the scene passes at each section.

**T8: Landing QA**
- Test 360, 768, 1280, 1920 and 2560 widths; the scene on and off; reduced motion; slow 3G (text first, scene later); and Lighthouse on `/` (record the scores in PROGRESS).
- An e2e test: load `/`, scroll to the bottom, click "All projects" and land on `/projects` with the camera at the `projects` waypoint (check via an exposed debug attribute `data-waypoint` on `<html>`).
- ✅ Lighthouse meets §15 or there's a written plan for phase 10.

## Exit checklist
- [ ] T1–T8 DONE; verify and e2e pass
- [ ] Every section is concise, accurate (resume-traceable) and links to its detail page
- [ ] Scroll/camera is reversible with no leaks on navigation
- [ ] Text contrast over the scene is verified
- [ ] Tag `phase-07-complete`; "Next: prompts/08-detail-pages-contact.md"
