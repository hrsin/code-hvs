# Through the Name: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Halcyon home page, the city appears as mist that clears through the owner's name while it loads, and every section's headline is set large in Archivo on the city's own dark glass.

**Architecture:** Sums live in new modules in `src/core/city/` that know nothing of React or three.js, with unit tests. Two React components, `Opening` and `Headline`, draw them. The scene gains one number: how far the camera stands behind its place.

**Tech Stack:** Astro, React, TypeScript strict, three.js 0.188 (WebGPU build), Vitest, Playwright.

**Spec:** the page "Final mockup: brass and teal" (`final.html`, `final.css`, `final.js`, `mist.js`). Task 1 copies those four files into `docs/superpowers/specs/2026-12-25-through-the-name/`. Where this plan gives a value, the plan wins.

**Status:** waiting for the owner. Nothing has been built.

## What the owner has decided

- Brass and teal are the only two accents.
- The opening takes its colours from the scene, so that the city grows out of it.
- The opening and the headlines are built first. Traces and standing words come later (see the end).
- It is built on the Halcyon city. That work is committed and in pull request #31 (`feat/halcyon-city`, checked at 9f40226).

## What the owner still decides

| # | Question | This plan assumes |
| --- | --- | --- |
| 1 | Which accent visitors see | Brass. Teal is one attribute away, and a test covers both |
| 2 | The way in through the clouds (ADR-098) | The name replaces it on a first visit. Its code stays, switched off |
| 3 | Federo in what the home page adds (ADR-099) | Replaced by Archivo and Instrument Sans. The city's own signs keep Federo |
| 4 | The detail pages and the menu (ADR-100) | Unchanged for now, so they stay in Federo |
| 5 | Three figures at Experience (20x, 190+, 40%) | Shown under the headline. ADR-099 says a fact is shown once, and the billboard's text has two of them |

## Global Constraints

- Work in a new worktree on `feat/through-the-name`, cut from `feat/halcyon-city`, or from `main` once pull request #31 is merged. Never edit in `D:/explore/code-hvs-halcyon`.
- `CLAUDE.md` applies: a PROGRESS entry before and after each task, and `npm run verify` before each commit.
- New dependencies, exactly two, recorded in ADR-104: `@fontsource-variable/archivo` (its `wdth.css`, 92 KB for Latin) and `@fontsource-variable/instrument-sans` (its `index.css`, 29 KB for Latin).
- Archivo: weight 900, width 125, tracking -0.035em, for headlines and figures only. Instrument Sans for everything else the home page adds.
- Colours, as custom properties in `src/ui/city/styles.css`:

| Property | Brass | Teal |
| --- | --- | --- |
| `--accent`, on glass and by night | `#eebf62` | `#8adfd6` |
| `--accent-deep`, text on the mist by day | `#6d4600` | `#00565c` |
| `--accent-fill`, the opening's letters by day | `#91610f` | `#006a70` |

- `--mist` is `232 240 246` by day and `12 20 44` by night. Glass is the existing sign plate, dark at every time of day.
- At rest on a wide screen, the page covers none of: the Herald, the billboard, a project panel, the car, a skill sign.
- Reduced motion: no opening and no acting words. Everything shows in its finished state.
- Without 3D, the page works over the still picture, with the same content.
- Every word is in the page for screen readers, whole, also while its letters move.
- Contrast: 4.5:1 for body, 3:1 for large text and controls, by day, at dusk and by night. The mockup's lowest is 5.2:1, for the role on the mist by day.
- `src/core/**` imports nothing from `src/ui/**`; only files under `halcyon/` import three. Files stay under about 250 lines.

## Review Focus

1. The city takes 15 s (no WebGPU): the name opens onto the still picture after 6.5 s, and the city fades in later without moving the visitor. (Task 4)
2. The visitor scrolls, presses a key or follows a link while the name is up: the opening ends at once. (Task 4)
3. The window is resized or a phone is turned during the opening, or at a section: name and headlines refit. (Tasks 2 and 4)
4. Two tabs are open. Two cities at once crashed the test browser on the owner's computer: a hidden tab must not start building one. (Task 4)
5. "Next project" pressed several times quickly: the name on the plate is the panel that ends in front. (Task 3)

## File map

| File | Responsibility |
| --- | --- |
| `src/core/city/type/fit.ts` | Font sizes that make lines fill a measure |
| `src/core/city/type/acts.ts` | The five acting words |
| `src/core/city/opening/sheet.ts` | The opening's timing |
| `src/core/city/opening/lockup.ts` | Where the name's letters stand |
| `src/core/city/opening/mist.ts` | The blurred first views, about 1 KB each. Written by a script |
| `scripts/build-mist.ts` | Makes `mist.ts` from the stills |
| `src/ui/city/type/Headline.tsx`, `headline.css` | An Archivo headline |
| `src/ui/city/ui/Opening.tsx`, `opening.css` | The mist and the name |
| `src/ui/city/ui/Sections.tsx`, `ProjectPlate.tsx`, `ContactPanel.tsx`, `live.css`, `hero.css` | What each section says, and where |

---

### Task 1: The branch, the spec, the fonts and the two accents

**Files:**
- Create: `docs/superpowers/specs/2026-12-25-through-the-name/`, `docs/superpowers/plans/2026-12-25-through-the-name.md`
- Modify: `package.json`, `src/ui/layout/CityLayout.astro`, `src/ui/city/styles.css`, `docs/DECISIONS.md`, `docs/PROGRESS.md`
- Test: `tests/e2e/city-nav.spec.ts`

**Interfaces:**
- Produces: `--type-head`, `--type-body`, `--accent`, `--accent-deep`, `--accent-fill`, `--mist`; `<html data-accent="brass" | "teal">`, `brass` when it is absent.

- [ ] **Step 1:** Check that `git -C D:/explore/code-hvs-halcyon status --short` prints nothing. If it prints files, stop and ask the owner. Then create the worktree and the branch.
- [ ] **Step 2: Write the failing test**

```ts
test('the home page has its own lettering and either accent', async ({ page }) => {
  await page.goto('/?quality=off');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check("900 40px 'Archivo Variable'"))).toBe(true);
  const accent = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  expect(await accent()).toBe('#eebf62');
  await page.evaluate(() => (document.documentElement.dataset.accent = 'teal'));
  expect(await accent()).toBe('#8adfd6');
});
```

- [ ] **Step 3:** Run `npm run build && npx playwright test city-nav -g "either accent"`. Expected: FAIL.
- [ ] **Step 4:** Install the packages, import their CSS in `CityLayout.astro`, and preload `archivo-latin-wdth-normal.woff2` in place of Federo's file. Map `--sans`, `--sign-face` and `--sign-gold` to the new properties inside `.ui` only.
- [ ] **Step 5:** Run the test again. Expected: PASS.
- [ ] **Step 6:** Write ADR-104: the decision, the two dependencies, and what it changes in ADR-098 and ADR-099. Commit `feat(city): Archivo, Instrument Sans and two accents for the home page (ADR-104)`.

### Task 2: The headline, and words that act

**Files:**
- Create: `src/core/city/type/fit.ts`, `src/core/city/type/acts.ts`, `src/ui/city/type/Headline.tsx`, `src/ui/city/type/headline.css`
- Test: `tests/unit/core/city/fit.test.ts`, `tests/unit/core/city/acts.test.ts`

**Interfaces:**
- Consumes: `useArrived()` from `type/effects.ts`.
- Produces:
  - `fitLines(widthsAt100: number[], measure: number, maxSize: number): number[]`
  - `type Act = 'stack' | 'wave' | 'fast' | 'count' | 'fewer'`
  - `playAct(el: HTMLElement, act: Act): () => void`. The function returned ends it in its finished state.
  - `Headline(props: { as: 'h1' | 'h2'; lines: string[]; max: number; act?: 'stack' | 'wave' })`. `max` is the largest font size as a share of the window's height. The accessible name is the lines joined by spaces.

| Act | Used on | What it does |
| --- | --- | --- |
| `stack` | "Things I've built" | Letters fall 1.35 times their size and land with weight, 48 ms apart, 760 ms each, after 260 ms |
| `wave` | "Say hello" | One wave through the letters, 60 ms apart, after 900 ms |
| `fast` | 20x | Shoots in from the left leaning 30°, goes 8 px too far, settles; 620 ms, after 700 ms |
| `count` | 190+ | Counts up from 0 in 900 ms, after 760 ms |
| `fewer` | 40% | Starts at 1.67 times its height and loses 40% of it; 1.5 s, after 760 ms |

- [ ] **Step 1: Write the failing tests**

```ts
it('makes every line fill the measure', () =>
  expect(fitLines([500, 250], 400, 999)).toEqual([80, 160]));
it('keeps a short line from growing past the largest size', () =>
  expect(fitLines([500, 100], 400, 120)).toEqual([80, 120]));
it('gives nothing for a measure of 0, as in a hidden panel', () =>
  expect(fitLines([500], 0, 120)).toEqual([0]));

it('shows the whole figure when it is stopped half-way', () => {
  el.textContent = '190+';
  playAct(el, 'count')();
  expect(el.textContent).toBe('190+');
});
it('does nothing under reduced motion', () => {
  reduceMotion(true);
  playAct(el, 'fast');
  expect(el.animate).not.toHaveBeenCalled();
});
```

- [ ] **Step 2:** Run `npx vitest run fit acts`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement the two core modules; the keyframes are `acts` in the spec's `final.js`. While counting, the accessible text stays "190+".
- [ ] **Step 4:** Implement `Headline`. A line is uncovered from the left in 1 s while its width axis goes from 62 to 125 in 1.1 s, starting after 180 ms, each line 100 ms after the last. With `act` set, the width does not move. It refits on resize and when the fonts arrive.
- [ ] **Step 5:** Run the tests. Expected: PASS. Commit `feat(city): headlines in Archivo that open to their width`.

### Task 3: What each section says, and where

**Files:**
- Modify: `src/ui/city/ui/Sections.tsx`, `ProjectPlate.tsx`, `ContactPanel.tsx`, `src/ui/city/live.css`, `hero.css`, `src/content/site/city.json`, the city's content schema
- Test: `tests/e2e/city-nav.spec.ts`, `city-scene.spec.ts`, `contrast.spec.ts`, `responsive.spec.ts`

**Interfaces:**
- Consumes: `Headline`, `playAct`; `stats` from `@core/city/content`; `Sign`, `SignAction`.
- Produces: `copy.headlines: { experience: string[]; projects: string[]; skills: string[]; contact: string[] }` in the content.

| Section | Headline | Below it | Place on a wide screen |
| --- | --- | --- | --- |
| Arrival | Harshvardhan / Singh, in capitals by CSS | Place, role, tagline, "About me", "Fly the city" | Left, `min(41vw, 600px)`, on what is left of the mist |
| Experience | Three years, / three roles, / one team | The three figures from `stats`; "Full history" | Lower left, `min(27vw, 392px)` |
| Projects | Things / I've built | Previous, next, the front project's name, "1 of 5"; "Open project", "All projects" | Lower left, the same width |
| Skills | Skills and tools | All and the five categories; "All skills" | One strip along the foot, headline beside buttons |
| Contact | Say hello | What ADR-101 and ADR-102 show now, form included | Lower left, the same width |

- [ ] **Step 1:** Write failing tests: each headline's accessible name; at 1440 × 810 no plate overlaps the front project panel (the scene's `spot`), and the Skills strip is at most 90 px high; five quick presses of "Next project" leave the plate's name equal to `engine.projects.front()`.
- [ ] **Step 2:** Run `npm run test:e2e -- city-nav city-scene`. Expected: FAIL.
- [ ] **Step 3:** Build the sections. The hidden lists of roles and skills, `ProjectPlate`'s announcement and its hold on hover stay. On a narrow screen every plate stands along the foot, 16 px from the edges. The name plate in the header fades while the arrival shows the name.
- [ ] **Step 4:** Run `npm run test:e2e -- city-nav city-scene contrast responsive a11y contact`. Expected: PASS at 360, 768, 1280 and 1920 px, with either accent. Commit `feat(city): large headlines on the city's glass`.

### Task 4: The opening

**Files:**
- Create: `scripts/build-mist.ts`, `src/core/city/opening/sheet.ts`, `lockup.ts`, `mist.ts`, `src/ui/city/ui/Opening.tsx`, `opening.css`
- Modify: `src/ui/city/App.tsx`, `main.tsx`, `src/ui/layout/CityLayout.astro`, `src/core/city/halcyon/scene.ts`, `camera/rig.ts`, `port/live.ts`, `vercel.json` (the script's hash)
- Test: `tests/unit/core/city/sheet.test.ts`, `tests/unit/core/city/lockup.test.ts`, `tests/e2e/city-scene.spec.ts`

**Interfaces:**
- Consumes: `bootArrival` and `ARRIVED_KEY` (ADR-098): once per tab, only at `/`, never with reduced motion.
- Produces:
  - `openingAt(ms: number, narrow: boolean): { fill: number; zoom: number; pan: number; mist: number; back: number; over: boolean }`
  - `lockup(w: number, h: number, measure: (word: string) => { width: number; cap: number }): { rows: { word: string; size: number; x: number; y: number }[] }`
  - `MIST: Record<'day' | 'dusk' | 'night', { wide: string; tall: string }>`, data URIs
  - `EngineHandle.setBack(metres: number): void`
  - `Opening(props: { progress: number; ready: boolean; onOver(): void })`

- [ ] **Step 1: Write the failing tests**

```ts
it('starts as mist with a full name', () =>
  expect(openingAt(0, false)).toMatchObject({ fill: 1, zoom: 1, mist: 1, over: false }));
it('has let the city through before it moves', () =>
  expect(openingAt(750, false)).toMatchObject({ fill: 0, zoom: 1 }));
it('has no mist left at the end', () =>
  expect(openingAt(2700, false)).toMatchObject({ mist: 0, over: true }));
it('stands the name in two rows on a wide screen and three on a phone', () => {
  expect(lockup(1440, 810, measure).rows.map((r) => r.word)).toEqual(['HARSHVARDHAN', 'SINGH']);
  expect(lockup(390, 800, measure).rows.map((r) => r.word)).toEqual(['HARSH', 'VARDHAN', 'SINGH']);
});
```

- [ ] **Step 2:** Run `npx vitest run sheet lockup`. Expected: FAIL.
- [ ] **Step 3:** Implement the timing. The letters clear in 700 ms. The zoom takes 1.9 s from 800 ms and grows as `exp(z² · ln(max))`, with `max` 85, or 200 on a narrow screen. The mist goes between 52% and 94% of the zoom. The camera comes forward 190 m between 500 and 3200 ms.
- [ ] **Step 4:** Write `build-mist.ts`: each `hero-*` still scaled to 240 px, blurred by 9 px, as WebP at quality 60. Run it and commit its output.
- [ ] **Step 5:** Implement `Opening`. The canvas shows the mist, covered by `--mist` at 50% (42% by night). The name stands in it at 20% of `--accent-fill` and fills from the left with progress. When it clears, a rim of 5 px (3 px on a narrow screen) keeps the letters' shape. The way in is the stem of the I in SINGH.
- [ ] **Step 6:** The server's first paint shows the same mist as a CSS background and the name as text, in place of the present loading screen, so that nothing flashes.
- [ ] **Step 7:** It opens when the city is ready, or after 6.5 s onto the still picture. A city that comes later fades in over 1.2 s. Skip, Escape, Enter, a wheel, a touch, or a link to a section ends it at once. `role="status"` says "Building the city". A hidden tab waits until it is seen before it builds.
- [ ] **Step 8:** Pass `arrive: false` to the engine. Where a canvas has no `fontStretch` (Safari), draw the name from SVG text, so that it is as wide as elsewhere.
- [ ] **Step 9:** Add to `city-scene.spec.ts`, with the engine's file held back: `#hero` can be read within 11 s, and a visitor who has scrolled on is not moved when the city comes; a wheel turn ends the opening within 500 ms; a second visit in the same tab has none; reduced motion has none.
- [ ] **Step 10:** Run `npm run test:e2e -- city-scene smoke security-headers site-theme`. Expected: PASS. Commit `feat(city): the city clears through the name`.

### Task 5: Proof

- [ ] **Step 1:** Remove what the home page no longer uses (`HeroName`, the old loading screen's styles). Run `npm run verify`. Expected: PASS.
- [ ] **Step 2:** Run `npm run test:e2e`, then `npm run lhci`. Expected: PASS, with no budget raised.
- [ ] **Step 3:** Time the four flights on the owner's computer, 6 s after the city has come. Expected: the median frame is no more than 1 ms slower than on `feat/halcyon-city`.
- [ ] **Step 4:** The owner looks at it in Safari, in Firefox and on a real phone. None of the three has been tried.
- [ ] **Step 5:** Update `docs/MOTION.md`, `docs/HANDBOOK.md` and PROGRESS. Commit `docs(city): through the name`.

## Later, as a second plan

Both ideas ran on Halcyon in the earlier mockup (tab "Halcyon, brass" of "Type and motion mockups"), at the same frame rate as the bare city.

- **Traces:** lines from the content to what it is about: each figure to its role on the billboard, the plate to the front project, the buttons to the tree.
- **Standing words:** the next section's name among the towers on the way there. "Experience" may not need one, as the billboard says it already.

Nothing in tasks 1 to 5 has to be undone for them.

## Order

1, 2, 3, 4, 5. The home page works after each task, so the work can stop after any of them.
